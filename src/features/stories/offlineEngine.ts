import type { StoryCartridge, StoryChoice, StoryEntry, StoryNode, StoryRun } from '@/core/schemas/story';
import { CampaignConfig, TRAIT_LABEL, type Character, type Clock, type Message, type RollRecord, type WorldEntity } from '@/core/schemas/state';
import { SETTINGS } from '@/core/templates';
import { db } from '@/services/storage/db';
import type { ChangeEvent, NewMessage, SessionBackend, SessionSnapshot } from '@/features/session/backend';

/** Motor de libro-juego: funciones puras, sin red ni IA. */
const MAX_HISTORY = 500;
export const toneOf = (settingId: string) => (SETTINGS.find((t) => t.id === settingId) ?? SETTINGS[0]!).tone;

export interface CheckResult { die: number; total: number }

export const nodeOf = (cart: StoryCartridge, id: string): StoryNode => {
  if (!Object.hasOwn(cart.nodes, id)) throw new Error(`La historia no tiene el nodo "${id}".`);
  return cart.nodes[id]!;
};

export const visibleChoices = (cart: StoryCartridge, run: StoryRun): StoryChoice[] =>
  run.finished ? [] : nodeOf(cart, run.currentNodeId).choices.filter((c) => (!c.requireFlag || run.flags.includes(c.requireFlag)) && (!c.forbidFlag || !run.flags.includes(c.forbidFlag)));

const union = (a: string[], b: string[] = []): string[] => [...new Set([...a, ...b])];
const log = (run: StoryRun, e: Omit<StoryEntry, 'at'>): StoryRun => ({ ...run, history: [...run.history, { ...e, at: (run.history.at(-1)?.at ?? 0) >= Date.now() ? run.history.at(-1)!.at + 1 : Date.now() }].slice(-MAX_HISTORY) });

function enter(cart: StoryCartridge, run: StoryRun, id: string): StoryRun {
  const node = nodeOf(cart, id);
  return log({ ...run, currentNodeId: id, flags: union(run.flags, node.setFlags), pendingCheck: undefined, finished: node.ending, updatedAt: Date.now() }, { kind: 'node', nodeId: id, text: node.text });
}

export function createRun(cart: StoryCartridge, character: Character, id: string = crypto.randomUUID()): StoryRun {
  return enter(cart, { id, storyId: cart.id, currentNodeId: cart.startNodeId, flags: [], inventory: [], history: [], characterId: character.id, character, updatedAt: Date.now() }, cart.startNodeId);
}

function applyChoice(run: StoryRun, c: StoryChoice): StoryRun {
  const gained = (c.addItems ?? []).filter((i) => !run.inventory.includes(i));
  const next = { ...run, flags: union(run.flags, c.setFlags), inventory: union(run.inventory, c.addItems) };
  return gained.length ? log(next, { kind: 'gain', text: `Obtienes: ${gained.join(', ')}` }) : next;
}

const choiceOf = (cart: StoryCartridge, run: StoryRun, id: string): StoryChoice => {
  const c = visibleChoices(cart, run).find((x) => x.id === id);
  if (!c) throw new Error('Esa opción ya no está disponible.');
  return c;
};

/** Elige una opción: sin tirada avanza; con tirada queda pendiente hasta `resolveCheck`. */
export function choose(cart: StoryCartridge, run: StoryRun, choiceId: string): StoryRun {
  if (run.pendingCheck) throw new Error('Primero resuelve la tirada pendiente.');
  const c = choiceOf(cart, run, choiceId);
  const said = log(run, { kind: 'choice', text: c.label });
  if (c.check) return { ...said, pendingCheck: { choiceId }, updatedAt: Date.now() };
  return enter(cart, applyChoice(said, c), c.next!);
}

/** 1 natural: pifia (si hay destino); 20 natural: crítico (si hay destino); total >= CD: éxito; si no, fallo. */
export function outcomeTarget(check: NonNullable<StoryChoice['check']>, r: CheckResult): { target: string; success: boolean } {
  if (r.die === 1 && check.onCritFail) return { target: check.onCritFail, success: false };
  if (r.die === 20 && check.onCritSuccess) return { target: check.onCritSuccess, success: true };
  return r.total >= check.dc ? { target: check.onSuccess, success: true } : { target: check.onFail, success: false };
}

