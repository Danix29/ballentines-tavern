import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/services/storage/db';
import { LocalBackend } from '@/features/session/localBackend';
import { runDirectorTurn } from '@/features/session/director';
import { collectPendingInput } from '@/features/session/turnService';
import { KeyRing, type KV } from '@/core/gemini/keys';
import type { Generate } from '@/core/gemini/client';
import { CampaignConfig, Character } from '@/core/schemas/state';

const memKV = (): KV => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};

beforeEach(async () => {
  await Promise.all([db.campaigns, db.characters, db.messages, db.clocks, db.entities, db.rolls].map((t) => t.clear()));
});

async function setup() {
  const cfg = CampaignConfig.parse({ title: 'Test', settingId: 's', tone: { crudo: 5, melancolico: 1, epico: 1, distendido: 1, intriga: 1, terror: 1 }, narrationModel: 'a', fastModel: 'b' });
  await db.campaigns.put({ id: 'c1', config: cfg, mode: 'solo', playerIds: ['dev'], updatedAt: 1 });
  const ch = Character.parse({ id: 'ch1', ownerId: 'dev', name: 'Elara', traits: { temple: 1, ingenio: 2, labia: 0, sigilo: 1, empatia: 0 } });
  await db.characters.put({ ...ch, campaignId: 'c1' });
  const backend = new LocalBackend('c1', 'dev');
  return { backend, snap: await backend.load() };
}

describe('turno completo con LocalBackend', () => {
  it('persiste narración, relojes, entidades y petición de tirada', async () => {
    const { backend, snap } = await setup();
    const ring = new KeyRing(memKV());
    ring.add('test-key-A-aaaaaaaaaaaaaaaaaaaaaaaa');
    const generate: Generate = async () => ({
      text: JSON.stringify({
        narration: 'La puerta cruje.',
        rollRequest: { trait: 'sigilo', reason: 'cruzar sin ser vista' },
        clockChanges: [{ name: 'Alarma', delta: 2, create: { kind: 'peligro', segments: 4 } }],
        newEntities: [{ kind: 'npc', name: 'Brannoc', summary: 'tabernero' }],
        suggestedActions: ['Escuchar'],
      }),
      tokensIn: 1,
      tokensOut: 1,
    });
    await backend.postMessage({ campaignId: 'c1', channel: 'ic', role: 'player', kind: 'msg', authorId: 'dev', authorName: 'Elara', text: 'Entro en la taberna', visibility: 'public', recipientId: null, chapter: 1 });
    const input = collectPendingInput(await backend.load());
    expect(input.actions).toEqual([{ name: 'Elara', text: 'Entro en la taberna' }]);
    await runDirectorTurn(backend, snap, { ring, generate }, { ...input, activeCharacterName: 'Elara' }, { id: 'dev', name: 'Dani' });
    const after = await backend.load();
    const narr = after.messages.find((m) => m.role === 'narrator');
    expect(narr?.text).toBe('La puerta cruje.');
    expect(narr?.meta?.rollRequest?.trait).toBe('sigilo');
    expect(after.clocks[0]).toMatchObject({ name: 'Alarma', filled: 2, segments: 4 });
    expect(after.entities[0]?.name).toBe('Brannoc');
  });

  it('un susurro privado no muta el estado compartido y responde en privado', async () => {
    const { backend, snap } = await setup();
    const ring = new KeyRing(memKV());
    ring.add('test-key-B-bbbbbbbbbbbbbbbbbbbbbbbb');
    const generate: Generate = async () => ({ text: JSON.stringify({ narration: 'Solo para ti.', clockChanges: [{ name: 'X', delta: 1, create: { kind: 'peligro', segments: 4 } }] }), tokensIn: 0, tokensOut: 0 });
    await runDirectorTurn(backend, snap, { ring, generate }, { actions: [], whisper: { id: 'dev', name: 'Dani', text: 'psst' } }, { id: 'dev', name: 'Dani' });
    const after = await backend.load();
    expect(after.clocks).toHaveLength(0);
    const m = after.messages.find((x) => x.role === 'narrator');
    expect(m).toMatchObject({ visibility: 'private', recipientId: 'dev' });
  });
});
