import { beforeEach, describe, expect, it } from 'vitest';
import { RIDDLES, RUMORS, checkAnswer, dailyIndex, dailyRiddle, dailyRumors, normalize, todayKey } from '@/core/riddles';
import { RANK_NAMES, RANK_XP, rankFor } from '@/core/rank';
import { SET_RULES, isSetUnlocked } from '@/core/unlocks';
import { DICE_SETS } from '@/features/dice3d/sets';
import { useProfile } from '@/store/profile';
import { describeChanges } from '@/core/applyTurn';
import { Character } from '@/core/schemas/state';
import { SETTINGS } from '@/core/templates';
import { parseRoll } from '@/features/session/ChatLog';
import { scan } from '../scripts/scan-glyphs.mjs';

describe('acertijos diarios', () => {
  it('el banco es rico y las respuestas están normalizadas', () => {
    expect(RIDDLES.length).toBeGreaterThanOrEqual(30);
    expect(new Set(RIDDLES.map((r) => r.id)).size).toBe(RIDDLES.length);
    for (const r of RIDDLES) expect(r.answers.length).toBeGreaterThan(0);
  });
  it('es determinista por fecha y estable entre llamadas', () => {
    expect(dailyRiddle('2026-12-16')).toBe(dailyRiddle('2026-12-16'));
    expect(dailyIndex('2026-12-16', 37)).toBe(dailyIndex('2026-12-16', 37));
    const days = new Set(Array.from({ length: 40 }, (_, i) => dailyRiddle(`2027-01-${String(i + 1).padStart(2, '0')}`).id));
    expect(days.size).toBeGreaterThan(10);
  });
  it('acepta tildes, artículos y frases; rechaza lo incorrecto', () => {
    expect(normalize('¡Es EL Sueño!')).toBe('sueno');
    const sueno = RIDDLES.find((r) => r.id === 'sueno')!;
    expect(checkAnswer(sueno, 'el sueño')).toBe(true);
    expect(checkAnswer(sueno, 'creo que es el sueno')).toBe(true);
    expect(checkAnswer(sueno, 'fuego')).toBe(false);
    expect(checkAnswer(sueno, '')).toBe(false);
  });
  it('los rumores diarios son 3 distintos y existen semillas suficientes', () => {
    const r = dailyRumors('2026-12-16');
    expect(r).toHaveLength(3);
    expect(new Set(r.map((x) => x.id)).size).toBe(3);
    for (const x of RUMORS) expect(SETTINGS.some((s) => s.id === x.settingId)).toBe(true);
    expect(todayKey(new Date(2026, 11, 5))).toBe('2026-12-05');
  });
});

describe('rango de taberna', () => {
  it('10 rangos, 6 nombres, progreso y máximo', () => {
    expect(RANK_XP).toHaveLength(10);
    expect(RANK_NAMES).toEqual(['Forastero', 'Parroquiano', 'Buscador', 'Mercenario', 'Cronista', 'Leyenda']);
    expect(rankFor(0)).toMatchObject({ rank: 1, name: 'Forastero', into: 0, need: 20 });
    expect(rankFor(25)).toMatchObject({ rank: 2, into: 5 });
    expect(rankFor(10_000)).toMatchObject({ rank: 10, name: 'Leyenda', need: null });
    expect(rankFor(-5).rank).toBe(1);
  });
});

