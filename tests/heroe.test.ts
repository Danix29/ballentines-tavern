import { describe, expect, it } from 'vitest';
import { bondGraph } from '@/core/bondGraph';
import { itemBonus, setBonus } from '@/core/inventory';
import { normalizeConfig } from '@/core/models';
import { sheetLines, textPdf, wrap } from '@/core/pdf';
import { MAX_LEVEL, TALENTS, canLearn, diffCharacter, hasTalent, levelOf, levelUp } from '@/core/progress';
import { reuseCharacter, uniqueByName } from '@/core/reuse';
import { dateOptions, paceRule } from '@/core/scenePace';
import { Character } from '@/core/schemas/state';
import { MAX_CHAT_IMAGE, countReactions, isInlineImage, isPlumbing, latestShared, yetToAct } from '@/core/shared';
import { EMPTY_MAP, addToken, fogAll, moveToken, toggleFog } from '@/core/tactics';
import { mergeSaved } from '@/services/storage/prefs';

const hero = Character.parse({ id: 'c', ownerId: 'o', name: 'Elara', traits: { temple: 3, ingenio: 4, labia: 1, sigilo: 0, empatia: -1 }, bonds: [{ npcId: 'n', name: 'Bruno', trust: 6, affection: 4, fear: 1 }], createdAt: 5 });

describe('lectura de datos guardados', () => {
  it('completa objetos pero no estropea listas ni números', () => {
    expect(mergeSaved({ a: 1, b: 2 }, { b: 3 })).toEqual({ a: 1, b: 3 });
    expect(mergeSaved<number[]>([], [1, 2])).toEqual([1, 2]);
    expect(mergeSaved(0, 30)).toBe(30);
    expect(mergeSaved<number[]>([], { 0: 1 })).toEqual([]);
    expect(mergeSaved(5, null)).toBe(5);
    expect(mergeSaved({ a: 1 }, 'x')).toEqual({ a: 1 });
  });
});

describe('estado compartido y reacciones', () => {
  const row = (createdAt: number, authorId: string, meta: object) => ({ createdAt, authorId, authorName: authorId, meta: meta as never });
  it('vale lo último que se compartió de cada cosa', () => {
    const list = [row(2, 'b', { shared: { key: 'mapa', data: 2 } }), row(1, 'a', { shared: { key: 'mapa', data: 1 } }), row(3, 'c', { shared: { key: 'notas', data: 9 } })];
    expect(latestShared(list, 'mapa')).toMatchObject({ data: 2, by: 'b' });
    expect(latestShared(list, 'nada')).toBeNull();
    expect(isPlumbing(list[0]!)).toBe(true);
    expect(isPlumbing({ meta: null })).toBe(false);
  });
  it('una persona cuenta una vez por reacción', () => {
    const r = countReactions([row(1, 'a', { react: { to: 'm', label: 'Bravo' } }), row(2, 'a', { react: { to: 'm', label: 'Bravo' } }), row(3, 'b', { react: { to: 'm', label: 'Bravo' } })]);
    expect(r.get('m')).toEqual({ Bravo: 2 });
  });
  it('dice quién falta por actuar desde la última narración', () => {
    const msg = (createdAt: number, role: string, authorId: string, visibility = 'public') => ({ createdAt, role, authorId, channel: 'ic', visibility, kind: 'msg' });
    const players = [{ id: 'a', role: 'player' }, { id: 'b', role: 'player' }, { id: 'v', role: 'spectator' }];
    expect(yetToAct(players, [msg(1, 'player', 'b'), msg(2, 'narrator', 'x'), msg(3, 'player', 'a'), msg(4, 'narrator', 'x', 'a')]).map((p) => p.id)).toEqual(['b']);
  });
  it('solo acepta imágenes incrustadas y pequeñas', () => {
    expect(isInlineImage('data:image/webp;base64,AAAA')).toBe(true);
    for (const bad of ['https://x.com/a.png', 'data:text/html;base64,AAAA', 'data:image/svg+xml;base64,AAAA', `data:image/png;base64,${'A'.repeat(MAX_CHAT_IMAGE)}`]) expect(isInlineImage(bad)).toBe(false);
  });
});

describe('mapa táctico', () => {
  it('coloca, mueve sin pisar ni salirse, y cubre con niebla', () => {
    let m = addToken(addToken(EMPTY_MAP, 'a', 'Ana', false), 'l', 'Lobo', true);
    expect(m.tokens.map((t) => t.y)).toEqual([7, 0]);
    expect(addToken(m, 'a', 'Ana', false)).toBe(m);
    expect(moveToken(m, 'a', 0, 0)).toBe(m);
    expect(moveToken(m, 'a', 8, 0)).toBe(m);
    m = moveToken(m, 'a', 3, 3);
    expect(m.tokens[0]).toMatchObject({ x: 3, y: 3 });
    expect(toggleFog(toggleFog(m, 1, 1), 1, 1).fog).toEqual([]);
    expect(fogAll(m, true).fog).toHaveLength(64);
  });
});

