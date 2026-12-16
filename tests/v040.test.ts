import 'fake-indexeddb/auto';
import fs from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { parseAndValidateCartridge, type StoryCartridge, type StoryRun } from '@/core/schemas/story';
import { OfflineStoryBackend, choose, createRun, outcomeTarget, resolveCheck, visibleChoices } from '@/features/stories/offlineEngine';
import { handoffOfflineRunToAI, requireDirector } from '@/features/stories/aiAdapter';
import { parseCatalog, saveStory } from '@/features/stories/library';
import { pregen } from '@/features/stories/pregen';
import { buildSystemPrompt } from '@/core/gemini/prompts';
import { db } from '@/services/storage/db';
import { keyRing } from '@/store/runtime';
import { exportBackup, importBackup } from '@/services/storage/backup';
import { CHANGELOG } from '@/core/changelog';

vi.mock('@/features/session/turnService', () => ({ triggerDirector: vi.fn(async () => 'done'), collectPendingInput: vi.fn(), directorDeps: vi.fn(), cancelTurn: vi.fn() }));

const read = (p: string) => fs.readFileSync(p, 'utf8');
const credits = { author: 'A', license: 'CC BY 4.0', sourceName: 'S' };
const raw = (over: Record<string, unknown> = {}) => ({
  schemaVersion: 1, id: 'prueba', title: 'Prueba', summary: 's', settingId: 'cyberpunk', estimatedMinutes: 5, language: 'es', credits, startNodeId: 'a',
  nodes: {
    a: { id: 'a', text: 'Inicio', choices: [
      { id: 'coger', label: 'Coger la llave', next: 'b', setFlags: ['llave'], addItems: ['Llave'] },
      { id: 'saltar', label: 'Saltar', check: { stat: 'temple', dc: 12, label: 'Salto', onSuccess: 'b', onFail: 'mal', onCritSuccess: 'bien', onCritFail: 'peor' } },
    ] },
    b: { id: 'b', text: 'Puerta', choices: [
      { id: 'abrir', label: 'Abrir', next: 'bien', requireFlag: 'llave' },
      { id: 'forzar', label: 'Forzar', next: 'mal', forbidFlag: 'llave' },
    ] },
    bien: { id: 'bien', text: 'Bien', choices: [], ending: 'victory' },
    mal: { id: 'mal', text: 'Mal', choices: [], ending: 'defeat' },
    peor: { id: 'peor', text: 'Peor', choices: [], ending: 'defeat' },
  },
  ...over,
});
const cart = (): StoryCartridge => parseAndValidateCartridge(JSON.stringify(raw()));
const hero = () => pregen('dev', 'Ana');

describe('parseAndValidateCartridge', () => {
  it('acepta un cartucho válido', () => expect(cart().id).toBe('prueba'));
  it('rechaza más de 512 KB antes de interpretar el JSON', () => {
    expect(() => parseAndValidateCartridge('x'.repeat(512 * 1024 + 1))).toThrow(/512 KB/);
    expect(() => parseAndValidateCartridge('no es json')).toThrow(/JSON válido/);
  });
  it('rechaza URLs javascript: y http:', () => {
    for (const sourceUrl of ['javascript:alert(1)', 'http://ejemplo.com']) {
      expect(() => parseAndValidateCartridge(JSON.stringify(raw({ credits: { ...credits, sourceUrl } })))).toThrow(/sourceUrl/);
    }
  });
  it('rechaza destinos inexistentes (incluidas claves del prototipo) y opciones sin destino', () => {
    const bad = (choice: object) => JSON.stringify(raw({ nodes: { a: { id: 'a', text: 't', choices: [choice] } } }));
    expect(() => parseAndValidateCartridge(bad({ id: 'x', label: 'x', next: 'nada' }))).toThrow(/inexistente/);
    expect(() => parseAndValidateCartridge(bad({ id: 'x', label: 'x', next: 'constructor' }))).toThrow(/inexistente/);
    expect(() => parseAndValidateCartridge(bad({ id: 'x', label: 'x' }))).toThrow(/next/);
    expect(() => parseAndValidateCartridge(JSON.stringify(raw({ startNodeId: 'z' })))).toThrow(/inicial/);
  });
});