describe('perfil: destino, acertijos y dados', () => {
  beforeEach(() => useProfile.setState({ destiny: 1, xp: 0, riddlesSolved: 0, crits: 0, chapters: 0, run: null, equippedSet: 'obsidiana', streak: 0, lastSolved: '' }));

  it('resolver el acertijo diario da +1 Destino y XP; no se puede repetir', () => {
    const p = useProfile.getState();
    p.startRiddle();
    expect(useProfile.getState().resolveAttempt(true, false)).toBe(true);
    const after = useProfile.getState();
    expect(after.destiny).toBe(2);
    expect(after.xp).toBe(30);
    expect(after.riddlesSolved).toBe(1);
    expect(after.resolveAttempt(true, false)).toBe(false);
    expect(useProfile.getState().destiny).toBe(2);
  });
  it('3 fallos o el tiempo agotado cierran el intento sin premio', () => {
    useProfile.getState().startRiddle();
    for (let i = 0; i < 3; i++) useProfile.getState().resolveAttempt(false, false);
    expect(useProfile.getState().run?.failed).toBe(true);
    expect(useProfile.getState().destiny).toBe(1);
    useProfile.setState({ run: null });
    useProfile.getState().startRiddle();
    useProfile.getState().resolveAttempt(true, true); // fuera de tiempo
    expect(useProfile.getState().destiny).toBe(1);
  });
  it('gastar Destino descuenta y no baja de cero', () => {
    expect(useProfile.getState().spendDestiny()).toBe(true);
    expect(useProfile.getState().spendDestiny()).toBe(false);
    expect(useProfile.getState().destiny).toBe(0);
  });
  it('los sets básicos están abiertos y los especiales se desbloquean jugando', () => {
    const none = { crits: 0, riddlesSolved: 0, chapters: 0 };
    expect(DICE_SETS.filter((s) => isSetUnlocked(s.id, none)).map((s) => s.id).sort()).toEqual(['ambar', 'hueso', 'obsidiana']);
    expect(isSetUnlocked('escarcha', { ...none, crits: 1 })).toBe(true);
    expect(isSetUnlocked('espectro', { ...none, riddlesSolved: 2 })).toBe(false);
    expect(isSetUnlocked('espectro', { ...none, riddlesSolved: 3 })).toBe(true);
    expect(isSetUnlocked('bronce', { ...none, chapters: 1 })).toBe(true);
    expect(Object.keys(SET_RULES)).toHaveLength(DICE_SETS.length);
  });
  it('equipar exige haberlo desbloqueado; sacar un crítico lo abre', () => {
    expect(useProfile.getState().equip('escarcha')).toBe(false);
    useProfile.getState().recordRoll('critico');
    expect(useProfile.getState().equip('escarcha')).toBe(true);
    expect(useProfile.getState().equippedSet).toBe('escarcha');
  });
});

describe('modo lectura y eventos', () => {
  it('parseRoll separa cabecera, grado y detalle', () => {
    const r = parseRoll('Elara — Labia: [14] +0 = 14 · Éxito con coste (sacarle información)');
    expect(r).toMatchObject({ head: 'Elara · Labia', degree: 'Éxito con coste' });
    expect(parseRoll('texto libre').head).toBe('Tirada');
  });
  it('describeChanges resume relojes y vínculos', () => {
    const ch = Character.parse({ id: 'c', ownerId: 'u', name: 'Elara', traits: { temple: 1, ingenio: 1, labia: 1, sigilo: 0, empatia: 0 }, bonds: [{ npcId: 'n', name: 'Brannoc', trust: 3 }] });
    const before = { characters: [ch], clocks: [{ id: 'k', name: 'Alarma', kind: 'peligro' as const, segments: 4, filled: 1 }], entities: [] };
    const after = { characters: [{ ...ch, bonds: [{ ...ch.bonds[0]!, trust: 5 }] }], clocks: [{ ...before.clocks[0]!, filled: 3 }], entities: [] };
    const lines = describeChanges(before, after);
    expect(lines).toContain('Reloj «Alarma»: 1/4 → 3/4');
    expect(lines.some((l) => l.includes('Brannoc') && l.includes('confianza +2'))).toBe(true);
    expect(describeChanges(before, before)).toEqual([]);
  });
});

describe('interfaz sin emoticonos', () => {
  it('src/ no contiene emoticonos ni símbolos pictográficos', () => {
    expect(scan('src')).toEqual([]);
  });
});
