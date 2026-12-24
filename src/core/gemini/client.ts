import { GeminiError, blockReasonOf, generateContent, partsOf, streamContent, textOf, userText, type GeminiBody, type GeminiReply } from './rest';

export interface GenRequest {
  /** Qué clave preferida usar (narración/texto o imágenes). Por defecto 'text'. */
  usage?: 'text' | 'image';
  signal?: AbortSignal;
  /** Tiempo máximo de este intento (por defecto 40 s). */
  timeoutMs?: number;
  model: string;
  system?: string;
  prompt: string;
  json?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
  /** Si se indica, la respuesta se pide por partes y recibe el texto acumulado. '' al empezar cada intento. */
  onText?: (text: string) => void;
}
export interface GenResult {
  text: string;
  tokensIn: number;
  tokensOut: number;
}
export type Generate = (apiKey: string, req: GenRequest) => Promise<GenResult>;

export type ErrorKind = 'quota' | 'auth' | 'notfound' | 'overload' | 'timeout' | 'network' | 'other';

/** Clasifica errores del SDK/red. 429 y RESOURCE_EXHAUSTED → cuota. */
export function classifyError(e: unknown): ErrorKind {
  const err = e as { status?: number; code?: number; message?: string; name?: string };
  const status = err?.status ?? err?.code;
  const msg = (err?.message ?? String(e)).toLowerCase();
  if (status === 429 || msg.includes('resource_exhausted') || msg.includes('quota') || msg.includes('"code":429') || msg.includes('rate limit')) return 'quota';
  if (status === 503 || status === 500 || status === 502 || status === 504 || msg.includes('unavailable') || msg.includes('overloaded') || msg.includes('high demand') || msg.includes('try again later')) return 'overload';
  if (status === 404 || msg.includes('is not found') || msg.includes('not_found') || msg.includes('no longer available')) return 'notfound';
  if (status === 401 || status === 403 || msg.includes('api key not valid') || msg.includes('permission_denied')) return 'auth';
  // La cancelación manual NO dispara cascada: se trata como red.
  if (err?.name === 'AbortError') return 'network';
  if (msg.includes('timeout') || msg.includes('timed out')) return 'timeout';
  if (msg.includes('failed to fetch') || msg.includes('network')) return 'network';
  return 'other';
}

/** El filtro de contenido de Gemini ha cortado la respuesta. */
export class BlockedError extends Error {
  constructor(readonly reason: string) {
    super('El filtro de contenido de Gemini ha bloqueado esta escena. Prueba a contarlo de otra forma.');
    this.name = 'BlockedError';
  }
}

const TIMEOUT_MS = 40_000;

/**
 * Ejecuta `run` con un AbortController propio por intento: aborta al vencer `ms` y también si aborta `outer`
 * (cancelación del jugador o presupuesto del turno). Limpia timer y listeners siempre.
 */
export async function withAbortTimeout<T>(run: (signal: AbortSignal) => Promise<T>, ms: number, outer?: AbortSignal): Promise<T> {
  const ac = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ac.abort();
  }, ms);
  const onOuter = () => ac.abort();
  if (outer?.aborted) ac.abort();
  else outer?.addEventListener('abort', onOuter, { once: true });
  try {
    return await new Promise<T>((resolve, reject) => {
      const fail = () => reject(timedOut ? new Error('timeout: Gemini no respondió a tiempo') : Object.assign(new Error('Cancelado'), { name: 'AbortError' }));
      if (ac.signal.aborted) return fail();
      ac.signal.addEventListener('abort', fail, { once: true });
      run(ac.signal).then(resolve, reject);
    });
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', onOuter);
  }
}

interface StreamChunk { text?: string; usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number } }

/** Junta una respuesta por partes. Si el envío por partes falla de forma desconocida antes de empezar, pide la respuesta entera. */
export async function streamedResult(open: () => Promise<AsyncIterable<StreamChunk>>, whole: () => Promise<GenResult>, onText: (text: string) => void): Promise<GenResult> {
  const out: GenResult = { text: '', tokensIn: 0, tokensOut: 0 };
  try {
    for await (const c of await open()) {
      out.tokensIn = c.usageMetadata?.promptTokenCount ?? out.tokensIn;
      out.tokensOut = c.usageMetadata?.candidatesTokenCount ?? out.tokensOut;
      if (!c.text) continue;
      out.text += c.text;
      onText(out.text);
    }
  } catch (e) {
    if (out.text || e instanceof BlockedError || classifyError(e) !== 'other') throw e;
    return whole();
  }
  return out;
}

/** Texto de una respuesta, o el error que corresponde si el filtro la ha cortado. */
function readText(r: GeminiReply): string {
  const reason = blockReasonOf(r);
  if (reason) throw new BlockedError(reason);
  return textOf(r);
}

/** Sin texto no hay nada que reparar: cuenta como modelo saturado y responde el siguiente. */
const notEmpty = (r: GenResult): GenResult => {
  if (!r.text.trim()) throw new GeminiError(503, 'Gemini devolvió una respuesta vacía');
  return r;
};

export const geminiGenerate: Generate = (apiKey, req) => {
  const body: GeminiBody = {
    contents: [userText(req.prompt)],
    ...(req.system ? { systemInstruction: userText(req.system) } : {}),
    generationConfig: { temperature: req.temperature ?? 0.9, ...(req.json ? { responseMimeType: 'application/json' } : {}), ...(req.maxOutputTokens ? { maxOutputTokens: req.maxOutputTokens } : {}) },
  };
  return withAbortTimeout(
    async (signal) => {
      const whole = async (): Promise<GenResult> => {
        const r = await generateContent(apiKey, req.model, body, signal);
        return { text: readText(r), tokensIn: r.usageMetadata?.promptTokenCount ?? 0, tokensOut: r.usageMetadata?.candidatesTokenCount ?? 0 };
      };
      const open = async function* (): AsyncGenerator<StreamChunk> {
        for await (const r of streamContent(apiKey, req.model, body, signal)) yield { text: readText(r), usageMetadata: r.usageMetadata };
      };
      const { onText } = req;
      // Tras cancelar o agotar el tiempo, un trozo rezagado no debe volver a pintarse.
      return notEmpty(await (onText ? streamedResult(async () => open(), whole, (t) => !signal.aborted && onText(t)) : whole()));
    },
    req.timeoutMs ?? TIMEOUT_MS,
    req.signal,
  );
};

export interface ImageResult {
  mime: string;
  base64: string;
}

export async function geminiImage(apiKey: string, model: string, prompt: string): Promise<ImageResult> {
  const res = await withAbortTimeout((signal) => generateContent(apiKey, model, { contents: [userText(prompt)], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }, signal), TIMEOUT_MS * 2);
  for (const p of partsOf(res)) {
    if (p.inlineData?.data) return { mime: p.inlineData.mimeType ?? 'image/png', base64: p.inlineData.data };
  }
  throw new Error('Gemini no devolvió ninguna imagen');
}
