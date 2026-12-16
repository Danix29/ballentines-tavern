import { z } from 'zod';
import { Advantage, Difficulty, EntityKind, TraitKey } from './state';

/** Contrato JSON que Gemini debe devolver cada turno. Ver docs/STATE_CONTRACT.md. */
const Delta = z.number().int().min(-10).max(10);

export const RollRequest = z.object({
  trait: TraitKey,
  difficulty: Difficulty.default('normal'),
  advantage: Advantage.default('none'),
  reason: z.string().min(1).max(200),
  /** Nombre del personaje que debe tirar (si se omite, el jugador activo). */
  character: z.string().optional(),
});

export const GeminiTurn = z.object({
  narration: z.string().min(1),
  rollRequest: RollRequest.nullish(),
  clockChanges: z
    .array(
      z.object({
        name: z.string(),
        delta: Delta.default(1),
        create: z
          .object({ kind: z.enum(['peligro', 'progreso']).default('peligro'), segments: z.number().int().min(3).max(12).default(6) })
          .nullish(),
      }),
    )
    .default([]),
  bondChanges: z
    .array(
      z.object({
        character: z.string(),
        npc: z.string(),
        trust: Delta.nullish(),
        affection: Delta.nullish(),
        fear: Delta.nullish(),
      }),
    )
    .default([]),
  compassShift: z.object({ character: z.string().optional(), x: z.number().min(-30).max(30).default(0), y: z.number().min(-30).max(30).default(0) }).nullish(),
  stressChanges: z.array(z.object({ character: z.string(), delta: Delta })).default([]),
  newEntities: z.array(z.object({ kind: EntityKind, name: z.string(), summary: z.string() })).default([]),
  scars: z.array(z.object({ character: z.string(), text: z.string() })).default([]),
  milestones: z.array(z.object({ character: z.string(), text: z.string() })).default([]),
  titles: z.array(z.object({ character: z.string(), title: z.string() })).default([]),
  reputation: z.array(z.object({ faction: z.string(), delta: Delta, rumor: z.string().nullish().transform((v) => v ?? undefined) })).default([]),
  resolvedThreads: z.array(z.string()).default([]),
  worldTime: z.object({ hours: z.number().min(0).max(240), weather: z.string().nullish().transform((v) => v ?? undefined) }).nullish(),
  suggestedActions: z.array(z.string()).max(4).default([]),
  endChapter: z.boolean().default(false),
});
export type GeminiTurn = z.infer<typeof GeminiTurn>;

export const SummaryResult = z.object({
  summary: z.string().min(1),
  newEntities: z.array(z.object({ kind: EntityKind, name: z.string(), summary: z.string() })).default([]),
});
export type SummaryResult = z.infer<typeof SummaryResult>;

/** Extrae el primer objeto JSON de un texto (tolera ```json ... ``` y texto alrededor). */
export function extractJson(raw: string): unknown {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = (fenced?.[1] ?? raw).trim();
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('No se encontró un objeto JSON');
  return JSON.parse(body.slice(start, end + 1));
}

/** Acertijo extra generado bajo demanda (modelo rápido). */
export const ExtraRiddleResult = z.object({ riddle: z.string().min(10), answer: z.string().min(1), hint: z.string().default('') });
export type ExtraRiddleResult = z.infer<typeof ExtraRiddleResult>;

/** Boceto de personaje extraído de una descripción hablada o escrita. */
export const CharacterSketch = z.object({
  name: z.string().default(''),
  concept: z.string().default(''),
  ally: z.string().default(''),
  rival: z.string().default(''),
  debt: z.string().default(''),
  secret: z.string().default(''),
});
export type CharacterSketch = z.infer<typeof CharacterSketch>;
