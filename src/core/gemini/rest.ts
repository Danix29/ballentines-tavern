/** API REST de Gemini, con las mismas peticiones que hacía el SDK oficial pero sin descargarlo (81 kB comprimidos). */
const BASE = 'https://generativelanguage.googleapis.com/v1/models/';

export interface GeminiBody {
  contents: { parts: { text: string }[]; role: 'user' }[];
  systemInstruction?: { parts: { text: string }[]; role: 'user' };
  generationConfig: { temperature?: number; responseMimeType?: string; maxOutputTokens?: number; responseModalities?: string[] };
}
interface Part { text?: string; thought?: boolean; inlineData?: { data?: string; mimeType?: string } }
export interface GeminiReply {
  candidates?: { finishReason?: string; content?: { parts?: Part[] } }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  error?: { code?: number; message?: string; status?: string; details?: unknown[] };
}

export class GeminiError extends Error {
  constructor(readonly status: number, message: string, readonly retryMs?: number) {
    super(message);
    this.name = 'GeminiError';
  }
}

/** Motivos de corte por contenido: repetir la misma petición no sirve. */
const BLOCKED = new Set(['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'RECITATION', 'SPII']);
export const blockReasonOf = (r: GeminiReply): string | undefined => r.promptFeedback?.blockReason ?? [r.candidates?.[0]?.finishReason].find((f) => !!f && BLOCKED.has(f));

/** Cuánto pide esperar un 429. La cuota diaria no vuelve en segundos: se deja una hora. */
export function retryDelayMs(details: unknown[] | undefined): number | undefined {
  if (!Array.isArray(details)) return undefined;
  if (/PerDay/i.test(JSON.stringify(details))) return 3_600_000;
  const delay = details.map((d) => (d as { retryDelay?: unknown } | null)?.retryDelay).find((d) => typeof d === 'string');
  const s = parseFloat(String(delay));
  return Number.isFinite(s) && s > 0 ? Math.round(s * 1000) : undefined;
}

export const userText = (text: string) => ({ parts: [{ text }], role: 'user' as const });
export const partsOf = (r: GeminiReply): Part[] => r.candidates?.[0]?.content?.parts ?? [];
/** Texto visible: los pensamientos del modelo no forman parte de la respuesta. */
export const textOf = (r: GeminiReply): string => partsOf(r).filter((p) => !p.thought).map((p) => p.text ?? '').join('');

const describe = (e: GeminiReply['error'], status: number): string => [e?.status, e?.message].filter(Boolean).join(': ') || `Gemini respondió ${status}`;

async function call(apiKey: string, model: string, method: string, body: GeminiBody, signal: AbortSignal): Promise<Response> {
  // La clave viaja en cabecera: nunca en la dirección ni en los registros.
  const res = await fetch(`${BASE}${encodeURIComponent(model)}:${method}`, { method: 'POST', signal, headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey }, body: JSON.stringify(body) });
  if (res.ok) return res;
  const raw = await res.text().catch(() => '');
  let detail: GeminiReply['error'] = { message: raw.slice(0, 300) };
  try {
    detail = (JSON.parse(raw) as GeminiReply).error ?? detail;
  } catch {
    /* cuerpo que no es JSON: se usa tal cual */
  }
  throw new GeminiError(res.status, describe(detail, res.status), retryDelayMs(detail?.details));
}

export const generateContent = async (apiKey: string, model: string, body: GeminiBody, signal: AbortSignal): Promise<GeminiReply> =>
  (await call(apiKey, model, 'generateContent', body, signal)).json() as Promise<GeminiReply>;

/** Eventos SSE: uno por bloque separado por una línea en blanco, venga troceado como venga. */
export async function* streamContent(apiKey: string, model: string, body: GeminiBody, signal: AbortSignal): AsyncGenerator<GeminiReply> {
  const res = await call(apiKey, model, 'streamGenerateContent?alt=sse', body, signal);
  if (!res.body) throw new Error('Respuesta sin cuerpo');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      buffer += done ? `${decoder.decode()}\n\n` : decoder.decode(value, { stream: true });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() ?? '';
      for (const block of blocks) {
        const data = block.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5)).join('\n').trim();
        if (!data) continue;
        const reply = JSON.parse(data) as GeminiReply;
        if (reply.error) throw new GeminiError(reply.error.code ?? 500, describe(reply.error, reply.error.code ?? 500), retryDelayMs(reply.error.details));
        yield reply;
      }
      if (done) return;
    }
  } finally {
    void reader.cancel().catch(() => undefined); // si se deja de leer a medias, se corta la descarga
  }
}
