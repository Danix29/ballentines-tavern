import { describe, expect, it } from 'vitest';
import { EMPTY_COMBAT, addFighter, annotate, damage, describeCombat, isDown, nextTurn, removeFighter, type Combat } from '@/core/initiative';
import { MAX_MACROS, addMacro, parseMacros } from '@/core/macros';
import { contextMessages, splitMemory } from '@/core/memory/memory';
import { TABLES, TABLE_NAMES, rollTable } from '@/core/oracle';
import { NO_SAFETY, parseTopics, safetyRules, xCardMessage } from '@/core/safety';
import { searchMessages } from '@/core/search';
import { rollSummary } from '@/core/tableStats';
import type { Message } from '@/core/schemas/state';

const msg = (o: Partial<{ id: string; text: string; authorName: string; visibility: string; recipientId: string | null; authorId: string }>) => ({ id: 'm', text: '', authorName: 'Ana', visibility: 'public', authorId: 'a', recipientId: null, ...o });

describe('búsqueda en el relato', () => {
  const messages = [msg({ id: '1', text: 'El Capitán miró el mapa' }), msg({ id: '2', text: 'secreto del mapa', visibility: 'private', authorId: 'otro' }), msg({ id: '3', text: 'Otro MAPA aparece' })];
  it('ignora tildes y mayúsculas, lo reciente primero y sin susurros ajenos', () => {
    expect(searchMessages(messages, 'mapa', 'a').map((h) => h.id)).toEqual(['3', '1']);
    expect(searchMessages(messages, 'capitan', 'a')).toHaveLength(1);
    expect(searchMessages(messages, 'mapa', 'otro').map((h) => h.id)).toContain('2');
    expect(searchMessages(messages, '   ', 'a')).toEqual([]);
  });
});

describe('estadísticas de tiradas', () => {
  it('agrupa por personaje y aguanta líneas raras', () => {
    const rows = rollSummary([
      { kind: 'roll', text: 'Elara — Temple: [18, 4] +2 = 20 · CRÍTICO (saltar)' },
      { kind: 'roll', text: 'Elara — Labia: [1] -1 = 0 · PIFIA (mentir)' },
      { kind: 'roll', text: 'texto libre' },
      { kind: 'msg', text: 'Elara — Temple: [1] +0 = 1 · Fallo (x)' },
    ]);
    expect(rows).toEqual([{ name: 'Elara', rolls: 2, average: 10, best: 20, crits: 1, fumbles: 1, successes: 1 }]);
  });
});

describe('combate', () => {
  const build = (): Combat => [['a', 'Ana', 12], ['b', 'Bruno', 18], ['c', 'Cira', 5]].reduce((c, [id, name, ini]) => addFighter(c, { id: id as string, name: name as string, initiative: ini as number, maxHp: 10 }), EMPTY_COMBAT);
  it('ordena por iniciativa y respeta de quién es el turno al añadir', () => {
    const c = build();
    expect(c.fighters.map((f) => f.id)).toEqual(['b', 'a', 'c']);
    const later = addFighter(nextTurn(c), { id: 'd', name: 'Dario', initiative: 30 });
    expect(later.fighters[later.turn]!.id).toBe('a');
    expect(c.turn).toBe(0);
    expect(addFighter(c, { id: 'x', name: '  ', initiative: 1 })).toBe(c);
  });
  it('salta a los caídos y cuenta asaltos', () => {
    let c = damage(build(), 'a', 99);
    expect(isDown(c.fighters[1]!)).toBe(true);
    c = nextTurn(c);
    expect(c.fighters[c.turn]!.id).toBe('c'); // Ana está caída
    const d = nextTurn(c);
    expect(d.round).toBe(2);
    const dead = ['a', 'b', 'c'].reduce((x, id) => damage(x, id, 99), build());
    expect(nextTurn(dead)).toBe(dead);
    expect(nextTurn(EMPTY_COMBAT)).toBe(EMPTY_COMBAT);
  });
  it('quitar mantiene el turno válido y la curación no pasa del máximo', () => {
    const c = nextTurn(nextTurn(build()));
    expect(removeFighter(c, 'c').turn).toBe(0);
    expect(removeFighter(c, 'b').fighters[removeFighter(c, 'b').turn]!.id).toBe('c');
    expect(damage(build(), 'a', -50).fighters[1]!.hp).toBe(10);
    expect(describeCombat(annotate(build(), 'b', 'aturdido'))).toContain('Turno de Bruno. Orden: Bruno 10/10 [aturdido]');
    expect(describeCombat(EMPTY_COMBAT)).toMatch(/No hay combate/);
  });
});

describe('tablas, seguridad y tiradas guardadas', () => {
  it('cada tabla devuelve una de sus filas, también en los extremos', () => {
    for (const t of TABLE_NAMES) for (const r of [0, 0.5, 0.999999, 1]) expect(TABLES[t]).toContain(rollTable(t, () => r));
  });
  it('líneas y velos llegan al prompt y la Tarjeta X llega al Director sin firma', () => {
    expect(parseTopics('a, b\n a,, ')).toEqual(['a', 'b']);
    expect(safetyRules(NO_SAFETY)).toMatch(/Tarjeta X/);
    expect(safetyRules({ lines: ['arañas'], veils: ['romance'] })).toMatch(/LÍNEAS.*arañas[\s\S]*VELOS.*romance/);
    const card = { ...xCardMessage('c', 'u', 1), id: 'x', createdAt: 1 } as Message;
    expect(splitMemory({ messages: [card], entities: [], recentTurns: 6 }).recent).toHaveLength(1);
    expect(contextMessages([card])).toHaveLength(1);
    expect(card.authorName).toBe('Mesa');
  });
  it('las tiradas guardadas se sustituyen por nombre, tienen tope y descartan basura', () => {
    let list = addMacro([], { id: '1', name: 'Espada', tray: ['d8'], modifier: 2 });
    list = addMacro(list, { id: '2', name: 'espada', tray: ['d10'], modifier: 0 });
    expect(list).toHaveLength(1);
    for (let i = 0; i < 30; i++) list = addMacro(list, { id: String(i), name: `t${i}`, tray: ['d6'], modifier: 0 });
    expect(list).toHaveLength(MAX_MACROS);
    expect(addMacro(list, { id: 'z', name: ' ', tray: ['d6'], modifier: 0 })).toBe(list);
    expect(parseMacros('[{"id":"1","name":"x","tray":["d99"]},{"id":"2","name":"y","tray":["d4"]}]')).toEqual([{ id: '2', name: 'y', tray: ['d4'], modifier: 0 }]);
    expect(parseMacros('{mal')).toEqual([]);
  });
});
