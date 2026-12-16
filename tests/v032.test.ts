import 'fake-indexeddb/auto';
import fs from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { WORLD_ART_IDS, worldArtUrl } from '@/ui/art/worlds';
import { ARCHETYPES, avatarArtUrl } from '@/ui/art/portraits';
import { coverPrompt, generateImage, portraitPrompt } from '@/features/media/portrait';
import { db } from '@/services/storage/db';
import { keyRing } from '@/store/runtime';
import { useSettings } from '@/store/settings';
import { geminiImage } from '@/core/gemini/client';
import { CHANGELOG } from '@/core/changelog';

vi.mock('@/core/gemini/client', async (orig) => ({ ...(await orig<typeof import('@/core/gemini/client')>()), geminiImage: vi.fn(async () => ({ base64: 'AAAA', mime: 'image/png' })) }));

const files = [...[...WORLD_ART_IDS, 'default'].map((id) => `public/art/worlds/${id}.webp`), ...[...ARCHETYPES.map((a) => a.id), 'tabernero', 'default'].map((id) => `public/art/avatars/${id}.webp`)];

describe('arte estático', () => {
  it.each(files)('existe y no está vacío: %s', (f) => {
    expect(fs.existsSync(f) && fs.statSync(f).size > 0).toBe(true);
  });
  it('rutas relativas con respaldo default.webp', () => {
    expect(worldArtUrl('cyberpunk')).toBe('./art/worlds/cyberpunk.webp');
    expect(worldArtUrl('desconocido')).toBe('./art/worlds/default.webp');
    expect(worldArtUrl()).toBe('./art/worlds/default.webp');
    expect(avatarArtUrl('tabernero')).toBe('./art/avatars/tabernero.webp');
    expect(avatarArtUrl('x')).toBe('./art/avatars/default.webp');
  });
});

describe('prompts e imágenes', () => {
  it('estilo oscuro AMOLED y sin texto', () => {
    for (const p of [coverPrompt({ title: 'T', settingId: 'cyberpunk' }), portraitPrompt({ name: 'Elara', concept: 'x', backstory: '' }, 'Neón')]) {
      expect(p).toContain('#000000');
      expect(p).toMatch(/óleo oscura/);
      expect(p).toMatch(/Sin texto, sin letras, sin números, sin marcos/);
    }
  });
  it('desactivadas: error sin llamar a Gemini', async () => {
    useSettings.setState({ imagesEnabled: false });
    await expect(generateImage('cover:off', 'p')).rejects.toThrow(/desactivada/);
    expect(geminiImage).not.toHaveBeenCalled();
  });
  it('force regenera sobre la caché', async () => {
    useSettings.setState({ imagesEnabled: true });
    vi.spyOn(keyRing, 'available').mockReturnValue([{ id: 'k', key: 'test' }] as never);
    vi.stubGlobal('Image', class { width = 10; height = 10; onload?: () => void; set src(_: string) { queueMicrotask(() => this.onload?.()); } });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => null, toDataURL: () => 'data:image/webp;base64,NUEVA' }) });
    await db.images.put({ key: 'cover:x', blob: 'vieja', bytes: 5, createdAt: 1 });
    expect(await generateImage('cover:x', 'p')).toBe('vieja');
    expect(await generateImage('cover:x', 'p', { force: true })).toContain('NUEVA');
    expect((await db.images.get('cover:x'))?.blob).toContain('NUEVA');
    vi.unstubAllGlobals();
  });
});

describe('tarjeta y versión', () => {
  it('characterCard ya no importa react-dom/server', () => {
    expect(fs.readFileSync('src/features/share/characterCard.ts', 'utf8')).not.toContain('react-dom/server');
  });
  it('0.3.2', () => {
    expect(JSON.parse(fs.readFileSync('package.json', 'utf8')).version).toMatch(/^0\.3\./);
    expect(CHANGELOG.some((c) => c.version === '0.3.2')).toBe(true);
  });
});
