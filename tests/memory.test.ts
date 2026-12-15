import { describe, expect, it } from 'vitest';
import { SUMMARY_BATCH, buildLore, buildSections, contextMessages, estimateTokens, pendingForSummary, splitMemory } from '@/core/memory/memory';
import { applyTurn } from '@/core/applyTurn';
import { CampaignConfig, Character, type Message, type WorldEntity } from '@/core/schemas/state';
import { GeminiTurn } from '@/core/schemas/gemini';

const msg = (i: number, p: Partial<Message> = {}): Message => ({
  id: `m${i}`, campaignId: 'c', channel: 'ic', role: 'player', kind: 'msg', authorId: 'u1', authorName: 'Ana', text: `texto ${i}`,
  visibility: 'public', recipientId: null, chapter: 1, meta: null, createdAt: i, ...p,
});
const cfg = CampaignConfig.parse({ title: 't', settingId: 's', tone: { crudo: 5, melancolico: 1, epico: 1, distendido: 1, intriga: 1, terror: 1 }, narrationModel: 'a', fastModel: 'b' });

describe('memoria jerárquica', () => {
  it('los susurros privados solo entran al contexto de su autor/destinatario', () => {
    const whisper = msg(1, { visibility: 'private', channel: 'ooc', text: 'secreto' });
    const reply = msg(2, { visibility: 'private', role: 'narrator', recipientId: 'u1', authorId: 'u9' });
    expect(contextMessages([whisper, reply])).toHaveLength(0);
    expect(contextMessages([whisper, reply], 'u2')).toHaveLength(0);
    expect(contextMessages([whisper, reply], 'u1')).toHaveLength(2);
  });
  it('mantiene solo los N turnos recientes y separa resúmenes', () => {
    const msgs = [...Array.from({ length: 30 }, (_, i) => msg(i + 1)), msg(100, { kind: 'summary', text: 'resumen' })];
    const { recent, summaries } = splitMemory({ messages: msgs, entities: [], recentTurns: 12 });
    expect(recent).toHaveLength(12);
    expect(recent.at(-1)?.id).toBe('m30');
    expect(summaries).toHaveLength(1);
  });
  it('propone resumir solo cuando hay lote suficiente fuera de la ventana', () => {
    const few = Array.from({ length: 14 }, (_, i) => msg(i + 1));
    expect(pendingForSummary(few, 12, 1)).toEqual([]);
    const many = Array.from({ length: 12 + SUMMARY_BATCH }, (_, i) => msg(i + 1));
    expect(pendingForSummary(many, 12, 1)).toHaveLength(SUMMARY_BATCH);
    const withSummary = [...many, msg(9999, { kind: 'summary' })];
    expect(pendingForSummary(withSummary, 12, 1)).toEqual([]);
  });
  it('el Lorebook prioriza entidades mencionadas y respeta el límite', () => {
    const ents: WorldEntity[] = [
      { id: '1', kind: 'npc', name: 'Brannoc', summary: 'herrero', active: true },
      { id: '2', kind: 'lugar', name: 'Faro', summary: 'ruinas', active: true },
      { id: '3', kind: 'npc', name: 'Muerto', summary: 'x', active: false },
    ];
    const lore = buildLore(ents, 'hablamos del Faro');
    expect(lore.split('\n')[0]).toContain('Faro');
    expect(lore).not.toContain('Muerto');
    expect(buildLore(ents, '', 20).length).toBeLessThanOrEqual(60);
  });
  it('estima tokens y ensambla secciones', () => {
    expect(estimateTokens('a'.repeat(36))).toBe(10);
    const ch = Character.parse({ id: 'c1', ownerId: 'u1', name: 'Elara', traits: { temple: 1, ingenio: 1, labia: 1, sigilo: 0, empatia: 0 } });
    const s = buildSections({ messages: [msg(1)], entities: [], recentTurns: 12 }, cfg, [ch], []);
    expect(s.state).toContain('Elara');
    expect(s.tokensEstimate).toBeGreaterThan(0);
  });
});

describe('applyTurn', () => {
  const ch = Character.parse({ id: 'c1', ownerId: 'u1', name: 'Elara', traits: { temple: 1, ingenio: 1, labia: 1, sigilo: 0, empatia: 0 }, stress: 9, bonds: [{ npcId: 'n', name: 'Brannoc', trust: 9 }] });
  const state = { characters: [ch], clocks: [], entities: [] };
  let n = 0;
  const id = () => `id${++n}`;
  it('crea y avanza relojes con límites', () => {
    const t = GeminiTurn.parse({ narration: 'x', clockChanges: [{ name: 'Alarma', delta: 9, create: { kind: 'peligro', segments: 6 } }] });
    expect(applyTurn(state, t, 'Elara', id).clocks[0]).toMatchObject({ name: 'Alarma', filled: 6, segments: 6 });
  });
  it('limita vínculos, estrés y brújula, y no muta la entrada', () => {
    const t = GeminiTurn.parse({ narration: 'x', bondChanges: [{ character: 'elara', npc: 'brannoc', trust: 5, fear: 2 }], stressChanges: [{ character: 'Elara', delta: 5 }], compassShift: { character: 'Elara', x: 30, y: -30 } });
    const out = applyTurn(state, t, undefined, id);
    expect(out.characters[0]?.bonds[0]).toMatchObject({ trust: 10, fear: 2 });
    expect(out.characters[0]?.stress).toBe(10);
    expect(out.characters[0]?.compass).toEqual({ x: 30, y: -30 });
    expect(state.characters[0]?.stress).toBe(9);
  });
  it('deduplica entidades nuevas y crea vínculos nuevos', () => {
    const t = GeminiTurn.parse({ narration: 'x', newEntities: [{ kind: 'npc', name: 'Sira', summary: 'espía' }], bondChanges: [{ character: 'Elara', npc: 'Sira', affection: 2 }] });
    const a = applyTurn(state, t, undefined, id);
    const b = applyTurn(a, t, undefined, id);
    expect(b.entities).toHaveLength(1);
    expect(b.characters[0]?.bonds.find((x) => x.name === 'Sira')?.affection).toBe(7);
  });
});
