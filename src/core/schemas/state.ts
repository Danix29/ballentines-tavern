import { z } from 'zod';
import { NEUTRAL_PROFILE, ToneProfile } from '../tone';

export const TRAITS = ['temple', 'ingenio', 'labia', 'sigilo', 'empatia'] as const;
export const TraitKey = z.enum(TRAITS);
export type TraitKey = z.infer<typeof TraitKey>;
export const TRAIT_LABEL: Record<TraitKey, string> = {
  temple: 'Temple',
  ingenio: 'Ingenio',
  labia: 'Labia',
  sigilo: 'Sigilo',
  empatia: 'Empatía',
};

export const Advantage = z.enum(['none', 'advantage', 'disadvantage']);
export type Advantage = z.infer<typeof Advantage>;
export const Difficulty = z.enum(['facil', 'normal', 'dificil']);
export type Difficulty = z.infer<typeof Difficulty>;

const Meter = z.number().int().min(0).max(10);

export const Bond = z.object({
  npcId: z.string(),
  name: z.string(),
  role: z.enum(['aliado', 'rival', 'deuda', 'otro']).default('otro'),
  trust: Meter.default(3),
  affection: Meter.default(3),
  fear: Meter.default(0),
});
export type Bond = z.infer<typeof Bond>;

export const Quirk = z.object({
  id: z.string(),
  kind: z.enum(['virtud', 'defecto']),
  name: z.string(),
  description: z.string(),
  /** Rasgo al que afecta; si la situación encaja, concede ventaja (virtud) o desventaja (defecto). */
  trait: TraitKey.optional(),
});
export type Quirk = z.infer<typeof Quirk>;

export const Character = z.object({
  id: z.string(),
  ownerId: z.string(),
  name: z.string().min(1),
  concept: z.string().default(''),
  traits: z.record(TraitKey, z.number().int().min(-1).max(4)),
  quirks: z.array(Quirk).default([]),
  backstory: z.string().default(''),
  dilemmas: z.array(z.object({ question: z.string(), answer: z.string() })).default([]),
  bonds: z.array(Bond).default([]),
  /** Brújula moral: x = Compasión(-100)…Pragmatismo(100); y = Orden(-100)…Libertad(100). */
  compass: z.object({ x: z.number().min(-100).max(100), y: z.number().min(-100).max(100) }).default({ x: 0, y: 0 }),
  stress: Meter.default(0),
  determination: z.number().int().min(0).max(5).default(2),
  scars: z.array(z.string()).default([]),
  /** Campos de la ficha ocultos al resto de la mesa (viajan en character_secrets, no en la fila pública). */
  privacy: z.object({ backstory: z.boolean().default(false), dilemmas: z.boolean().default(false), bonds: z.boolean().default(false), compass: z.boolean().default(false) }).default({ backstory: false, dilemmas: false, bonds: false, compass: false }),
  milestones: z.array(z.string()).default([]),
  titles: z.array(z.string()).default([]),
  secret: z.string().default(''),
  portraitKey: z.string().optional(),
  createdAt: z.number().default(() => Date.now()),
});
export type Character = z.infer<typeof Character>;

/** Secretos: viven aparte para que el RLS los oculte al resto de la mesa. */
export const CharacterSecret = z.object({ characterId: z.string(), secret: z.string() });
export type CharacterSecret = z.infer<typeof CharacterSecret>;

export const Clock = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(['peligro', 'progreso']).default('peligro'),
  segments: z.number().int().min(3).max(12).default(6),
  filled: z.number().int().min(0).default(0),
});
export type Clock = z.infer<typeof Clock>;

export const EntityKind = z.enum(['npc', 'lugar', 'objeto', 'faccion', 'hilo']);
export const WorldEntity = z.object({
  id: z.string(),
  kind: EntityKind,
  name: z.string(),
  summary: z.string(),
  active: z.boolean().default(true),
});
export type WorldEntity = z.infer<typeof WorldEntity>;

export const TONES = ['crudo', 'melancolico', 'epico', 'distendido', 'intriga', 'terror'] as const;
export const Tone = z.record(z.enum(TONES), z.number().min(0).max(10));
export type Tone = z.infer<typeof Tone>;

export const PaceMode = z.enum(['directo', 'asincrono', 'passplay', 'solo']);
export type PaceMode = z.infer<typeof PaceMode>;

