import fs from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KeyRing, keySummary, type KV } from '@/core/gemini/keys';
import { OFFICIAL_URL, qrSvg } from '@/services/share';
import { THEMES } from '@/features/themes/themes';
import { CHANGELOG } from '@/core/changelog';

const read = (p: string) => fs.readFileSync(p, 'utf8');
const ring = () => {
  const store = new Map<string, string>();
  const kv: KV = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v) };
  return new KeyRing(kv);
};
const text = (html: string) => html.replace(/<[^>]*>/g, ' ');

afterEach(() => {
  vi.unstubAllGlobals();
  vi.doUnmock('@capacitor/core');
  vi.resetModules();
});

describe('claves', () => {
  it('clearCooldown despeja también el cooldown de voz', () => {
    const r = ring();
    const k = r.add('clave-de-prueba-aaaaaaaaaaaaaaaa');
    r.markExhausted(k.id, 60_000, 'tts');
    r.markExhausted(k.id);
    r.clearCooldown(k.id);
    expect(r.available('tts')).toHaveLength(1);
    expect(r.available('text')).toHaveLength(1);
  });
  it('resumen X/Y activas', () => {
    const r = ring();
    expect(keySummary(r)).toBe('Sin claves');
    const a = r.add('clave-de-prueba-aaaaaaaaaaaaaaaa');
    r.add('clave-de-prueba-bbbbbbbbbbbbbbbb');
    expect(keySummary(r)).toBe('2/2 activas');
    r.setEnabled(a.id, false);
    expect(keySummary(r)).toBe('1/2 activas');
  });
});

describe('PWA', () => {
  async function load(native: boolean) {
    const register = vi.fn(async () => ({ waiting: null, addEventListener: vi.fn(), update: vi.fn() }));
    const unregister = vi.fn(async () => true);
    const listeners = new Map<string, (e: unknown) => void>();
    vi.doMock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => native, isPluginAvailable: () => false }, registerPlugin: () => ({}) }));
    vi.stubGlobal('window', { addEventListener: (n: string, f: (e: unknown) => void) => listeners.set(n, f), matchMedia: () => ({ matches: false }) });
    vi.stubGlobal('document', { addEventListener: vi.fn(), visibilityState: 'visible' });
    vi.stubGlobal('navigator', { serviceWorker: { register, getRegistrations: async () => [{ unregister }], controller: null }, storage: { persist: vi.fn(async () => true) } });
    const pwa = await import('@/services/pwa');
    await pwa.initPwa(true);
    return { pwa, register, unregister, listeners };
  }
  it('en el APK no registra el Service Worker y retira los previos', async () => {
    const { register, unregister } = await load(true);
    expect(register).not.toHaveBeenCalled();
    expect(unregister).toHaveBeenCalled();
  });
  it('en web lo registra y guarda beforeinstallprompt', async () => {
    const { pwa, register, listeners } = await load(false);
    expect(register).toHaveBeenCalledWith('./sw.js', { updateViaCache: 'none' });
    const preventDefault = vi.fn();
    listeners.get('beforeinstallprompt')!({ preventDefault });
    expect(preventDefault).toHaveBeenCalled();
    expect(pwa.usePwa.getState().prompt).not.toBeNull();
  });
  it('detecta Safari de iOS (incluido iPadOS) y descarta otros navegadores', async () => {
    const { pwa } = await load(false);
    const safari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
    expect(pwa.isIosSafari(safari, 5)).toBe(true);
    expect(pwa.isIosSafari(safari.replace('Version/18.0', 'CriOS/130.0'), 5)).toBe(false);
    const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';
    expect([pwa.isIosSafari(mac, 0), pwa.isIosSafari(mac, 5)]).toEqual([false, true]);
  });
  it('el Service Worker excluye no-GET y APIs remotas, y el manifiesto usa los iconos reales', () => {
    const sw = read('public/sw.js');
    expect(sw).toContain("request.method !== 'GET'");
    expect(sw).toContain('ignoreVary: true');
    for (const host of ['generativelanguage.googleapis.com', 'supabase.co', 'api.github.com']) expect(sw).toContain(host);
    const m = JSON.parse(read('public/manifest.webmanifest')) as { scope: string; icons: { src: string }[] };
    expect(m.scope).toBe('./');
    for (const i of m.icons) expect(fs.statSync(`public/${i.src}`).size).toBeGreaterThan(0);
    expect(fs.statSync('public/icons/icon-180.png').size).toBeGreaterThan(0);
  });
});

describe('compartir y ajustes', () => {
  it('el QR local es un SVG de la URL oficial', async () => {
    expect(OFFICIAL_URL).toBe('https://danix29.github.io/ballentines-tavern/');
    const svg = await qrSvg(OFFICIAL_URL);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('<path');
  });
  it('Ajustes no muestra jerga, ni apodo ni tema visual', async () => {
    const { SettingsScreen } = await import('@/features/settings/SettingsScreen');
    const { OtaPanel } = await import('@/features/ota/OtaPanel');
    const visible = text(renderToStaticMarkup(createElement(SettingsScreen, { onBack: () => undefined })) + renderToStaticMarkup(createElement(OtaPanel)));
    expect(visible).not.toMatch(/\b(OTA|stable|beta)\b/i);
    expect(visible).not.toMatch(/Apodo|Tema visual|AMOLED/);
    for (const block of ['Claves de Gemini', 'Compartir', 'Copia de seguridad', 'Aplicación']) expect(visible).toContain(block);
  });
  it('el apodo vive en Cuenta y Personalizado ocupa todo el ancho', () => {
    expect(read('src/features/settings/AccountSection.tsx')).toContain('Apodo');
    expect(read('src/features/themes/ThemePicker.tsx')).toContain('col-span-full');
    expect(THEMES).toHaveLength(6);
  });
  it('0.6.0', () => expect(CHANGELOG.some((c) => c.version === '0.6.0')).toBe(true));
});
