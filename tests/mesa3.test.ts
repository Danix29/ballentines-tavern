import { describe, expect, it } from 'vitest';
import { addEvent, eventRules, sessionIcs } from '@/core/calendar';
import { addQuest, memoryRules } from '@/core/campaignNotes';
import { duel, secretRoll } from '@/core/duel';
import { EMPTY_COMBAT, addEffect, addFighter, damage, rest } from '@/core/initiative';
import { normalizeConfig } from '@/core/models';
import { describeNpc, makeNpc } from '@/core/npc';
import { WARES, buy, sell, sellPrice } from '@/core/shop';

const seq = (...v: number[]) => { let i = 0; return () => v[i++ % v.length]!; };

describe('duelos y secretos', () => {
  it('gana el total más alto y puede haber empate', () => {
    expect(duel({ name: 'A', modifier: 2 }, { name: 'B', modifier: -1 }, seq(0.5, 0.5))).toEqual({ winner: 'A', text: 'A 11+2 = 13 contra B 11-1 = 10. Gana A.' });
    expect(duel({ name: 'A', modifier: 0 }, { name: 'B', modifier: 0 }, () => 1).winner).toBeNull();
  });
  it('entiende fórmulas simples y rechaza el resto', () => {
    expect(secretRoll('2d6+1', () => 0.999)).toBe('2d6+1: [6, 6] = 13');
    expect(secretRoll('d20', () => 0)).toBe('1d20: [1] = 1');
    for (const bad of ['', 'abc', '0d6', '99d6', 'd1']) expect(secretRoll(bad)).toBeNull();
  });
});

describe('PNJ, tienda y descansos', () => {
  it('el secreto del PNJ nunca va en la descripción pública', () => {
    const n = makeNpc(() => 0);
    expect(describeNpc(n)).toContain(n.name);
    expect(describeNpc(n)).not.toContain(n.secret);
  });
  it('comprar exige monedas y vender devuelve la mitad', () => {
    const rich = { items: [], coins: 20 };
    const bought = buy(rich, 'Daga');
    expect(bought).toEqual({ items: [{ name: 'Daga', qty: 1 }], coins: 5 });
    expect(buy(bought, 'Daga')).toBe(bought);
    expect(buy(rich, 'Nada')).toBe(rich);
    expect(sell(bought, 'Daga')).toEqual({ items: [], coins: 12 });
    expect(sell(rich, 'Daga')).toBe(rich);
    expect(sellPrice('cosa rara')).toBe(1);
    expect(WARES.every((w) => sellPrice(w.name) <= w.price)).toBe(true);
  });
  it('el descanso corto cura la mitad, el largo todo, y limpia estados', () => {
    let c = addFighter(EMPTY_COMBAT, { id: 'a', name: 'A', initiative: 1, maxHp: 11 });
    c = addEffect(damage(c, 'a', 11), 'a', 'Veneno', 3);
    expect(rest(c, 'corto').fighters[0]).toMatchObject({ hp: 6, effects: [] });
    expect(rest(c, 'largo').fighters[0]!.hp).toBe(11);
  });
});

describe('calendario, agenda y objetivos', () => {
  it('ordena sucesos y se los pasa al Director', () => {
    const list = addEvent(addEvent([], 5, 'B'), 2, 'A');
    expect(eventRules(list)).toMatch(/día 2: A; día 5: B/);
    expect(addEvent(list, 0, 'x')).toHaveLength(2);
    expect(addEvent(list, 3, ' ')).toHaveLength(2);
    expect(eventRules()).toBe('');
  });
  it('genera una invitación válida y escapa el título', () => {
    const ics = sessionIcs('Noche, parte; 2', '2027-01-09T20:00:00Z', 'id')!;
    expect(ics).toContain('DTSTART:20270109T200000Z');
    expect(ics).toContain('DTEND:20270109T230000Z');
    expect(ics).toContain('SUMMARY:Partida: Noche\\, parte\\; 2');
    expect(sessionIcs('x', 'mañana', 'id')).toBeNull();
  });
  it('los objetivos personales llevan dueño y las campañas viejas reciben los campos nuevos', () => {
    expect(memoryRules([], addQuest([], '1', 'Volver a casa', 'Elara'))).toContain('objetivo personal de Elara');
    const { value } = normalizeConfig({ title: 'vieja' } as never);
    expect([value.events, value.nextSession]).toEqual([[], '']);
  });
});
