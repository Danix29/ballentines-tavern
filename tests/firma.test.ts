import 'fake-indexeddb/auto';
import crypto_, { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StoryCatalogEntry } from '@/core/schemas/story';
import { CATALOG_CONTEXT, OTA_CONTEXT, canonicalJson, fromBase64, isSignature, otaMessage } from '@/core/signature';
import { verifyCatalog, verifyOta, verifySignature } from '@/core/verify';
import { UntrustedUpdateError, assertTrusted, type HttpGet } from '@/features/ota/manifest';
import { checkForUpdate, downloadUpdate, resetOtaCache } from '@/features/ota/updater';
import { validateManifest } from '@/features/ota/version';
import { downloadEntry, offlineCatalog, refreshCatalog } from '@/features/stories/library';
import { SourcesModal } from '@/features/stories/SourcesModal';
import { OFFICIAL_SOURCE, UNSIGNED_LABEL, VERIFIED_LABEL } from '@/features/stories/sources';
import { decryptText, encryptText } from '@/services/storage/crypto';
import { db } from '@/services/storage/db';
import { kv } from '@/services/storage/prefs';
import { KEYS, sign, signCatalog, signManifest, testPublicKeys } from './helpers/signing';

const native = vi.hoisted(() => ({ on: false, download: vi.fn(async (o: { version: string }) => ({ id: `b-${o.version}` })) }));
vi.mock('@/core/publicKeys', async () => (await import('./helpers/signing')).testPublicKeys);
vi.mock('@capacitor/core', async (orig) => {
  const actual = await orig<{ Capacitor: object }>();
  return { ...actual, Capacitor: { ...actual.Capacitor, isNativePlatform: () => native.on } };
});
vi.mock('@capgo/capacitor-updater', () => ({ CapacitorUpdater: { download: native.download, addListener: async () => ({ remove: async () => undefined }) } }));

const read = (p: string) => fs.readFileSync(p, 'utf8');
const base = { version: '9.9.9', channel: 'stable' as const, url: 'https://github.com/o/r/releases/download/ota-v9.9.9/dist.zip', sha256: 'a'.repeat(64), notes: 'n' };
const flip = (b64: string) => { const u = fromBase64(b64); u[100] = u[100]! ^ 1; return btoa(String.fromCharCode(...u)); };

afterEach(() => { vi.unstubAllGlobals(); native.on = false; native.download.mockClear(); });

describe('ML-DSA-44', () => {
  it('acepta la firma válida, también la de la clave de reserva', () => {
    expect(verifyOta(signManifest(base))).toBe(true);
    expect(verifyOta(signManifest(base, KEYS.reserve))).toBe(true);
  });
  it('rechaza versión, canal o hash modificados', () => {
    const m = signManifest(base);
    for (const p of [{ version: '10.0.0' }, { channel: 'beta' }, { sha256: 'b'.repeat(64) }]) expect(verifyOta({ ...m, ...p })).toBe(false);
  });
  it('rechaza firmas alteradas, ajenas, mal formadas o de otro uso, sin lanzar', () => {
    const m = signManifest(base);
    expect(verifyOta({ ...m, signature: { ...m.signature, value: flip(m.signature.value) } })).toBe(false);
    expect(verifyOta(signManifest(base, KEYS.stranger))).toBe(false);
    expect(verifyOta(signManifest(base, KEYS.catalog))).toBe(false);
    expect(verifyOta({ ...m, signature: sign(otaMessage(base), CATALOG_CONTEXT, KEYS.main) })).toBe(false);
    for (const signature of [undefined, null, 'x', {}, { alg: 'none', value: m.signature.value }, { alg: 'ML-DSA-44', value: 'AAAA' }, { alg: 'ML-DSA-44', value: '***' }]) expect(verifyOta({ ...base, signature })).toBe(false);
    expect(verifySignature(otaMessage(base), OTA_CONTEXT, m.signature, [])).toBe(false);
  });
  it('el formato y el orden de las claves no cambian lo firmado', () => {
    expect(canonicalJson({ b: [1, { d: null, c: 'ñ"' }], a: undefined })).toBe('{"b":[1,{"c":"ñ\\"","d":null}]}');
    const signed = JSON.parse(signCatalog('{"entries":[],"schemaVersion":1}')) as object;
    expect(verifyCatalog(JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(signed).reverse()), null, 4)))).toBe(true);
    expect(verifyCatalog({ ...signed, extra: 1 })).toBe(false); // también cubre campos que la app no conoce
    expect(verifyCatalog(null)).toBe(false);
  });
  const nodeHasIt = (() => { try { crypto_.generateKeyPairSync('ml-dsa-44' as never); return true; } catch { return false; } })();
  it.skipIf(!nodeHasIt)('OpenSSL (Node) da por buena la misma firma: no depende de una sola implementación', () => {
    const der = Buffer.concat([Buffer.from('30820532300b0609608648016503040311038205210' + '0', 'hex'), Buffer.from(KEYS.main.publicKey)]);
    const key = crypto_.createPublicKey({ key: der, format: 'der', type: 'spki' });
    const m = signManifest(base);
    const check = (msg: Uint8Array) => crypto_.verify(null, msg, { key, context: Buffer.from(OTA_CONTEXT) } as never, Buffer.from(m.signature.value, 'base64'));
    expect(check(otaMessage(base))).toBe(true);
    expect(check(otaMessage({ ...base, version: '1.0.0' }))).toBe(false);
  });
});

