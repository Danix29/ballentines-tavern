import { CampaignConfig, type Character } from '@/core/schemas/state';
import type { StoryCartridge, StoryRun } from '@/core/schemas/story';
import { db } from '@/services/storage/db';
import { keyRing } from '@/store/runtime';
import { useSession } from '@/store/session';
import { useSettings } from '@/store/settings';
import { LocalBackend } from '@/features/session/localBackend';
import { deviceId } from '@/features/session/flows';
import { triggerDirector } from '@/features/session/turnService';
import { historyMessages, nodeOf, toneOf, visibleChoices } from './offlineEngine';

const isOffline = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false;

/** El botón "Ir a Ajustes" solo tiene sentido si hay red y lo que falta es la clave. */
export const settingsActionFor = (open: () => void): { label: string; run: () => void } | undefined => (!isOffline() && !keyRing.hasAny() ? { label: 'Ir a Ajustes', run: open } : undefined);

/** Red y clave propia (BYOK) antes de pasar al Director IA. */
export function requireDirector(): void {
  if (isOffline()) throw new Error('Necesitas conexión a internet para jugar con el Director IA. Puedes seguir sin conexión.');
  if (!keyRing.hasAny()) throw new Error('Añade tu API Key de Gemini en Ajustes para jugar con el Director IA. Puedes seguir sin conexión.');
}

/** Resumen de los primeros nodos (recorrido en anchura) para orientar al Director. */
export function outlineOf(cart: StoryCartridge, max = 5): string {
  const seen = new Set<string>([cart.startNodeId]);
  const queue = [cart.startNodeId];
  const lines: string[] = [];
  for (let i = 0; i < queue.length && lines.length < max; i++) {
    const n = nodeOf(cart, queue[i]!);
    lines.push(`- ${n.title ?? n.id}: ${n.text.slice(0, 180)}`);
    for (const c of n.choices)
      for (const t of [c.next, c.check?.onSuccess, c.check?.onFail])
        if (t && !seen.has(t)) {
          seen.add(t);
          queue.push(t);
        }
  }
  return lines.join('\n');
}

export function configFor(cart: StoryCartridge, state = ''): CampaignConfig {
  const s = useSettings.getState();
  const b = cart.aiBrief;
  const brief = b ? [b.premise, b.tone && `Tono: ${b.tone}`, b.keyNpcs?.length && `PNJ clave: ${b.keyNpcs.join('; ')}`, b.gmSecrets && `Secretos del Director (no los reveles sin que se ganen): ${b.gmSecrets}`].filter(Boolean).join('\n') : cart.summary;
  return CampaignConfig.parse({
    title: cart.title,
    settingId: cart.settingId,
    premise: (b?.premise ?? cart.summary).slice(0, 400),
    tone: toneOf(cart.settingId),
    narrationModel: s.narrationModel,
    fastModel: s.fastModel,
    storyModule: { storyId: cart.id, title: cart.title, credits: { author: cart.credits.author, license: cart.credits.license, sourceName: cart.credits.sourceName }, brief, outline: outlineOf(cart), state },
  });
}

async function createCampaign(cfg: CampaignConfig, character: Character): Promise<{ id: string; me: string; ch: Character }> {
  const id = crypto.randomUUID();
  const me = deviceId();
  const ch: Character = { ...character, id: crypto.randomUUID(), ownerId: me }; // copia: no pisa la ficha de otra campaña
  await db.campaigns.put({ id, config: cfg, mode: 'solo', playerIds: [me], updatedAt: Date.now() });
  await db.characters.put({ ...ch, campaignId: id });
  return { id, me, ch };
}

export async function startStoryWithAI(cart: StoryCartridge, character: Character, nickname: string): Promise<string> {
  requireDirector();
  const { id, me } = await createCampaign(configFor(cart), character);
  await useSession.getState().open(new LocalBackend(id, me));
  void triggerDirector({ id: me, name: nickname });
  return id;
}

/** Clona la partida offline (historial, marcas, inventario y personaje) a una campaña nueva. El `run` original no se toca. */
export async function handoffOfflineRunToAI(run: StoryRun, cart: StoryCartridge): Promise<string> {
  requireDirector();
  const node = nodeOf(cart, run.currentNodeId);
  const state = [
    `El jugador venía jugando esta historia como libro-juego y ahora la continúas tú desde "${node.title ?? node.id}".`,
    `Marcas: ${run.flags.join(', ') || 'ninguna'}. Inventario: ${run.inventory.join(', ') || 'vacío'}.`,
    run.finished ? `La historia llegó a un final (${run.finished}): narra lo que ocurre después.` : '',
  ].filter(Boolean).join(' ');
  const { id, me, ch } = await createCampaign(configFor(cart, state), run.character);
  const messages = historyMessages(run).map((m) => ({ ...m, id: crypto.randomUUID(), campaignId: id, authorId: m.role === 'narrator' ? me : ch.ownerId }));
  // Las decisiones que quedaban abiertas pasan a ser las sugerencias de la última escena del Director.
  const options = run.finished ? ['Quiero saber qué pasa después.'] : visibleChoices(cart, { ...run, pendingCheck: undefined }).map((c) => c.label);
  const last = messages.map((m) => m.role).lastIndexOf('narrator');
  await db.messages.bulkPut(messages.map((m, i) => (i === last ? { ...m, meta: { suggestedActions: options } } : m)));
  await db.entities.bulkPut(run.inventory.map((name) => ({ id: crypto.randomUUID(), campaignId: id, kind: 'objeto' as const, name, summary: `Obtenido en ${cart.title}`, active: true })));
  await useSession.getState().open(new LocalBackend(id, me));
  // Sin turno automático: el jugador elige una sugerencia o escribe lo que quiera.
  return id;
}
