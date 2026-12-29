import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadManifest, manifestFromGithubRelease, NetworkUnavailableError, type HttpGet } from '@/features/ota/manifest';
import { checkForUpdate, resetOtaCache } from '@/features/ota/updater';
import { classifyError, type Generate } from '@/core/gemini/client';
import { DirectorBusyError, ModelOverloadedError, callWithCascade, generateTurn } from '@/core/gemini/director';
import { KeyRing, type KV } from '@/core/gemini/keys';
import { friendlyMessage } from '@/core/gemini/errors';
import { CASCADE, modelCascade, migrateConfig } from '@/core/models';
import { AbortedError, RETRY_OFFSETS_S, runWithPatience } from '@/core/patience';
import { OPENING_ACTION } from '@/core/opening';
import { CampaignConfig, Character } from '@/core/schemas/state';
import { db } from '@/services/storage/db';
import { LocalBackend } from '@/features/session/localBackend';
import { runDirectorTurn } from '@/features/session/director';
import { collectPendingInput } from '@/features/session/turnService';
import { buildReport } from '@/core/report';
import { clearLogs, getLogs, log } from '@/core/logger';
import { signManifest } from './helpers/signing';

vi.mock('@/core/publicKeys', async () => (await import('./helpers/signing')).testPublicKeys);

const memKV = (): KV => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};
const ring = () => {
  const r = new KeyRing(memKV());
  r.add('test-key-A-aaaaaaaaaaaaaaaaaaaaaaaa');
  return r;
};
const manifest = signManifest({ version: '9.9.9', channel: 'stable', url: 'https://github.com/Danix29/ballentines-tavern/releases/download/ota-v9.9.9/dist.zip', sha256: 'a'.repeat(64), notes: 'n' });
const err503 = () => Object.assign(new Error('{"error":{"code":503,"status":"UNAVAILABLE","message":"high demand"}}'), { status: 503 });

describe('OTA: CapacitorHttp, respaldo CORS y deduplicación', () => {
  it('usa version.json cuando responde', async () => {
    const get: HttpGet = vi.fn(async () => ({ status: 200, data: manifest }));
    expect((await loadManifest('Danix29/ballentines-tavern', 'stable', get)).manifest.version).toBe('9.9.9');
    expect(get).toHaveBeenCalledTimes(1);
  });
  it('si version.json falla (CORS) cae a la API de GitHub y toma el hash del digest', async () => {
    const calls: string[] = [];
    const get: HttpGet = async (url) => {
      calls.push(url);
      if (url.includes('releases/latest/download')) throw new TypeError('Failed to fetch');
      return { status: 200, data: { tag_name: 'ota-v9.9.9', body: 'Novedades', assets: [{ name: 'dist.zip', browser_download_url: manifest.url, digest: `sha256:${'b'.repeat(64)}` }] } };
    };
    const m = await loadManifest('Danix29/ballentines-tavern', 'stable', get);
    expect(m).toMatchObject({ manifest: { version: '9.9.9', sha256: 'b'.repeat(64), notes: 'Novedades' }, origin: 'aviso' });
    expect(calls[1]).toContain('api.github.com/repos/Danix29/ballentines-tavern/releases/latest');
  });
  it('rechaza releases sin dist.zip o sin hash, y URLs que no sean de GitHub Releases', () => {
    expect(() => manifestFromGithubRelease({ tag_name: 'ota-v1.0.0', assets: [] }, 'stable')).toThrow();
    expect(() => manifestFromGithubRelease({ tag_name: 'ota-v1.0.0', assets: [{ name: 'dist.zip', browser_download_url: manifest.url }] }, 'stable')).toThrow();
    expect(() => manifestFromGithubRelease({ tag_name: 'ota-v1.0.0', assets: [{ name: 'dist.zip', browser_download_url: 'https://evil.example/dist.zip', digest: `sha256:${'a'.repeat(64)}` }] }, 'stable')).toThrow();
  });
  it('errores claros en castellano: sin internet o GitHub inalcanzable', async () => {
    const fail: HttpGet = async () => { throw new Error('boom'); };
    await expect(loadManifest('o/r', 'stable', fail, () => false)).rejects.toThrow('Sin conexión a internet');
    await expect(loadManifest('o/r', 'stable', fail, () => true)).rejects.toThrow('No se pudo contactar con GitHub');
    await expect(loadManifest('o/r', 'stable', fail, () => true)).rejects.toBeInstanceOf(NetworkUnavailableError);
  });
  it('comprobaciones concurrentes comparten una sola petición y el resultado se cachea', async () => {
    resetOtaCache();
    const get = vi.fn<HttpGet>(async () => ({ status: 200, data: manifest }));
    const [a, b] = await Promise.all([checkForUpdate('stable', '0.1.0', get), checkForUpdate('stable', '0.1.0', get)]);
    expect(get).toHaveBeenCalledTimes(1);
    expect(a).toEqual(b);
    expect(a.phase).toBe('available');
    await checkForUpdate('stable', '0.1.0', get);
    expect(get).toHaveBeenCalledTimes(1); // caché de 20 s
  });
  it('nativeGet usa CapacitorHttp.get y parsea JSON devuelto como texto', async () => {
    vi.resetModules();
    const getMock = vi.fn(async () => ({ status: 200, data: JSON.stringify(manifest) }));
    vi.doMock('@capacitor/core', async (orig) => ({ ...(await orig<Record<string, unknown>>()), CapacitorHttp: { get: getMock } }));
    const mod = await import('@/features/ota/manifest');
    const r = await mod.nativeGet('https://github.com/x/y/releases/latest/download/version.json');
    expect(getMock).toHaveBeenCalledWith(expect.objectContaining({ url: expect.stringContaining('version.json'), responseType: 'json' }));
    expect((r.data as typeof manifest).version).toBe('9.9.9');
    vi.doUnmock('@capacitor/core');
  });
});

