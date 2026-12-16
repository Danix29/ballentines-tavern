import type { LogEntry } from './logger';

export interface ReportInput {
  appVersion: string;
  bundleVersion: string;
  channel: string;
  platform: string;
  userAgent: string;
  keyCount: number;
  lastLatencyMs: number | null;
  lastModel: string;
  calls: number;
  tokens: { in: number; out: number };
  lockState: string;
  fps3d: number | null;
  room?: { code: string; pace: string; turnState: string; turnSeq: number; players: number } | null;
  flags: Record<string, boolean>;
  logs: readonly LogEntry[];
  supabaseConfigured: boolean;
}

/** Informe técnico estandarizado, listo para pegar en Antigravity Neon. Nunca incluye claves. */
export function buildReport(r: ReportInput): string {
  const logs = r.logs.slice(-80).map((l) => `${new Date(l.t).toISOString()} [${l.level}] ${l.scope}: ${l.msg}${l.data ? ' ' + JSON.stringify(l.data).slice(0, 1500) : ''}`);
  return [
    "# Reporte técnico — Ballentine's Tavern",
    `- App: ${r.appVersion} · Bundle OTA activo: ${r.bundleVersion} · Canal: ${r.channel}`,
    `- Plataforma: ${r.platform} · UA: ${r.userAgent}`,
    `- Supabase configurado: ${r.supabaseConfigured ? 'sí' : 'no'} · API Keys locales: ${r.keyCount} (valores NO incluidos)`,
    `- Gemini: último modelo ${r.lastModel || '—'} · latencia ${r.lastLatencyMs ?? '—'} ms · ${r.calls} llamadas · tokens in/out ${r.tokens.in}/${r.tokens.out}`,
    `- Turn Lock: ${r.lockState}` + (r.room ? ` · sala ${r.room.code} (${r.room.pace}) estado=${r.room.turnState} seq=${r.room.turnSeq} jugadores=${r.room.players}` : ''),
    `- FPS 3D: ${r.fps3d ?? '—'}`,
    `- Feature flags: ${Object.entries(r.flags).map(([k, v]) => `${k}=${v}`).join(', ')}`,
    '',
    '## Logs recientes',
    '```',
    ...logs,
    '```',
  ].join('\n');
}