describe('claves de la app', () => {
  it('son tres, distintas, del tamaño correcto y no son las de las pruebas', async () => {
    const real = await vi.importActual<typeof testPublicKeys>('@/core/publicKeys');
    const all = [...real.OTA_KEYS, ...real.CATALOG_KEYS];
    expect(new Set(all).size).toBe(3);
    expect(all.map((k) => fromBase64(k).length)).toEqual([1312, 1312, 1312]);
    expect(all.filter((k) => [...testPublicKeys.OTA_KEYS, ...testPublicKeys.CATALOG_KEYS].includes(k))).toEqual([]);
  });
  it('el verificador solo se carga bajo demanda y las semillas no pueden acabar en el repositorio', () => {
    const files = fs.readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f)).map((f) => `src/${f.replace(/\\/g, '/')}`);
    const eager = files.filter((f) => f !== 'src/core/verify.ts' && /from '(@noble\/|@\/core\/verify|@\/core\/publicKeys|\.\/verify)/.test(read(f)));
    expect(eager).toEqual([]);
    expect(read('.gitignore')).toContain('*.seed');
  });
});

describe('actualización OTA', () => {
  beforeEach(() => resetOtaCache());
  const from = (data: unknown): HttpGet => async () => ({ status: 200, data });
  it('ofrece la versión firmada', async () => expect(await checkForUpdate('stable', '1.0.0', from(signManifest(base)))).toMatchObject({ phase: 'available', verified: true }));
  it('rechaza sin firma, con firma ajena o con una beta en el canal estable', async () => {
    for (const m of [base, signManifest(base, KEYS.stranger), signManifest({ ...base, channel: 'beta' as const })]) {
      expect(await checkForUpdate('stable', '1.0.0', from(m), true)).toMatchObject({ phase: 'error', message: expect.stringContaining('firma válida') });
    }
  });
  it('si solo responde la API de GitHub avisa, pero no deja instalar', async () => {
    const get: HttpGet = async (url) => (url.includes('api.github.com') ? { status: 200, data: { tag_name: 'ota-v9.9.9', assets: [{ name: 'dist.zip', browser_download_url: base.url, digest: `sha256:${base.sha256}` }] } } : { status: 404, data: null });
    const s = await checkForUpdate('stable', '1.0.0', get);
    expect(s).toMatchObject({ phase: 'available', verified: false });
    native.on = true;
    await expect(downloadUpdate((s as { manifest: typeof base }).manifest, 'stable', () => undefined)).rejects.toBeInstanceOf(UntrustedUpdateError);
    expect(native.download).not.toHaveBeenCalled();
  });
  it('estar al día no exige firma: las versiones ya publicadas no la llevan', async () => expect(await checkForUpdate('stable', '9.9.9', from(base))).toMatchObject({ phase: 'uptodate' }));
  it('vuelve a verificar justo antes de descargar', async () => {
    native.on = true;
    const m = validateManifest(signManifest(base));
    expect(await downloadUpdate(m, 'stable', () => undefined)).toBe('b-9.9.9');
    expect(native.download).toHaveBeenCalledWith(expect.objectContaining({ checksum: base.sha256 }));
    await expect(downloadUpdate({ ...m, sha256: 'c'.repeat(64) }, 'stable', () => undefined)).rejects.toBeInstanceOf(UntrustedUpdateError);
    await expect(assertTrusted(m, 'beta')).rejects.toBeInstanceOf(UntrustedUpdateError);
    expect(native.download).toHaveBeenCalledTimes(1);
  });
});