describe('503 y cascada de modelos', () => {
  it('503, UNAVAILABLE, overloaded y high demand son temporales (overload), no "other"', () => {
    for (const e of [{ status: 503 }, new Error('UNAVAILABLE'), new Error('model is overloaded'), new Error('This model is currently experiencing high demand')]) expect(classifyError(e)).toBe('overload');
    expect(classifyError(new Error('boom'))).toBe('other');
  });
  it('la cascada es descendente, sin duplicados y empieza por el modelo elegido', () => {
    expect(modelCascade('gemini-4-hydrogen')).toEqual([...CASCADE]);
    expect(modelCascade('mi-modelo')).toEqual(['mi-modelo', ...CASCADE]);
    expect(modelCascade('gemini-3.5-flash')).toEqual(['gemini-3.5-flash', 'gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite']);
  });
  it('pasa al siguiente modelo ante 503 y responde con el de respaldo', async () => {
    const used: string[] = [];
    const generate: Generate = async (_k, req) => {
      used.push(req.model);
      if (req.model !== 'gemini-3.5-flash') throw err503();
      return { text: 'ok', tokensIn: 1, tokensOut: 1 };
    };
    expect(await callWithCascade({ ring: ring(), generate }, { model: 'x', prompt: 'p' }, modelCascade('gemini-4-hydrogen'))).toBe('ok');
    expect(used).toEqual(['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash']);
  });
  it('si toda la pasada falla lanza DirectorBusyError (reintentable) y el mensaje al jugador no contiene JSON', async () => {
    const generate: Generate = async () => { throw err503(); };
    const e = await callWithCascade({ ring: ring(), generate }, { model: 'x', prompt: 'p' }, modelCascade('x')).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(DirectorBusyError);
    expect(friendlyMessage(e)).not.toMatch(/[{}"]/);
    expect(friendlyMessage(err503())).toBe('El Director no ha podido responder. Puedes reintentarlo.');
    expect(new ModelOverloadedError('m').name).toBe('ModelOverloadedError');
  });
  it('runWithPatience reintenta en 6/13/21/29 s y acaba con éxito', async () => {
    expect([...RETRY_OFFSETS_S]).toEqual([6, 13, 21, 29]);
    let t = 0;
    const waits: number[] = [];
    let n = 0;
    const res = await runWithPatience(async () => { if (++n < 4) throw new DirectorBusyError(); return 'listo'; }, {
      isRetryable: (e) => e instanceof DirectorBusyError, now: () => t, sleep: async (ms) => { waits.push(ms); t += ms; },
    });
    expect(res).toBe('listo');
    expect(waits).toEqual([6000, 7000, 8000]);
  });
  it('tras 4 reintentos fallidos propaga el error; los no reintentables salen al instante; el deadline corta', async () => {
    let calls = 0;
    await expect(runWithPatience(async () => { calls++; throw new DirectorBusyError(); }, { isRetryable: () => true, sleep: async () => {}, now: () => 0 })).rejects.toBeInstanceOf(DirectorBusyError);
    expect(calls).toBe(5);
    calls = 0;
    await expect(runWithPatience(async () => { calls++; throw new Error('x'); }, { isRetryable: () => false, sleep: async () => {} })).rejects.toThrow('x');
    expect(calls).toBe(1);
    calls = 0;
    await expect(runWithPatience(async () => { calls++; throw new DirectorBusyError(); }, { isRetryable: () => true, deadline: 5000, now: () => 0, sleep: async () => {} })).rejects.toBeInstanceOf(DirectorBusyError);
    expect(calls).toBe(1); // el primer reintento (6 s) ya supera el presupuesto
  });
  it('cancelar con AbortController interrumpe la espera', async () => {
    const ac = new AbortController();
    const p = runWithPatience(async () => { throw new DirectorBusyError(); }, { isRetryable: () => true, signal: ac.signal });
    setTimeout(() => ac.abort(), 20);
    await expect(p).rejects.toBeInstanceOf(AbortedError);
  });
});

describe('campaña con 0 mensajes del narrador tras un 503', () => {
  beforeEach(async () => {
    await Promise.all([db.campaigns, db.characters, db.messages, db.clocks, db.entities, db.rolls].map((t) => t.clear()));
  });
  async function setup() {
    const cfg = CampaignConfig.parse({ title: 'T', settingId: 's', tone: { crudo: 1, melancolico: 1, epico: 1, distendido: 1, intriga: 1, terror: 1 }, narrationModel: 'gemini-4-hydrogen', fastModel: 'gemini-3.5-flash-lite' });
    await db.campaigns.put({ id: 'c1', config: cfg, mode: 'solo', playerIds: ['d'], updatedAt: 1 });
    await db.characters.put({ ...Character.parse({ id: 'ch', ownerId: 'd', name: 'Elara', traits: { temple: 1, ingenio: 1, labia: 1, sigilo: 0, empatia: 0 } }), campaignId: 'c1' });
    const backend = new LocalBackend('c1', 'd');
    return { backend, snap: await backend.load() };
  }
  it('collectPendingInput regenera la apertura en vez de "No hay acciones pendientes"', async () => {
    const { snap } = await setup();
    expect(snap.messages).toHaveLength(0);
    expect(collectPendingInput(snap).actions).toEqual([OPENING_ACTION]);
  });
  it('un 503 persistente no pierde nada y el reintento posterior genera la escena inicial', async () => {
    const { backend, snap } = await setup();
    let up = false;
    const generate: Generate = async () => {
      if (!up) throw err503();
      return { text: JSON.stringify({ narration: 'La taberna huele a lluvia.' }), tokensIn: 1, tokensOut: 1 };
    };
    const deps = { ring: ring(), generate };
    const attempt = () => runDirectorTurn(backend, snap, deps, collectPendingInput(snap), { id: 'd', name: 'Dani' });
    await expect(runWithPatience(attempt, { isRetryable: (e) => e instanceof DirectorBusyError, sleep: async () => {}, now: () => 0, offsets: [6] })).rejects.toBeInstanceOf(DirectorBusyError);
    expect((await backend.load()).messages).toHaveLength(0); // nada a medias
    up = true;
    await runWithPatience(attempt, { isRetryable: (e) => e instanceof DirectorBusyError, sleep: async () => {} });
    const after = await backend.load();
    expect(after.messages.filter((m) => m.role === 'narrator')).toHaveLength(1);
    expect(collectPendingInput(after).actions).toEqual([]); // ya hay escena: no se vuelve a abrir
  });
  it('generateTurn con cascada completa entrega la narración del primer modelo sano', async () => {
    const generate: Generate = async (_k, r) => {
      if (r.model === 'gemini-4-hydrogen') throw err503();
      return { text: JSON.stringify({ narration: `Desde ${r.model}` }), tokensIn: 0, tokensOut: 0 };
    };
    const t = await generateTurn({ ring: ring(), generate }, { model: 'gemini-4-hydrogen', prompt: 'p' }, 'gemini-3.5-flash-lite');
    expect(t.narration).toBe('Desde gemini-3.8-flash');
  });
});

describe('configuración heredada y trazas', () => {
  it('normaliza campañas guardadas antes de split/worldStart/narratorStyle (regresión: pantalla rota al entrar)', () => {
    const legacy = { title: 't', settingId: 's', tone: {}, narrationModel: 'gemini-2.5-flash', fastModel: 'gemini-2.5-flash-lite', length: 'media', recentTurns: 12, chapter: 1 } as unknown as CampaignConfig;
    const { value, changed } = migrateConfig(legacy);
    expect(changed).toBe(true);
    expect(value.split).toEqual([]);
    expect(value.worldStart).toEqual({ day: 1, hour: 18, weather: 'despejado' });
    expect(value.narrationModel).toBe('gemini-4-hydrogen');
    expect(migrateConfig(value).changed).toBe(false); // idempotente
  });
  it('el Reporte Técnico conserva trazas de ~1.500 caracteres sin recortar y sigue redactando claves', () => {
    clearLogs();
    const stack = 'at X (file.js:1:1)\n'.repeat(80).slice(0, 1450);
    log.error('react', 'partida: fallo', { key: 'AI' + 'zaSyA-' + 'x'.repeat(32), stack });
    const r = buildReport({ appVersion: '1', bundleVersion: '1', channel: 'stable', platform: 'web', userAgent: 'ua', keyCount: 0, lastLatencyMs: null, lastModel: '', calls: 0, tokens: { in: 0, out: 0 }, lockState: 'libre', fps3d: null, flags: {}, logs: getLogs(), supabaseConfigured: false });
    expect(r).toContain(stack.slice(0, 900).replace(/\n/g, '\\n'));
    expect(r).not.toMatch(/AIzaSy/);
    expect(r).toContain('[REDACTED]');
  });
});
