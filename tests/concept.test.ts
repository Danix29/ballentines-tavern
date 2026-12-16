import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Character } from '@/core/schemas/state';
import { buildCharacter, emptyDraft } from '@/core/characterBuilder';
import { QUIRKS } from '@/core/templates';
import { buildSections } from '@/core/memory/memory';
import { CampaignConfig } from '@/core/schemas/state';
import { characterToRow, toCharacter } from '@/features/session/remoteMap';
import { db } from '@/services/storage/db';

const LONG = Array.from({ length: 40 }, (_, i) => `Párrafo ${i + 1}: la historia de Elara es larga, con tildes, ñ y comillas «así».`).join('\n'); // > 2000 caracteres
const base = { id: 'c1', ownerId: 'u', name: 'Elara', traits: { temple: 1, ingenio: 1, labia: 1, sigilo: 0, empatia: 0 } };

describe('concepto de personaje sin límite', () => {
  it('el texto de prueba supera los 500 caracteres', () => expect(LONG.length).toBeGreaterThan(500));

  it('Zod acepta un concepto extenso sin recortarlo', () => {
    expect(Character.parse({ ...base, concept: LONG }).concept).toBe(LONG);
  });

  it('el creador construye el personaje con el concepto íntegro (solo se recortan espacios exteriores)', () => {
    const d = emptyDraft();
    Object.assign(d, { name: 'Elara', concept: `  ${LONG}  `, traits: { temple: 3, ingenio: 2, labia: 1, sigilo: 0, empatia: -1 }, dilemmaChoices: [0, 1, 0], virtue: QUIRKS[0], flaw: QUIRKS[5], secret: 'x'.repeat(2000) });
    const c = buildCharacter(d, 'owner');
    expect(c.concept).toBe(LONG);
    expect(c.secret).toHaveLength(2000);
  });

  it('se guarda y recupera de IndexedDB sin truncar', async () => {
    const c = Character.parse({ ...base, concept: LONG });
    await db.myCharacters.put(c);
    expect((await db.myCharacters.get('c1'))?.concept).toBe(LONG);
  });

  it('el payload de Supabase conserva el concepto y el secreto va aparte', () => {
    const c = Character.parse({ ...base, concept: LONG, secret: 'secreto' });
    const row = characterToRow(c, 'room');
    expect((row.data as { concept: string }).concept).toBe(LONG);
    expect(JSON.stringify(row.data)).not.toContain('secreto');
    expect(toCharacter({ id: 'c1', owner_id: 'u', data: row.data }).concept).toBe(LONG);
  });

  it('el prompt de Gemini incluye el concepto completo', () => {
    const cfg = CampaignConfig.parse({ title: 't', settingId: 's', tone: { crudo: 1, melancolico: 1, epico: 1, distendido: 1, intriga: 1, terror: 1 }, narrationModel: 'a', fastModel: 'b' });
    const s = buildSections({ messages: [], entities: [], recentTurns: 12 }, cfg, [Character.parse({ ...base, concept: LONG })], []);
    expect(s.state).toContain(LONG);
  });

  it('ni el esquema ni el creador imponen límite al concepto, trasfondo o secreto', () => {
    const schema = readFileSync('src/core/schemas/state.ts', 'utf8');
    expect(schema).toMatch(/concept: z\.string\(\)\.default\(''\)/);
    expect(schema).toMatch(/backstory: z\.string\(\)\.default\(''\)/);
    const creator = readFileSync('src/features/creator/CharacterCreator.tsx', 'utf8');
    expect(creator).toMatch(/<AutoTextarea value=\{d\.concept\}/);
    expect(creator).toMatch(/<AutoTextarea value=\{d\.secret\}/);
    expect(creator).not.toMatch(/d\.(concept|secret)[^\n]*maxLength/);
  });
});
