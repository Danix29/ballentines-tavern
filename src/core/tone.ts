import { z } from 'zod';

/** Perfil de tono: cinco ejes de 1 a 5. El 3 es neutro y no añade instrucciones al Director. */
export const TONE_AXES = ['oscuridad', 'letalidad', 'ritmo', 'estilo', 'humor'] as const;
export type ToneAxis = (typeof TONE_AXES)[number];

const Level = z.number().int().min(1).max(5).default(3);
export const ToneProfile = z.object({ oscuridad: Level, letalidad: Level, ritmo: Level, estilo: Level, humor: Level });
export type ToneProfile = z.infer<typeof ToneProfile>;

export const NEUTRAL_PROFILE: ToneProfile = { oscuridad: 3, letalidad: 3, ritmo: 3, estilo: 3, humor: 3 };

type Five = [string, string, string, string, string];
interface AxisInfo { label: string; levels: Five; summary: Five; prompt: Five }

export const AXIS_INFO: Record<ToneAxis, AxisInfo> = {
  oscuridad: {
    label: 'Oscuridad',
    levels: ['Luminoso', 'Amable', 'Con sombras', 'Sombrío', 'Muy oscuro'],
    summary: ['una historia luminosa', 'una historia amable', 'una historia con luces y sombras', 'una historia sombría', 'una historia muy oscura'],
    prompt: ['Atmósfera luminosa y esperanzadora; el mal existe, pero la bondad suele abrirse paso.', 'Atmósfera amable, con amenazas claras y sin crudeza.', '', 'Atmósfera sombría: dilemas sin salida limpia y victorias con poso amargo.', 'Atmósfera muy oscura y opresiva: corrupción, pérdida y decisiones terribles, sin recrearse en lo gráfico.'],
  },
  letalidad: {
    label: 'Letalidad',
    levels: ['Indulgente', 'Benévola', 'Justa', 'Dura', 'Implacable'],
    summary: ['fallos que nunca cierran la puerta', 'consecuencias llevaderas', 'consecuencias justas', 'consecuencias duras', 'consecuencias implacables'],
    prompt: ['Un fallo nunca mata ni bloquea: abre otro camino con un coste leve.', 'Los fallos tienen coste, casi siempre reparable; la muerte solo si el jugador la busca.', '', 'Los fallos dejan heridas, pérdidas y cicatrices duraderas; la muerte es posible si se avisa del riesgo.', 'Los fallos pueden ser fatales: anuncia el peligro con claridad y cumple las consecuencias sin rescates.'],
  },
  ritmo: {
    label: 'Ritmo',
    levels: ['Pausado', 'Tranquilo', 'Equilibrado', 'Ágil', 'Trepidante'],
    summary: ['ritmo pausado', 'ritmo tranquilo', 'ritmo equilibrado', 'ritmo ágil', 'ritmo trepidante'],
    prompt: ['Ritmo pausado: da peso a conversaciones, exploración y silencios antes de complicar la escena.', 'Ritmo tranquilo, con espacio para investigar y tramar.', '', 'Ritmo ágil: cada turno introduce una novedad o una presión.', 'Ritmo trepidante: acción, urgencia y giros constantes; los relojes avanzan deprisa.'],
  },
  estilo: {
    label: 'Prosa',
    levels: ['Directa', 'Sobria', 'Equilibrada', 'Evocadora', 'Literaria'],
    summary: ['prosa directa', 'prosa sobria', 'prosa equilibrada', 'prosa evocadora', 'prosa muy literaria'],
    prompt: ['Narra en frases cortas y claras: hechos, opciones y poco adorno.', 'Narración sobria, con un detalle sensorial por escena.', '', 'Narración evocadora, con imágenes sensoriales y voz marcada para los personajes.', 'Narración literaria: metáforas, atmósfera y ritmo cuidado, sin perder claridad.'],
  },
  humor: {
    label: 'Humor',
    levels: ['Ninguno', 'Puntual', 'Ocasional', 'Frecuente', 'Protagonista'],
    summary: ['sin humor', 'humor muy puntual', 'algo de humor', 'humor frecuente', 'mucho humor'],
    prompt: ['Sin chistes ni ironía: mantén siempre la gravedad.', 'Humor solo como respiro puntual.', '', 'Humor frecuente en diálogos y situaciones, sin romper la tensión importante.', 'La comedia es protagonista: situaciones absurdas y personajes ingeniosos.'],
  },
};

const at = (list: Five, level: number): string => list[Math.min(5, Math.max(1, Math.round(level))) - 1]!;
export const levelName = (axis: ToneAxis, level: number): string => at(AXIS_INFO[axis].levels, level);

/** Resumen en castellano natural de cómo narrará el Director. */
export function toneSummary(p: ToneProfile): string {
  const [first, ...rest] = TONE_AXES.map((a) => at(AXIS_INFO[a].summary, p[a]));
  return `El Director narrará ${first}, con ${rest.slice(0, -1).join(', ')} y ${rest.at(-1)}.`;
}

/** Instrucciones para el prompt del sistema; vacío si todo es neutro (campañas anteriores incluidas). */
export function toneInstructions(p: ToneProfile | undefined): string {
  if (!p) return '';
  return TONE_AXES.map((a) => at(AXIS_INFO[a].prompt, p[a])).filter(Boolean).map((l) => `- ${l}`).join('\n');
}

export interface ToneQuestion { id: ToneAxis; question: string; options: { label: string; value: number }[] }

/** Cada pregunta decide un eje: el resultado es determinista y se puede retocar en «Parámetros». */
export const TONE_QUESTIONS: ToneQuestion[] = [
  { id: 'oscuridad', question: '¿Qué sensación debe dejar el mundo?', options: [{ label: 'Esperanza', value: 1 }, { label: 'Aventura con peligros', value: 3 }, { label: 'Inquietud y secretos', value: 4 }, { label: 'Desolación', value: 5 }] },
  { id: 'letalidad', question: 'Cuando algo sale mal…', options: [{ label: 'Siempre hay otra salida', value: 1 }, { label: 'Duele, pero se arregla', value: 2 }, { label: 'Deja cicatriz', value: 4 }, { label: 'Puede ser el final', value: 5 }] },
  { id: 'ritmo', question: '¿Qué pesa más en la mesa?', options: [{ label: 'Explorar sin prisa', value: 1 }, { label: 'Intriga y charla', value: 2 }, { label: 'Un poco de todo', value: 3 }, { label: 'Acción', value: 5 }] },
  { id: 'humor', question: '¿Hay sitio para reír?', options: [{ label: 'Ninguno', value: 1 }, { label: 'Algún respiro', value: 2 }, { label: 'Bastante', value: 4 }, { label: 'Que sea comedia', value: 5 }] },
  { id: 'estilo', question: '¿Cómo quieres que hable el narrador?', options: [{ label: 'Claro y al grano', value: 1 }, { label: 'Equilibrado', value: 3 }, { label: 'Evocador', value: 4 }, { label: 'Como una novela', value: 5 }] },
];

export type ToneAnswers = Partial<Record<ToneAxis, number>>;

/** Aplica las respuestas (índice de opción) sobre un perfil; lo no contestado se conserva. */
export function applyAnswers(base: ToneProfile, answers: ToneAnswers): ToneProfile {
  const next = { ...base };
  for (const q of TONE_QUESTIONS) {
    const index = answers[q.id];
    const option = index === undefined ? undefined : q.options[index];
    if (option) next[q.id] = option.value;
  }
  return next;
}
