import { describe, expect, it } from 'vitest';
import { EMPTY_BESTIARY, joinCombat, saveCreature, saveEncounter } from '@/core/bestiary';
import { MAX_PINNED, addQuest, memoryRules, pinFact, recap, setQuest } from '@/core/campaignNotes';
import { buildSystemPrompt } from '@/core/gemini/prompts';
import { EMPTY_COMBAT, addEffect, addFighter, describeCombat, nextTurn } from '@/core/initiative';
import { SETTINGS } from '@/core/templates';
import { EMPTY_PACK, addCoins, addItem, describePack } from '@/core/inventory';
import { normalizeConfig } from '@/core/models';
import { pickRow, tableRows } from '@/core/oracle';
import { CampaignConfig } from '@/core/schemas/state';
import { secondsLeft } from '@/core/turnTimer';

describe('memoria de la mesa', () => {
  it('fija hechos sin repetir y con tope', () => {
    let list = pinFact([], '  La reina es zurda ');
    expect(pinFact(list, 'la REINA es zurda')).toEqual(['La reina es zurda']);
    expect(pinFact(list, '  ')).toEqual(list);
    for (let i = 0; i < 30; i++) list = pinFact(list, `h${i}`);
    expect(list).toHaveLength(MAX_PINNED);
  });
  it('lleva misiones y se las cuenta al Director', () => {
    const q = setQuest(addQuest(addQuest([], '1', 'Huir'), '2', 'Robar'), '1', 'cumplida');
    expect(memoryRules(['x'], q)).toMatch(/HECHOS FIJADOS[\s\S]*ABIERTAS: Robar[\s\S]*cumplidas: Huir/);
    expect(memoryRules()).toBe('');
    expect(addQuest(q, '3', ' ')).toHaveLength(2);
    const cfg = CampaignConfig.parse({ title: 't', settingId: 's', premise: '', conflict: '', factions: [], tone: SETTINGS[0]!.tone, length: 'media', narrationModel: 'a', fastModel: 'b', recentTurns: 6, pinned: ['El puente cayó'] });
    expect(buildSystemPrompt(cfg)).toContain('El puente cayó');
  });
  it('las campañas antiguas reciben listas vacías', () => {
    const { value, changed } = normalizeConfig({ title: 'vieja' } as never);
    expect(changed).toBe(true);
    expect([value.pinned, value.quests]).toEqual([[], []]);
  });
  it('repasa resúmenes y la última escena, sin susurros', () => {
    const m = (kind: string, role: string, text: string, createdAt: number, visibility = 'public') => ({ kind, role, text, createdAt, visibility });
    const parts = recap([m('summary', 'system', 'r1', 1), m('msg', 'narrator', 'a', 2), m('msg', 'narrator', 'b', 3), m('msg', 'narrator', 'secreto', 4, 'private')]);
    expect(parts.map((p) => p.text)).toEqual(['r1', 'b']);
    expect(recap([])).toEqual([]);
  });
});

describe('inventario, bestiario, estados y reloj', () => {
  it('apila objetos, los retira a cero y nunca hay monedas negativas', () => {
    let p = addItem(addItem(EMPTY_PACK, 'Cuerda'), 'cuerda', 2);
    expect(p.items).toEqual([{ name: 'Cuerda', qty: 3 }]);
    expect(addItem(p, 'Cuerda', -3).items).toEqual([]);
    expect(addItem(p, 'nada', -1)).toBe(p);
    p = addCoins(p, -5);
    expect(describePack('Ana', p)).toBe('Ana lleva Cuerda ×3 y 0 monedas.');
  });
  it('guarda criaturas y encuentros sin incluir a los jugadores', () => {
    const fight = addFighter(addFighter(EMPTY_COMBAT, { id: 'a', name: 'Elara', initiative: 5 }), { id: 'b', name: 'Lobo', initiative: 9, maxHp: 8 });
    let book = saveCreature(saveCreature(EMPTY_BESTIARY, { name: 'Lobo', hp: 8, bonus: 1 }), { name: 'lobo', hp: 9, bonus: 1 });
    expect(book.creatures).toEqual([{ name: 'lobo', hp: 9, bonus: 1 }]);
    book = saveEncounter(book, 'Camino', fight, ['Elara']);
    expect(book.encounters[0]!.creatures.map((c) => c.name)).toEqual(['Lobo']);
    expect(saveEncounter(book, 'Vacío', EMPTY_COMBAT, [])).toBe(book);
    let n = 0;
    const loaded = joinCombat(EMPTY_COMBAT, book.encounters[0]!.creatures, () => `id${n++}`, () => 0.999);
    expect(loaded.fighters[0]).toMatchObject({ name: 'Lobo', initiative: 20, hp: 8 });
  });
  it('los estados temporales caducan al cambiar de asalto', () => {
    let c = addFighter(addFighter(EMPTY_COMBAT, { id: 'a', name: 'A', initiative: 9 }), { id: 'b', name: 'B', initiative: 1 });
    c = addEffect(addEffect(c, 'a', 'Veneno', 2), 'a', 'Veneno', 1);
    expect(describeCombat(c)).toContain('{Veneno 1}');
    expect(nextTurn(c).fighters[0]!.effects).toHaveLength(1);
    expect(nextTurn(nextTurn(c)).fighters[0]!.effects).toEqual([]);
  });
  it('tabla propia y cuenta atrás', () => {
    expect(tableRows(' a \n\n b ')).toEqual(['a', 'b']);
    expect(pickRow(['a', 'b'], () => 0.9)).toBe('b');
    expect(pickRow([])).toBe('');
    expect(secondsLeft(0, 30, 10_500)).toBe(20);
    expect(secondsLeft(0, 30, 99_000)).toBe(0);
    expect(secondsLeft(0, 0, 5)).toBeNull();
  });
});
