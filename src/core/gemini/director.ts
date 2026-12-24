import { classifyError, type Generate, type GenRequest } from './client';
import { partialNarration } from './partial';
import type { KeyRing } from './keys';
import { GeminiTurn, SummaryResult, extractJson } from '../schemas/gemini';
import type { z } from 'zod';
import { log } from '../logger';
import { FALLBACK_SUGGESTION, markModelCooldown, modelCascade } from '../models';

export class QuotaExhaustedError extends Error {
  constructor() {
    super(`Todas las API Keys han agotado su cuota con este modelo. Espera un poco o prueba ${FALLBACK_SUGGESTION} en Ajustes.`);
    this.name = 'QuotaExhaustedError';
  }
}
/** El modelo configurado no existe o ya no está disponible (404). Rotar claves no ayuda. */
export class ModelUnavailableError extends Error {
  constructor(readonly model: string) {
    super(`El modelo «${model}» no está disponible. Prueba ${FALLBACK_SUGGESTION} en Ajustes.`);
    this.name = 'ModelUnavailableError';
  }
}
/** El modelo está saturado (503 / high demand). Es temporal: se prueba el siguiente de la cascada. */
export class ModelOverloadedError extends Error {
  constructor(readonly model: string) {
    super(`El modelo «${model}» está saturado.`);
    this.name = 'ModelOverloadedError';
  }
}
/** Toda la cascada de modelos falló en esta pasada (saturación, cuota o modelos no disponibles). */
export class DirectorBusyError extends Error {
  constructor(readonly cause?: unknown) {
    super('Ningún modelo ha podido responder en esta pasada.');
    this.name = 'DirectorBusyError';
  }
}
export class NoKeysError extends Error {
  constructor() {
    super('No hay ninguna API Key de Gemini configurada');
    this.name = 'NoKeysError';
  }
}

export interface DirectorDeps {
  signal?: AbortSignal;
  /** Límite absoluto (epoch ms) del presupuesto del turno: ningún intento lo excede. */
  deadline?: number;
  ring: KeyRing;
  generate: Generate;
  /** Narración que va llegando ('' = no hay borrador que enseñar). */
  onNarration?: (text: string) => void;
  onMetrics?: (m: { model: string; latencyMs: number; tokensIn: number; tokensOut: number }) => void;
}

/** Ejecuta una petición rotando claves ante 429. Lanza QuotaExhaustedError si no queda ninguna. */
export async function callWithRotation(deps: DirectorDeps, req: GenRequest): Promise<string> {
  if (!deps.ring.hasAny()) throw new NoKeysError();
  const tried = new Set<string>();
  for (;;) {
    const key = deps.ring.available(req.usage ?? 'text').find((k) => !tried.has(k.id));
    if (!key) throw new QuotaExhaustedError();
    tried.add(key.id);
    const t0 = Date.now();
    req.onText?.(''); // cada intento empieza de cero
    try {
      const res = await deps.generate(key.key, { signal: deps.signal, ...req });
      deps.onMetrics?.({ model: req.model, latencyMs: Date.now() - t0, tokensIn: res.tokensIn, tokensOut: res.tokensOut });
      return res.text;
    } catch (e) {
      const kind = classifyError(e);
      if (kind === 'quota') {
        // Rotación silenciosa: el jugador no ve error; queda constancia discreta en el diagnóstico.
        log.info('gemini', `Límite alcanzado con «${key.label}»; rotando a la siguiente clave activa`, { model: req.model });
        deps.ring.markExhausted(key.id);
        continue;
      }
      log.warn('gemini', `Fallo (${kind}) con ${key.label}`, { model: req.model, msg: (e as Error).message });
      if (kind === 'overload' || kind === 'timeout') {
        markModelCooldown(req.model);
        throw new ModelOverloadedError(req.model);
      }
      if (kind === 'notfound') throw new ModelUnavailableError(req.model);
      if (kind === 'auth') {
        deps.ring.markInvalid(key.id);
        continue;
      }
      throw e;
    }
  }
}

