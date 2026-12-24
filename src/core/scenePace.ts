/** Ritmo de la escena: ajusta cómo narra el Director sin tocar el tono de la campaña. */
export const SCENE_PACES = {
  libre: { label: 'Automático', rule: '' },
  accion: { label: 'Acción', rule: 'Frases cortas, un solo golpe por turno, peligro inmediato y pide tiradas a menudo.' },
  dialogo: { label: 'Conversación', rule: 'Deja hablar a los personajes no jugadores, respuestas breves con intención, casi sin tiradas.' },
  exploracion: { label: 'Exploración', rule: 'Detalles de los sentidos, dos o tres cosas que investigar y tiempo para mirar.' },
  misterio: { label: 'Misterio', rule: 'Dosifica las pistas, sugiere más de lo que muestras y termina con una pregunta abierta.' },
} as const;
export type ScenePace = keyof typeof SCENE_PACES;
export const paceRule = (p: string | undefined): string => {
  const rule = SCENE_PACES[(p ?? 'libre') as ScenePace]?.rule;
  return rule ? `RITMO DE LA ESCENA ACTUAL: ${rule}` : '';
};

/** Propuestas de fecha: los próximos viernes, sábado y domingo por la tarde. */
export function dateOptions(from: Date): string[] {
  const out: string[] = [];
  for (let i = 1; out.length < 3 && i < 14; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    if ([5, 6, 0].includes(d.getDay())) out.push(`${d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}, ${d.getDay() === 0 ? '18:00' : '20:00'}`);
  }
  return out;
}