describe('catálogo de historias', () => {
  const OFFICIAL = OFFICIAL_SOURCE.url;
  const EXTERNAL = 'https://otra.test/catalog.json';
  const cart = (id: string) => JSON.stringify({ ...(JSON.parse(read('public/stories/la-ultima-ronda.json')) as object), id });
  const sha = (s: string) => createHash('sha256').update(s).digest('hex');
  const entry = (id: string, p: Partial<StoryCatalogEntry> = {}) => ({ id, title: id, summary: 's', settingId: 'sci-fi', estimatedMinutes: 5, credits: { author: 'A', license: 'CC BY 4.0', sourceName: 'S' }, cartridgeUrl: `https://ejemplo.com/${id}.json`, ...p });
  const cat = (...entries: object[]) => JSON.stringify({ schemaVersion: 1, entries });
  const serve = (map: Record<string, string>) => vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.startsWith('./')) return new Response(read(`public/${url.slice(2)}`));
    return url in map ? new Response(map[url]) : Promise.reject(new Error('sin red'));
  }));
  const byId = (c: { entries: StoryCatalogEntry[] }, id: string) => c.entries.find((e) => e.id === id);
  beforeEach(async () => { kv.setItem(`bt.catalog:${OFFICIAL}`, ''); await db.stories.clear(); });

  it('distingue la oficial verificada de la externa sin firmar', async () => {
    serve({ [OFFICIAL]: signCatalog(cat(entry('una'))), [EXTERNAL]: cat(entry('dos', { origin: 'oficial' })) });
    const r = await refreshCatalog([OFFICIAL, EXTERNAL]);
    expect(r.official).toBe('verificada');
    expect(byId(r, 'una')?.origin).toBe('oficial');
    expect(byId(r, 'dos')?.origin).toBe('externa'); // aunque el catálogo diga otra cosa
    expect(byId(r, 'la-ultima-ronda')?.origin).toBe('integrada');
  });
  it('una fuente externa no puede suplantar una historia oficial', async () => {
    const fake = cat(entry('una', { title: 'falsa' }));
    serve({ [OFFICIAL]: signCatalog(cat(entry('una'))), [EXTERNAL]: fake, 'https://raw.githubusercontent.com/Danix29/ballentines-tavern/main/public/stories/catalog.json': fake });
    expect(byId(await refreshCatalog([EXTERNAL, OFFICIAL]), 'una')).toMatchObject({ title: 'una', origin: 'oficial' });
  });
  it('la oficial alterada o sin firma se rechaza y queda la última copia verificada', async () => {
    const good = signCatalog(cat(entry('una')));
    serve({ [OFFICIAL]: good });
    await refreshCatalog([OFFICIAL]);
    for (const bad of [good.replace('"title":"una"', '"title":"otra"'), cat(entry('una', { title: 'otra' })), signCatalog(cat(entry('una', { title: 'otra' })), KEYS.stranger)]) {
      serve({ [OFFICIAL]: bad });
      const r = await refreshCatalog([OFFICIAL]);
      expect([r.official, r.missing, byId(r, 'una')?.title]).toEqual(['rechazada', [], 'una']);
    }
    expect(byId(await offlineCatalog([OFFICIAL]), 'una')?.origin).toBe('oficial');
  });
  it('las copias guardadas por versiones anteriores, sin firma, no se dan por oficiales', async () => {
    kv.setItem(`bt.catalog:${OFFICIAL}`, cat(entry('vieja')));
    serve({});
    expect(byId(await offlineCatalog([OFFICIAL]), 'vieja')).toBeUndefined();
    expect(await refreshCatalog([OFFICIAL])).toMatchObject({ official: 'sin-datos', missing: [OFFICIAL] });
  });
  it('la historia descargada debe coincidir con la huella firmada', async () => {
    const url = 'https://ejemplo.com/una.json';
    const good = cart('una');
    serve({ [url]: good });
    await downloadEntry(entry('una', { origin: 'oficial', cartridgeSha256: sha(good) }));
    expect(await db.stories.count()).toBe(1);
    await db.stories.clear();
    serve({ [url]: good.replace('"title"', ' "title"') });
    await expect(downloadEntry(entry('una', { origin: 'oficial', cartridgeSha256: sha(good) }))).rejects.toThrow('no coincide');
    await expect(downloadEntry(entry('una', { origin: 'oficial' }))).rejects.toThrow('huella firmada');
    expect(await db.stories.count()).toBe(0);
    await downloadEntry(entry('una', { origin: 'externa' })); // las externas siguen funcionando sin huella
    expect(await db.stories.count()).toBe(1);
  });
  it('la pantalla de fuentes muestra el estado de la firma', () => {
    const draw = (official: 'verificada' | 'rechazada') => renderToStaticMarkup(createElement(SourcesModal, { official, onClose: () => undefined, onRefresh: () => undefined, busy: false, status: '' }));
    expect(draw('verificada')).toContain(VERIFIED_LABEL);
    expect(draw('rechazada')).not.toContain(VERIFIED_LABEL);
    expect([VERIFIED_LABEL, UNSIGNED_LABEL]).toEqual(['Fuente oficial verificada (ML-DSA-44)', 'Fuente externa sin firmar']);
  });
});

it('las copias cifradas derivan una clave AES-GCM de 256 bits no exportable', async () => {
  const derive = vi.spyOn(crypto.subtle, 'deriveKey');
  await decryptText(await encryptText('x', 'secreto-largo', 100_000), 'secreto-largo');
  expect(derive).toHaveBeenCalledTimes(2);
  for (const r of derive.mock.results) {
    const key = (await r.value) as CryptoKey;
    expect(key.algorithm).toMatchObject({ name: 'AES-GCM', length: 256 });
    expect(key.extractable).toBe(false);
  }
  derive.mockRestore();
});
it('isSignature no acepta otros algoritmos', () => expect(isSignature({ alg: 'RSA', value: 'AAAA' })).toBe(false));
