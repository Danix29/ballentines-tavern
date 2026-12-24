import { describe, expect, it } from 'vitest';
import { buildAlbum } from '@/core/album';
import { accentFromPixels } from '@/core/palette';
import type { Message } from '@/core/schemas/state';
import { isPlumbing } from '@/core/shared';
import { tensionGain, tensionOf } from '@/core/tension';
import { materialRecipe, tintedRecipe } from '@/features/dice3d/materials';
import { isSfx } from '@/services/sfx';

const msg = (o: Partial<Message>): Message => ({ id: 'm', campaignId: 'c', channel: 'ic', role: 'narrator', kind: 'msg', authorId: 'a', authorName: 'Ana', text: 't', visibility: 'public', recipientId: null, chapter: 1, meta: null, createdAt: 1, ...o });

describe('tensión', () => {
  it('es cero en calma y nunca pasa de uno', () => {
    expect(tensionOf({ clocks: [], characters: [] })).toBe(0);
    expect(tensionOf({ clocks: [{ kind: 'peligro', segments: 4, filled: 4 }], characters: [{ stress: 10 }], fighting: true })).toBe(1);
  });
  it('ignora relojes vacíos y los que no son de peligro', () => {
    expect(tensionOf({ clocks: [{ kind: 'peligro', segments: 0, filled: 0 }, { kind: 'progreso', segments: 4, filled: 4 }], characters: [] })).toBe(0);
  });
  it('la capa no suena hasta pasar la mitad', () => {
    expect(tensionGain(0.5)).toBe(0);
    expect(tensionGain(1)).toBe(0.6);
  });
});

describe('color de una imagen', () => {
  const px = (...c: number[][]) => c.flatMap(([r, g, b, a = 255]) => [r!, g!, b!, a]);
  it('gana el tono más presente entre los vivos', () => {
    const hex = accentFromPixels(px([200, 30, 30], [190, 25, 30], [30, 30, 200], [128, 128, 128]))!;
    expect(parseInt(hex.slice(1, 3), 16)).toBeGreaterThan(150);
    expect(parseInt(hex.slice(5, 7), 16)).toBeLessThan(80);
  });
  it('sin color vivo no propone nada', () => {
    expect(accentFromPixels(px([10, 10, 10], [128, 128, 128], [255, 0, 0, 0]))).toBeNull();
    expect(accentFromPixels([])).toBeNull();
  });
});

describe('álbum', () => {
  const png = 'data:image/png;base64,AAAA';
  it('escapa el texto, separa capítulos e incluye las ilustraciones', () => {
    const html = buildAlbum({ title: '<b>X</b>', characters: [{ name: 'Ana', concept: '"maga"', portrait: png }], images: { m1: png }, messages: [msg({ id: 'm1', text: '<script>1</script>' }), msg({ id: 'm2', chapter: 2, role: 'player', text: 'Entro' })] });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;b&gt;X');
    expect(html).toContain('Capítulo 2');
    expect(html.match(/<img /g)).toHaveLength(2);
  });
  it('deja fuera susurros, charla de mesa e imágenes que no son datos', () => {
    const html = buildAlbum({ title: 'T', characters: [], images: { a: 'https://x.test/a.png' }, messages: [msg({ id: 'a', text: 'publico' }), msg({ id: 'b', visibility: 'private', text: 'secreto' }), msg({ id: 'c', channel: 'ooc', text: 'charla' })] });
    expect(html).toContain('publico');
    expect(html).not.toMatch(/secreto|charla|<img|x\.test/);
  });
});

describe('dados y efectos', () => {
  it('el color propio cambia la tinta según la luz y rechaza valores raros', () => {
    const base = materialRecipe('obsidiana' as never);
    expect(tintedRecipe(base, 'rojo')).toBe(base);
    expect(tintedRecipe(base, '#ffffff').ink).not.toBe(tintedRecipe(base, '#101010').ink);
  });
  it('un efecto viaja como dato y solo se aceptan los conocidos', () => {
    expect(isPlumbing({ meta: { sfx: 'Trueno' } })).toBe(true);
    expect(isSfx('Trueno')).toBe(true);
    expect(isSfx('rm -rf')).toBe(false);
  });
});
