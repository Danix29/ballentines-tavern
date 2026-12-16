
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

const TIMEOUT_MS = 40_000;

/** El SDK se carga bajo demanda: reduce el bundle inicial (y por tanto el peso de cada OTA al arrancar). */
async function sdk(apiKey: string) {
  const { GoogleGenAI } = await import('@google/genai');
  return new GoogleGenAI({ apiKey });
}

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

export const geminiGenerate: Generate = async (apiKey, req) => {
  const ai = await sdk(apiKey);
  const res = await withAbortTimeout(
    (signal) =>
      ai.models.generateContent({
        model: req.model,
        contents: req.prompt,
        config: { systemInstruction: req.system, responseMimeType: req.json ? 'application/json' : undefined, temperature: req.temperature ?? 0.9, maxOutputTokens: req.maxOutputTokens, abortSignal: signal },
      }),
    req.timeoutMs ?? TIMEOUT_MS,
    req.signal,
  );
  return {
    text: res.text ?? '',
    tokensIn: res.usageMetadata?.promptTokenCount ?? 0,
    tokensOut: res.usageMetadata?.candidatesTokenCount ?? 0,
  };
};

export interface ImageResult {
  mime: string;
  base64: string;
}

export async function geminiImage(apiKey: string, model: string, prompt: string): Promise<ImageResult> {
  const ai = await sdk(apiKey);
  const res = await withAbortTimeout((signal) => ai.models.generateContent({ model, contents: prompt, config: { responseModalities: ['TEXT', 'IMAGE'], abortSignal: signal } }), TIMEOUT_MS * 2);
  const parts = res.candidates?.[0]?.content?.parts ?? [];
  for (const p of parts) {
    if (p.inlineData?.data) return { mime: p.inlineData.mimeType ?? 'image/png', base64: p.inlineData.data };
  }
  throw new Error('Gemini no devolvió ninguna imagen');
}