export const CampaignConfig = z.object({
  title: z.string().min(1),
  settingId: z.string(),
  premise: z.string().default(''),
  conflict: z.string().default(''),
  factions: z.array(z.string()).default([]),
  tone: Tone,
  /** Perfil de tono (0.9.3); las campañas anteriores no lo traen y quedan en neutro. */
  toneProfile: ToneProfile.default(NEUTRAL_PROFILE),
  length: z.enum(['breve', 'media', 'extensa']).default('media'),
  ruleSystem: z.enum(['d20-ligero', 'pbta-2d6', 'narrativo']).default('d20-ligero'),
  narrationModel: z.string(),
  fastModel: z.string(),
  recentTurns: z.number().int().min(4).max(30).default(12),
  /** Sala de espera: false hasta que el anfitrión inicia la partida (las campañas antiguas no lo traen = iniciadas). */
  started: z.boolean().default(true),
  /** Ritmo de la mesa online (el híbrido no cabe en rooms.pace, que solo admite directo/asincrono). */
  rhythm: z.enum(['hibrido', 'directo', 'esperar']).optional(),
  /** Historia (libro-juego) que el Director IA debe conducir; solo campañas locales. */
  storyModule: z
    .object({
      storyId: z.string(),
      title: z.string(),
      credits: z.object({ author: z.string(), license: z.string(), sourceName: z.string() }),
      brief: z.string().default(''),
      outline: z.string().default(''),
      state: z.string().default(''),
    })
    .optional(),
  /** Clave en la caché local de la portada generada (nunca el data URL). */
  coverKey: z.string().optional(),
  /** Estilo del narrador (biblioteca editable). */
  narratorStyle: z.string().default(''),
  /** Hechos que el Director no puede olvidar y misiones de la mesa. */
  pinned: z.array(z.string()).default([]),
  quests: z.array(z.object({ id: z.string(), title: z.string(), status: z.enum(['abierta', 'cumplida', 'fallida']), owner: z.string().optional() })).default([]),
  /** Sucesos programados y fecha de la próxima sesión (ISO local). */
  events: z.array(z.object({ day: z.number(), title: z.string() })).default([]),
  nextSession: z.string().default(''),
  /** Ritmo de la escena y narrador humano (sin IA, solo partidas locales). */
  scenePace: z.string().default('libre'),
  humanGm: z.boolean().default(false),
  /** Partida de muestra: las primeras escenas siguen un guion y no usan la IA. */
  demo: z.boolean().default(false),
  /** Líneas y velos de la mesa. */
  safety: z.object({ lines: z.array(z.string()), veils: z.array(z.string()) }).default({ lines: [], veils: [] }),
  /** Reloj del mundo inicial. */
  worldStart: z.object({ day: z.number().int().default(1), hour: z.number().default(18), weather: z.string().default('despejado') }).default({ day: 1, hour: 18, weather: 'despejado' }),
  /** Dividir al grupo: grupos con sus personajes. */
  split: z.array(z.object({ id: z.string(), name: z.string(), location: z.string().default(''), characterIds: z.array(z.string()) })).default([]),
  chapter: z.number().int().min(1).default(1),
});
export type CampaignConfig = z.infer<typeof CampaignConfig>;

export const Visibility = z.enum(['public', 'private']);

/** Datos extra de un mensaje (viajan en campaign_messages.meta, así que se sincronizan sin cambiar el esquema SQL). */
export const MessageMeta = z.object({
  rollRequest: z.any().optional(),
  suggestedActions: z.array(z.string()).optional(),
  rollId: z.string().optional(),
  /** Efectos de estado de un turno del Director: sirven para derivar reputación, reloj del mundo y línea evolutiva. */
  events: z
    .object({
      reputation: z.array(z.object({ faction: z.string(), delta: z.number(), rumor: z.string().optional() })).optional(),
      worldTime: z.object({ hours: z.number(), weather: z.string().optional() }).optional(),
      scars: z.array(z.object({ character: z.string(), text: z.string() })).optional(),
      milestones: z.array(z.object({ character: z.string(), text: z.string() })).optional(),
      titles: z.array(z.object({ character: z.string(), title: z.string() })).optional(),
    })
    .optional(),
  /** Sub-escena paralela ("Dividir al grupo"). */
  scene: z.string().optional(),
  help: z.object({ to: z.string(), from: z.string() }).optional(),
  flashback: z.boolean().optional(),
  poll: z.object({ id: z.string(), question: z.string(), options: z.array(z.string()) }).optional(),
  vote: z.object({ pollId: z.string(), option: z.number() }).optional(),
  /** Estado de mesa compartido (combate, mapa, notas) y reacciones: datos, no conversación. */
  shared: z.object({ key: z.string(), data: z.any() }).optional(),
  react: z.object({ to: z.string(), label: z.string() }).optional(),
  /** Tramo de la historia (fechas de los mensajes) que cuenta un resumen. */
  covers: z.object({ from: z.number(), to: z.number() }).optional(),
  /** Efecto de sonido lanzado por el anfitrión. */
  sfx: z.string().optional(),
  /** Imagen pequeña incrustada en la charla de mesa. */
  image: z.string().optional(),
});
export type MessageMeta = z.infer<typeof MessageMeta>;
export const MessageKind = z.enum(['msg', 'summary', 'system', 'roll']);
export const Message = z.object({
  id: z.string(),
  campaignId: z.string(),
  channel: z.enum(['ic', 'ooc']),
  role: z.enum(['player', 'narrator', 'system']),
  kind: MessageKind.default('msg'),
  authorId: z.string(),
  authorName: z.string(),
  text: z.string(),
  visibility: Visibility.default('public'),
  recipientId: z.string().nullable().default(null),
  chapter: z.number().int().default(1),
  meta: MessageMeta.nullable().default(null),
  createdAt: z.number(),
});
export type Message = z.infer<typeof Message>;

export const RollRecord = z.object({
  id: z.string(),
  campaignId: z.string(),
  playerId: z.string(),
  playerName: z.string(),
  formula: z.string(),
  trait: TraitKey.optional(),
  reason: z.string().default(''),
  dice: z.array(z.number()),
  kept: z.number(),
  modifier: z.number(),
  total: z.number(),
  degree: z.enum(['pifia', 'fallo', 'exito_coste', 'exito', 'critico']).optional(),
  advantage: Advantage.default('none'),
  createdAt: z.number(),
});
export type RollRecord = z.infer<typeof RollRecord>;
