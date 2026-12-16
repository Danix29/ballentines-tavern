import type { Degree } from './rules/d20';
import type { TraitKey } from './schemas/state';

export interface NegotiationArgument { id: string; label: string; trait: TraitKey; hint: string }
export const ARGUMENTS: NegotiationArgument[] = [
  { id: 'razon', label: 'Razonar', trait: 'ingenio', hint: 'Hechos, lógica y un trato que le conviene' },
  { id: 'emocion', label: 'Apelar a la emoción', trait: 'empatia', hint: 'Lo que de verdad le importa' },
  { id: 'presion', label: 'Presionar', trait: 'temple', hint: 'Dejar claro lo que pasará si se niega' },
  { id: 'encanto', label: 'Encandilar', trait: 'labia', hint: 'Palabras que suenan a promesa' },
];

export interface NegotiationState {
  npc: string;
  goal: string;
  /** Barra de persuasión 0–100 (empieza en 30). */
  bar: number;
  round: number;
  maxRounds: number;
  used: string[];
  log: string[];
  outcome: null | 'acuerdo' | 'ruptura';
}

export const startNegotiation = (npc: string, goal: string, maxRounds = 4): NegotiationState => ({ npc, goal, bar: 30, round: 0, maxRounds, used: [], log: [], outcome: null });

const DELTA: Record<Degree, number> = { critico: 35, exito: 22, exito_coste: 10, fallo: -12, pifia: -28 };

/** Aplica un argumento ya tirado. Repetir el mismo argumento cansa (-6). Cierra con acuerdo (≥100 o ≥60 al agotar rondas) o ruptura (≤0). */
export function applyArgument(s: NegotiationState, argId: string, degree: Degree): NegotiationState {
  if (s.outcome) return s;
  const arg = ARGUMENTS.find((a) => a.id === argId);
  const fatigue = s.used.includes(argId) ? -6 : 0;
  const bar = Math.max(0, Math.min(100, s.bar + DELTA[degree] + fatigue));
  const round = s.round + 1;
  let outcome: NegotiationState['outcome'] = null;
  if (bar >= 100) outcome = 'acuerdo';
  else if (bar <= 0) outcome = 'ruptura';
  else if (round >= s.maxRounds) outcome = bar >= 60 ? 'acuerdo' : 'ruptura';
  return { ...s, bar, round, used: [...s.used, argId], outcome, log: [...s.log, `${arg?.label ?? argId}: ${degree.replace('_', ' ')} (${DELTA[degree] + fatigue >= 0 ? '+' : ''}${DELTA[degree] + fatigue})`] };
}

/** Texto que se envía al Director al cerrar la escena. */
export const negotiationSummary = (s: NegotiationState): string =>
  `Negociación: con ${s.npc} (objetivo: ${s.goal}). Resultado: ${s.outcome ?? 'sin cerrar'} con persuasión ${s.bar}/100. Argumentos: ${s.log.join('; ')}. Narra la reacción de ${s.npc} y las consecuencias.`;