describe('progreso del personaje', () => {
  const t = (id: string) => TALENTS.find((x) => x.id === id)!;
  it('sube rasgos con tope y abre talentos en orden', () => {
    expect(levelUp(hero, { trait: 'ingenio' })).toBe(hero);
    const two = levelUp(hero, { trait: 'temple' });
    expect([levelOf(two), two.traits.temple]).toEqual([2, 4]);
    expect(canLearn(two, t('a2'))).toBe(false);
    expect(levelUp(two, { talent: 'a2' })).toBe(two);
    const three = levelUp(two, { talent: 'a1' });
    expect(hasTalent(three, t('a1')) && canLearn(three, t('a2'))).toBe(true);
    expect(levelOf(three)).toBe(3);
    const top = { ...hero, milestones: Array.from({ length: MAX_LEVEL - 1 }, (_, i) => `Nivel ${i + 2}: x`) };
    expect(levelUp(top, { trait: 'labia' })).toBe(top);
  });
  it('describe los cambios de la ficha', () => {
    expect(diffCharacter(hero, hero)).toEqual([]);
    expect(diffCharacter(hero, { ...hero, stress: 3, scars: ['miedo al agua'], bonds: [{ ...hero.bonds[0]!, trust: 7 }] })).toEqual(['Estrés: 0 → 3', 'Cicatriz: miedo al agua', 'Vínculo con Bruno: confianza 7, afecto 4, temor 1']);
  });
  it('los objetos dan como mucho +2 y solo cuenta el mejor', () => {
    let p = { items: [{ name: 'Daga', qty: 1 }, { name: 'Anillo', qty: 1 }], coins: 0 };
    p = setBonus(setBonus(p, 'Daga', { trait: 'temple', value: 1 }), 'Anillo', { trait: 'temple', value: 9 });
    expect(itemBonus(p, 'temple')).toEqual({ value: 2, name: 'Anillo' });
    expect(itemBonus(p, 'labia')).toBeNull();
  });
  it('se reutiliza sin arrastrar estrés ni vínculos', () => {
    expect(reuseCharacter({ ...hero, stress: 7 }, 'yo', 'nuevo')).toMatchObject({ id: 'nuevo', ownerId: 'yo', stress: 0, bonds: [], name: 'Elara' });
    expect(uniqueByName([hero, { ...hero, id: 'z', createdAt: 9 }]).map((c) => c.id)).toEqual(['z']);
  });
});

describe('PDF, red de vínculos y agenda', () => {
  it('genera un PDF con desplazamientos correctos, paréntesis escapados y varias páginas', () => {
    const pdf = textPdf('Ficha (1) «ñ» →', Array.from({ length: 100 }, (_, i) => `línea ${i}`));
    expect(pdf.startsWith('%PDF-1.4')).toBe(true);
    expect(pdf).toContain('Ficha \\(1\\) "ñ" ->');
    expect(pdf).toContain('/Count 3');
    expect([...pdf].every((c) => c.charCodeAt(0) <= 0xff)).toBe(true);
    const start = Number(/startxref\n(\d+)/.exec(pdf)![1]);
    expect(pdf.slice(start, start + 4)).toBe('xref');
    const offsets = [...pdf.matchAll(/^(\d{10}) 00000 n /gm)].map((m) => Number(m[1]));
    offsets.forEach((o, i) => expect(pdf.slice(o).startsWith(`${i + 1} 0 obj`)).toBe(true));
    expect(wrap('uno dos tres', 7)).toEqual(['uno dos', 'tres']);
    expect(sheetLines(hero).join('\n')).toContain('Temple +3');
  });
  it('une personajes y vínculos sin duplicar nodos', () => {
    const g = bondGraph([hero, { ...hero, id: 'd', name: 'Bruno', bonds: [] }]);
    expect(g.nodes).toHaveLength(2);
    expect(g.links).toEqual([{ from: 'elara', to: 'bruno', warmth: 9 }]);
  });
  it('propone viernes, sábado y domingo', () => {
    const o = dateOptions(new Date(2026, 11, 24));
    expect(o).toHaveLength(3);
    expect(o[0]).toMatch(/viernes.*25.*20:00/);
    expect(paceRule('accion')).toMatch(/RITMO/);
    expect(paceRule('libre') + paceRule(undefined) + paceRule('raro')).toBe('');
    expect(normalizeConfig({} as never).value).toMatchObject({ scenePace: 'libre', humanGm: false });
  });
});
