export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
export interface LogEntry {
  t: number;
  level: LogLevel;
  scope: string;
  msg: string;
  data?: unknown;
}

const MAX = 300;
const buffer: LogEntry[] = [];
const listeners = new Set<() => void>();

const REDACT = /(AIza[0-9A-Za-z_-]{20,}|AQ\.[0-9A-Za-z_-]{20,}|sb_secret_[0-9A-Za-z_-]+|eyJ[0-9A-Za-z_-]{20,}\.[0-9A-Za-z_-]+\.[0-9A-Za-z_-]+|(?<=Bearer )[0-9A-Za-z._-]{12,}|(?<=[?&](?:key|access_token|apikey|mando)=)[^&\s"']+)/g;

/** Elimina API keys y JWT de cualquier texto antes de registrarlo. */
export function redact(input: string): string {
  return input.replace(REDACT, '[REDACTED]');
}

function safeData(data: unknown): unknown {
  if (data === undefined) return undefined;
  try {
    return JSON.parse(redact(JSON.stringify(data, (_k, v) => (v instanceof Error ? { name: v.name, message: v.message } : v))));
  } catch {
    return redact(String(data));
  }
}

function push(level: LogLevel, scope: string, msg: string, data?: unknown): void {
  const safeMsg = redact(msg);
  const safe = safeData(data);
  buffer.push({ t: Date.now(), level, scope, msg: safeMsg, data: safe });
  if (buffer.length > MAX) buffer.shift();
  listeners.forEach((l) => l());
  if (level === 'error') console.error(`[${scope}]`, safeMsg, safe ?? '');
  else if (level === 'warn') console.warn(`[${scope}]`, safeMsg);
}

export const log = {
  debug: (scope: string, msg: string, data?: unknown) => push('debug', scope, msg, data),
  info: (scope: string, msg: string, data?: unknown) => push('info', scope, msg, data),
  warn: (scope: string, msg: string, data?: unknown) => push('warn', scope, msg, data),
  error: (scope: string, msg: string, data?: unknown) => push('error', scope, msg, data),
};

export const getLogs = (): readonly LogEntry[] => buffer;
export const clearLogs = (): void => {
  buffer.length = 0;
  listeners.forEach((l) => l());
};
export function subscribeLogs(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