/** Recorre todos los estados alcanzables: ningún callejón sin salida y todos los nodos visitables. */
function explore(c: StoryCartridge) {
  const nodes = new Set<string>();
  const endings = new Set<string>();
  const seen = new Set<string>();
  const queue: StoryRun[] = [createRun(c, hero())];
  while (queue.length) {
    const run = queue.pop()!;
    const key = `${run.currentNodeId}|${[...run.flags].sort().join()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    nodes.add(run.currentNodeId);
    if (run.finished) {
      endings.add(run.currentNodeId);
      continue;
    }
    const options = visibleChoices(c, run);
    expect(options.length, `callejón sin salida en ${key}`).toBeGreaterThan(0);
    for (const o of options) {
      const next = choose(c, run, o.id);
      if (!o.check) queue.push(next);
      else for (const r of [{ die: 1, total: 1 }, { die: 20, total: 25 }, { die: 10, total: 30 }, { die: 2, total: 2 }]) queue.push(resolveCheck(c, next, r));
    }
  }
  return { nodes, endings };
}

describe('historias incluidas y catálogo', () => {
  const entries = parseCatalog(read('public/stories/catalog.json'));
  it('el catálogo indexa las dos historias', () => expect(entries).toHaveLength(2));
  it.each(fs.readdirSync('public/stories').filter((f) => f !== 'catalog.json'))('%s: válida, 12-16 nodos, >=3 tiradas, finales y CC BY', (file) => {
    const c = parseAndValidateCartridge(read(`public/stories/${file}`));
    const choices = Object.values(c.nodes).flatMap((n) => n.choices);
    expect(Object.keys(c.nodes).length).toBeGreaterThanOrEqual(12);
    expect(Object.keys(c.nodes).length).toBeLessThanOrEqual(16);
    expect(choices.filter((x) => x.check).length).toBeGreaterThanOrEqual(3);
    expect(c.credits.license).toBe('CC BY 4.0');
    expect(c.aiBrief?.gmSecrets).toBeTruthy();
    const { nodes, endings } = explore(c);
    expect(nodes.size).toBe(Object.keys(c.nodes).length);
    expect(endings.size).toBeGreaterThanOrEqual(2);
    expect(entries.find((e) => e.id === c.id)?.cartridgeUrl).toBe(`./stories/${file}`);
  });
});

describe('motor offline', () => {
  it('setFlags/addItems, requireFlag y forbidFlag', () => {
    const c = cart();
    const run = choose(c, createRun(c, hero()), 'coger');
    expect(run.flags).toContain('llave');
    expect(run.inventory).toEqual(['Llave']);
    expect(visibleChoices(c, run).map((x) => x.id)).toEqual(['abrir']);
    expect(choose(c, run, 'abrir').finished).toBe('victory');
    expect(() => choose(c, run, 'forzar')).toThrow(/no está disponible/);
  });
  it('tiradas: éxito, fallo, crítico y pifia', () => {
    const check = cart().nodes.a!.choices[1]!.check!;
    expect(outcomeTarget(check, { die: 10, total: 12 }).target).toBe('b');
    expect(outcomeTarget(check, { die: 10, total: 11 }).target).toBe('mal');
    expect(outcomeTarget(check, { die: 20, total: 5 }).target).toBe('bien');
    expect(outcomeTarget(check, { die: 1, total: 30 }).target).toBe('peor');
  });
  it('persiste en Dexie sin red y se puede continuar', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    await saveStory(cart(), 'imported');
    const id = await OfflineStoryBackend.start(cart(), hero());
    const backend = await OfflineStoryBackend.open(id);
    await backend.choose('saltar');
    expect((await db.storyRuns.get(id))?.pendingCheck?.choiceId).toBe('saltar');
    await backend.resolveCheck({ die: 15, total: 17 });
    const again = await OfflineStoryBackend.open(id);
    expect(again.run.currentNodeId).toBe('b');
    expect((await again.load()).messages.some((m) => m.kind === 'roll' && m.text.includes('Superada'))).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
  it('las copias incluyen historias y partidas, y descartan cartuchos manipulados', async () => {
    const backup = JSON.parse(await exportBackup()) as { data: Record<string, { id: string; cartridge?: object }[]> };
    expect(backup.data.stories?.length).toBeGreaterThan(0);
    backup.data.stories!.push({ id: 'mala', cartridge: raw({ credits: { ...credits, sourceUrl: 'javascript:1' } }) });
    await importBackup(JSON.stringify(backup));
    expect(await db.stories.get('mala')).toBeUndefined();
    await importBackup(JSON.stringify({ app: 'ballentines-tavern', version: 1, exportedAt: 1, data: { campaigns: [] } }));
  });
});

describe('salto al Director IA', () => {
  it('sin clave avisa con un mensaje amable', () => {
    vi.spyOn(keyRing, 'hasAny').mockReturnValue(false);
    expect(() => requireDirector()).toThrow(/API Key/);
  });
  it('clona historial, marcas, inventario y personaje sin tocar el run original', async () => {
    vi.spyOn(keyRing, 'hasAny').mockReturnValue(true);
    const c = cart();
    const run = choose(c, createRun(c, hero()), 'coger');
    await db.storyRuns.put(run);
    const before = JSON.stringify(await db.storyRuns.get(run.id));
    const id = await handoffOfflineRunToAI(run, c, 'Ana');
    const campaign = await db.campaigns.get(id);
    expect(campaign?.config.storyModule?.state).toMatch(/llave/);
    expect(buildSystemPrompt(campaign!.config)).toContain('HISTORIA BASE');
    expect(await db.messages.where('campaignId').equals(id).count()).toBe(run.history.length);
    expect((await db.entities.where('campaignId').equals(id).toArray()).map((e) => e.name)).toEqual(['Llave']);
    expect((await db.characters.where('campaignId').equals(id).first())?.name).toBe('Ana');
    expect(JSON.stringify(await db.storyRuns.get(run.id))).toBe(before);
  });
});

describe('pendientes 0.3.2 y versión', () => {
  it('portada y retrato formatean los errores con friendlyMessage', () => {
    for (const f of ['src/features/media/PortraitButton.tsx', 'src/features/media/CoverGenerator.tsx', 'src/features/creator/CharacterCreator.tsx']) expect(read(f)).toContain('friendlyMessage(e)');
    expect(read('src/ui/art/portraits.tsx')).toContain('object-cover object-top');
  });
  it('0.4.0', () => {
    expect(JSON.parse(read('package.json')).version).toMatch(/^0\.4\./);
    expect(CHANGELOG.some((c) => c.version === '0.4.0')).toBe(true);
  });
});
