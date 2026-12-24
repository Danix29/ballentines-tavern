import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { clockOf, newFactionClock, passTime, tickClock } from '@/core/factions';
import { CampaignConfig, Character } from '@/core/schemas/state';
import { parseAndValidateCartridge, type StoryRun } from '@/core/schemas/story';
import { inherit, sequelConfig, sequelTitle } from '@/core/sequel';
import { addChoice, addNode, newStory, removeNode, setChoice, slug, storyProblems, updateNode } from '@/core/stories/edit';
import { branchMap, storyAchievements, storyProgress } from '@/core/stories/progress';
import { SETTINGS } from '@/core/templates';
import { generateWorld } from '@/core/worldGen';
import { exportWorld, exportWorldPack, importWorlds } from '@/features/share/json';

const base = newStory('La Niña del Faro', 'archipielago-bruma', '', 'ABCDEF12');
const run = (id: string, nodes: string[], finished?: StoryRun['finished']): StoryRun => ({ id, storyId: base.id, currentNodeId: nodes.at(-1)!, flags: [], inventory: [], history: nodes.map((n, i) => ({ kind: 'node', text: '', nodeId: n, at: i })), characterId: 'c', character: {} as never, finished, updatedAt: 1 });

describe('editor de libros-juego', () => {
  it('nace jugable, con identificador válido', () => {
    expect(base.id).toBe('la-nina-del-faro-abcdef');
    expect(slug('¡¿?!')).toBe('');
    expect(storyProblems(base)).toEqual([]);
  });
  it('añade escenas y opciones sin repetir identificadores y avisa de lo que falta', () => {
    const one = addNode(base, 'Final');
    expect(one.id).toBe('final-2');
    expect(storyProblems(one.cart)[0]).toMatch(/ningún camino hasta «Final»/);
    const linked = addChoice(addChoice(one.cart, 'inicio', one.id), 'inicio', one.id);
    expect(storyProblems(linked)).toEqual([]);
    expect(new Set(linked.nodes.inicio!.choices.map((c) => c.id)).size).toBe(3);
    expect(storyProblems(updateNode(base, 'final', { ending: undefined }))[0]).toMatch(/no tiene opciones ni final/);
  });
  it('borrar una escena quita los caminos hacia ella, también los de una tirada; la inicial no se borra', () => {
    const c = setChoice(base, 'inicio', 0, { next: undefined, check: { stat: 'temple', dc: 12, label: 'x', onSuccess: 'final', onFail: 'inicio' } });
    expect(() => parseAndValidateCartridge(JSON.stringify(c))).not.toThrow();
    expect(removeNode(c, 'final').nodes.inicio!.choices).toEqual([]);
    expect(removeNode(c, 'inicio')).toBe(c);
    expect(setChoice(c, 'inicio', 0, null).nodes.inicio!.choices).toEqual([]);
  });
});

describe('progreso de historias', () => {
  it('cuenta finales y escenas de todas las partidas e ignora las de otra historia', () => {
    const runs = [run('1', ['inicio']), run('2', ['inicio', 'final'], 'neutral'), { ...run('3', ['inicio', 'final']), storyId: 'otra' }];
    const p = storyProgress(base, runs);
    expect([p.found.size, p.visited.size, p.finished]).toEqual([1, 2, 1]);
    const done = Object.fromEntries(storyAchievements(base, runs).map((a) => [a.id, a.done]));
    expect(done).toEqual({ fin: true, finales: true, explorador: true, veterano: false });
    expect(Object.values(storyAchievements(base, [])).some((a) => a.done)).toBe(false);
  });
  it('el mapa va por niveles, no revela lo no visto y termina aunque haya bucles', () => {
    const rows = branchMap(setChoice(base, 'inicio', 0, { next: undefined, check: { stat: 'temple', dc: 9, label: 'x', onSuccess: 'final', onFail: 'inicio' } }), new Set(['inicio']));
    expect(rows.map((r) => r.map((n) => n.label))).toEqual([['Inicio'], ['Sin descubrir']]);
  });
  it('funciona con todas las historias incluidas', () => {
    for (const f of readdirSync('public/stories').filter((x) => x.endsWith('.json') && x !== 'catalog.json')) {
      const cart = parseAndValidateCartridge(readFileSync(`public/stories/${f}`, 'utf8'));
      expect(branchMap(cart, new Set()).flat().length, f).toBe(Object.keys(cart.nodes).length);
      expect(storyProblems(cart), f).toEqual([]);
    }
  });
});

describe('mundos y campañas', () => {
  it('genera mundos completos y distintos', () => {
    const s = SETTINGS[0]!;
    const w = generateWorld({ settingId: s.id, tone: s.tone });
    expect(new Set(w.factions).size).toBe(3);
    expect(`${w.name}${w.premise}${w.conflict}`).not.toMatch(/undefined/);
    expect(generateWorld({ settingId: s.id, tone: s.tone }, () => 0).factions.length).toBeGreaterThan(0);
    expect(importWorlds(exportWorldPack([w, { ...w, name: 'B' }])).map((x) => x.name)).toEqual([w.name, 'B']);
    expect(importWorlds(exportWorld(w))).toHaveLength(1);
    expect(() => importWorlds('{"kind":"worlds"}')).toThrow(/pack de mundos/);
  });
  it('los relojes de facción avanzan sin pasarse', () => {
    const c = newFactionClock('La Orden', '1');
    expect(clockOf('La Orden', [c])).toBe(c);
    expect(tickClock({ ...c, filled: 6 }, 1).filled).toBe(6);
    expect(tickClock(c, -1).filled).toBe(0);
    expect(passTime([c, { ...c, name: 'Otro' }, { ...c, filled: 6 }], () => 0)).toEqual([{ ...c, filled: 1 }]);
    expect(passTime([c], () => 0.9)).toEqual([]);
  });
  it('la segunda parte hereda la memoria y limpia lo temporal', () => {
    expect([sequelTitle('Bruma'), sequelTitle('Bruma II'), sequelTitle('Bruma IX')]).toEqual(['Bruma II', 'Bruma III', 'Bruma X']);
    const cfg = CampaignConfig.parse({ title: 'Bruma', settingId: 'x', tone: SETTINGS[0]!.tone, narrationModel: '-', fastModel: '-', chapter: 4, premise: 'P', quests: [{ id: '1', title: 'a', status: 'abierta' }, { id: '2', title: 'b', status: 'cumplida' }], events: [{ day: 3, title: 'z' }] });
    const next = sequelConfig(cfg, [{ kind: 'summary', text: 'Ganaron.', createdAt: 1 } as never]);
    expect(next).toMatchObject({ title: 'Bruma II', chapter: 1, events: [], quests: [{ id: '1' }] });
    expect(next.premise).toMatch(/Ganaron[\s\S]*P$/);
    const ch = Character.parse({ id: 'a', ownerId: 'o', name: 'E', traits: { temple: 0, ingenio: 0, labia: 0, sigilo: 0, empatia: 0 }, stress: 5, scars: ['x'], createdAt: 1 });
    expect(inherit(ch, 'b')).toMatchObject({ id: 'b', stress: 0, scars: ['x'] });
  });
});
