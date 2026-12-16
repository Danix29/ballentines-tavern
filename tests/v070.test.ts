import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SETTINGS, TRAIT_VALUES } from '@/core/templates';
import { PREGENS, buildPregen } from '@/core/pregens';
import { ARCHETYPES, avatarArtUrl } from '@/ui/art/portraits';
import { worldArtUrl } from '@/ui/art/worlds';
import { characterTint } from '@/core/glow';
import { resolveBackdrop } from '@/core/backdrop';
import { SCENES } from '@/services/ambient';
import { DICE_SETS, TRAYS } from '@/features/dice3d/sets';
import { RIDDLES, checkAnswer } from '@/core/riddles';
import { EXTRA_RIDDLES } from '@/core/riddlesExtra';
import { EDGE_PX, startsAtEdge } from '@/ui/swipeTabs';
import { CHANGELOG } from '@/core/changelog';

const exists = (url: string) => fs.existsSync(url.replace('./', 'public/')) && fs.statSync(url.replace('./', 'public/')).size > 0;
const unique = (ids: string[]) => new Set(ids).size === ids.length;
const NEW_WORLDS = ['archipielago-bruma', 'imperio-ceniza', 'dunas-obsidiana', 'feria-espejos', 'frontera-hierro', 'abismo-abisal'];

describe('mundos', () => {
  it('12 mundos con id único, acento válido, portada, ambiente y efecto', () => {
    expect(SETTINGS).toHaveLength(12);
    expect(unique(SETTINGS.map((s) => s.id))).toBe(true);
    for (const s of SETTINGS) {
      expect(s.accent).toMatch(/^\d{1,3} \d{1,3} \d{1,3}$/);
      expect(s.accent.split(' ').every((n) => Number(n) <= 255)).toBe(true);
      expect(exists(worldArtUrl(s.id))).toBe(true);
      expect(worldArtUrl(s.id)).toContain(s.id);
      expect(SCENES[s.ambient]).toBeDefined();
      expect(resolveBackdrop({ playing: false, scene: 0, settingId: s.id, reducedMotion: false })).not.toBe('ninguno');
    }
  });
  it('los nuevos traen ganchos, tres facciones y conflicto', () => {
    for (const id of NEW_WORLDS) {
      const s = SETTINGS.find((x) => x.id === id)!;
      expect(s.hooks!.length).toBeGreaterThanOrEqual(3);
      expect(s.factions).toHaveLength(3);
      expect(s.conflict.length).toBeGreaterThan(20);
    }
  });
});

describe('personajes listos para jugar', () => {
  it('12 retratos con archivo y 8 pregenerados válidos y equilibrados', () => {
    expect(ARCHETYPES).toHaveLength(12);
    expect(unique(ARCHETYPES.map((a) => a.id))).toBe(true);
    for (const a of ARCHETYPES) {
      expect(avatarArtUrl(a.id)).toContain(a.id);
      expect(exists(avatarArtUrl(a.id))).toBe(true);
    }
    expect(PREGENS).toHaveLength(8);
    for (const p of PREGENS) {
      expect(p.accent).toMatch(/^#[0-9A-F]{6}$/);
      expect(Object.values(p.traits).sort((a, b) => b - a)).toEqual([...TRAIT_VALUES]);
      const ch = buildPregen(p.id, 'yo');
      expect(ch.portraitKey).toBe(`arq:${p.id}`);
      expect(ch.quirks.map((q) => q.kind)).toEqual(['virtud', 'defecto']);
      expect(ch.concept).toContain('Equipo:');
      const n = parseInt(p.accent.slice(1), 16);
      expect(characterTint(ch)).toBe(`${n >> 16} ${(n >> 8) & 255} ${n & 255}`);
    }
  });
});

describe('arte de dados y mesas', () => {
  it('cuatro sets ilustrados con archivo; el resto usa el renderizado de respaldo', () => {
    const art = DICE_SETS.filter((d) => d.art);
    expect(art.map((d) => d.id).sort()).toEqual(['ambar', 'escarcha', 'hueso', 'obsidiana']);
    for (const d of art) expect(exists(d.art!)).toBe(true);
    expect(DICE_SETS.length - art.length).toBeGreaterThan(0);
    for (const t of TRAYS) if (t.art) expect(exists(t.art)).toBe(true);
  });
});

describe('acertijos', () => {
  it('ids únicos, sin campos vacíos y con la ampliación', () => {
    expect(unique(RIDDLES.map((r) => r.id))).toBe(true);
    expect(EXTRA_RIDDLES.length).toBeGreaterThanOrEqual(24);
    for (const r of RIDDLES) {
      expect(r.text.trim().length).toBeGreaterThan(10);
      expect(r.answers.length).toBeGreaterThan(0);
      expect(r.answers.every((a) => a.trim())).toBe(true);
      expect(r.hint.trim()).not.toBe('');
      expect(r.answers.every((a) => checkAnswer(r, a))).toBe(true);
    }
  });
  it('los nuevos tienen tema, dificultad y pistas progresivas, con los tres niveles', () => {
    for (const r of EXTRA_RIDDLES) {
      expect(r.theme).toBeDefined();
      expect(r.more!.length).toBeGreaterThanOrEqual(1);
    }
    expect([...new Set(EXTRA_RIDDLES.map((r) => r.difficulty))].sort()).toEqual([1, 2, 3]);
    expect(new Set(EXTRA_RIDDLES.map((r) => r.theme)).size).toBe(7);
    expect(checkAnswer(EXTRA_RIDDLES.find((r) => r.id === 'hermanos')!, '7')).toBe(true);
  });
});

describe('bordes y versión', () => {
  it('ignora los gestos a menos de 24 px de cada lado', () => {
    expect([startsAtEdge(0, 360), startsAtEdge(EDGE_PX - 1, 360), startsAtEdge(360 - EDGE_PX + 1, 360)]).toEqual([true, true, true]);
    expect([startsAtEdge(EDGE_PX, 360), startsAtEdge(180, 360), startsAtEdge(360 - EDGE_PX, 360)]).toEqual([false, false, false]);
    expect(fs.readFileSync('src/features/home/Shell.tsx', 'utf8')).toContain('startsAtEdge(t.clientX, window.innerWidth)');
  });
  it('0.7.0', () => expect(CHANGELOG.some((c) => c.version === '0.7.0')).toBe(true));
});