/** Prueba los modelos de la cascada en orden; ante saturación, cuota o modelo no disponible pasa al siguiente. */
export async function callWithCascade(deps: DirectorDeps, req: GenRequest, models: readonly string[]): Promise<string> {
  let last: unknown;
  for (const [idx, model] of models.entries()) {
    try {
      // Los modelos rápidos de cabeza (con respaldo detrás) esperan 20 s; la serie 3.5 y el último modelo, al menos 35 s,
      // incluso si suben de posición por cooldown. Siempre acotado al presupuesto restante del turno.
      const slow = idx === models.length - 1 || model.startsWith('gemini-3.5-flash');
      const desired = req.timeoutMs ?? (slow ? 35_000 : 20_000);
      const timeoutMs = deps.deadline !== undefined ? Math.max(1_000, Math.min(desired, deps.deadline - Date.now())) : desired;
      const text = await callWithRotation(deps, { ...req, model, timeoutMs });
      if (model !== models[0]) log.info('gemini', `Respondió el modelo de respaldo «${model}»`);
      return text;
    } catch (e) {
      if (e instanceof ModelOverloadedError || e instanceof ModelUnavailableError || e instanceof QuotaExhaustedError) {
        last = e;
        log.info('gemini', `Modelo «${model}» no disponible ahora (${e.name}); probando el siguiente`);
        continue;
      }
      throw e;
    }
  }
  throw new DirectorBusyError(last);
}

/** Pide JSON, valida con Zod y, si llega malformado, hace UN reintento silencioso de reparación. */
export async function generateStructured<T extends z.ZodType>(
  deps: DirectorDeps,
  schema: T,
  req: GenRequest,
  repairModel: string,
  models?: readonly string[],
): Promise<{ data: z.infer<T> | null; raw: string; repaired: boolean }> {
  const raw = models ? await callWithCascade(deps, { ...req, json: true }, models) : await callWithRotation(deps, { ...req, json: true });
  const first = tryParse(schema, raw);
  if (first.ok) return { data: first.data, raw, repaired: false };
  log.warn('gemini', 'JSON inválido; intentando reparación', { error: first.error.slice(0, 300) });
  const repairPrompt = `El siguiente JSON no cumple el contrato. Error: ${first.error}\n\nDevuelve ÚNICAMENTE el JSON corregido, sin texto adicional.\n\nJSON original:\n${raw.slice(0, 6000)}`;
  const repairReq = { model: repairModel, prompt: repairPrompt, json: true, temperature: 0.1, system: req.system };
  const fixedRaw = models ? await callWithCascade(deps, repairReq, [repairModel, ...models.filter((m) => m !== repairModel)]) : await callWithRotation(deps, repairReq);
  const second = tryParse(schema, fixedRaw);
  if (second.ok) return { data: second.data, raw: fixedRaw, repaired: true };
  log.error('gemini', 'Reparación fallida', { error: second.error.slice(0, 300) });
  return { data: null, raw: fixedRaw || raw, repaired: true };
}

function tryParse<T extends z.ZodType>(schema: T, raw: string): { ok: true; data: z.infer<T> } | { ok: false; error: string } {
  try {
    const parsed = schema.safeParse(extractJson(raw));
    return parsed.success ? { ok: true, data: parsed.data } : { ok: false, error: parsed.error.message };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Turno principal. Si todo falla, degrada a narración plana en vez de perder la respuesta. */
export async function generateTurn(deps: DirectorDeps, req: GenRequest, repairModel: string): Promise<GeminiTurn> {
  const { onNarration } = deps;
  const live = onNarration ? { ...req, onText: (t: string) => onNarration(partialNarration(t)) } : req;
  let result;
  try {
    result = await generateStructured(deps, GeminiTurn, live, repairModel, modelCascade(req.model));
  } catch (e) {
    onNarration?.('');
    throw e;
  }
  const { data, raw } = result;
  if (data) {
    onNarration?.(data.narration); // el borrador queda igual que la escena definitiva hasta que esta se publica
    return data;
  }
  const plain = raw.replace(/```(?:json)?|```/g, '').trim();
  onNarration?.(plain);
  if (!plain) throw new Error('Gemini devolvió una respuesta vacía');
  return GeminiTurn.parse({ narration: plain });
}

export async function generateSummary(deps: DirectorDeps, req: GenRequest): Promise<SummaryResult> {
  const { data } = await generateStructured(deps, SummaryResult, req, req.model);
  if (!data) throw new Error('No se pudo generar el resumen del capítulo');
  return data;
}