export function resolveCheck(cart: StoryCartridge, run: StoryRun, r: CheckResult): StoryRun {
  const id = run.pendingCheck?.choiceId;
  if (!id) throw new Error('No hay ninguna tirada pendiente.');
  const c = choiceOf(cart, run, id);
  const check = c.check!;
  const { target, success } = outcomeTarget(check, r);
  const mod = r.total - r.die;
  const rolled = log(run, { kind: 'roll', text: `${run.character.name} — ${TRAIT_LABEL[check.stat]}: [${r.die}] ${mod >= 0 ? '+' : ''}${mod} = ${r.total} · ${success ? 'Superada' : 'No superada'} (${check.label}, CD ${check.dc})` });
  return enter(cart, applyChoice(rolled, c), target);
}

export function historyMessages(run: StoryRun): Message[] {
  return run.history.map((h, i) => ({
    id: `${run.id}:${i}`,
    campaignId: run.id,
    channel: 'ic' as const,
    role: h.kind === 'node' ? ('narrator' as const) : h.kind === 'choice' ? ('player' as const) : ('system' as const),
    kind: h.kind === 'roll' ? ('roll' as const) : h.kind === 'gain' ? ('system' as const) : ('msg' as const),
    authorId: h.kind === 'node' ? 'historia' : run.characterId,
    authorName: h.kind === 'node' ? 'Narrador' : run.character.name,
    text: h.text,
    visibility: 'public' as const,
    recipientId: null,
    chapter: 1,
    meta: null,
    createdAt: h.at,
  }));
}

/** Backend offline: el estado vive en `db.storyRuns`; nunca llama a Gemini ni a Supabase. */
export class OfflineStoryBackend implements SessionBackend {
  readonly kind = 'local' as const;
  private listeners = new Set<(e: ChangeEvent) => void>();
  private constructor(
    readonly cartridge: StoryCartridge,
    public run: StoryRun,
  ) {}

  get myId(): string {
    return this.run.character.ownerId;
  }

  static async open(runId: string): Promise<OfflineStoryBackend> {
    const run = await db.storyRuns.get(runId);
    if (!run) throw new Error('No se encontró la partida de esta historia.');
    const story = await db.stories.get(run.storyId);
    if (!story) throw new Error('La historia ya no está disponible sin conexión.');
    return new OfflineStoryBackend(story.cartridge, run);
  }

  static async start(cartridge: StoryCartridge, character: Character): Promise<string> {
    const run = createRun(cartridge, character);
    await db.storyRuns.put(run);
    return run.id;
  }

  private async commit(run: StoryRun): Promise<StoryRun> {
    this.run = run;
    await db.storyRuns.put(run);
    const snap = await this.load();
    this.listeners.forEach((l) => l({ table: 'resync', row: snap }));
    return run;
  }

  choose(choiceId: string): Promise<StoryRun> {
    return this.commit(choose(this.cartridge, this.run, choiceId));
  }
  resolveCheck(r: CheckResult): Promise<StoryRun> {
    return this.commit(resolveCheck(this.cartridge, this.run, r));
  }
  /** Cancelar la tirada vuelve a mostrar las decisiones. */
  cancelCheck(): Promise<StoryRun> {
    if (!this.run.pendingCheck) return Promise.resolve(this.run);
    return this.commit({ ...this.run, pendingCheck: undefined, history: this.run.history.slice(0, -1) });
  }

  async load(): Promise<SessionSnapshot> {
    const c = this.cartridge;
    return {
      campaignId: this.run.id,
      config: CampaignConfig.parse({ title: c.title, settingId: c.settingId, tone: toneOf(c.settingId), narrationModel: '-', fastModel: '-' }),
      mode: 'solo',
      characters: [this.run.character],
      messages: historyMessages(this.run),
      clocks: [],
      entities: [],
      rolls: [],
      players: [],
      room: null,
      actions: [],
      online: [],
    };
  }
  subscribe(cb: (e: ChangeEvent) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }
  async postMessage(_m: NewMessage): Promise<Message> {
    throw new Error('El modo sin conexión no admite texto libre.');
  }
  async saveCharacter(c: Character) {
    await this.commit({ ...this.run, character: c, updatedAt: Date.now() });
  }
  async saveClock(_c: Clock) {}
  async saveEntity(_e: WorldEntity) {}
  async recordRoll(_r: RollRecord) {}
  async saveConfig(_c: CampaignConfig) {}
  async requestTurn() {}
  lock = { claim: async () => ({ granted: false, seq: 0 }), release: async () => {} };
  async submitAction() {}
  async advanceRound() {
    return { advanced: false };
  }
  async announceKey() {}
  async setTyping() {}
  close() {
    this.listeners.clear();
  }
}
