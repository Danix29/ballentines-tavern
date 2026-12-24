/** Herramientas de seguridad de mesa: líneas (nunca aparece) y velos (ocurre fuera de plano). */
export interface Safety { lines: string[]; veils: string[] }
export const NO_SAFETY: Safety = { lines: [], veils: [] };
export const X_CARD_TEXT = 'Tarjeta X: cortad ahora mismo este contenido y seguid por otro lado, sin preguntar por qué.';

export const xCardMessage = (campaignId: string, authorId: string, chapter: number) => ({
  campaignId, chapter, authorId, authorName: 'Mesa', text: X_CARD_TEXT,
  channel: 'ic' as const, role: 'system' as const, kind: 'msg' as const, visibility: 'public' as const, recipientId: null, meta: null,
});

export const parseTopics = (raw: string): string[] => [...new Set(raw.split(/[,\n]/).map((t) => t.trim().slice(0, 60)).filter(Boolean))].slice(0, 30);

export function safetyRules(s: Safety | undefined): string {
  const out = ['- Si ves «Tarjeta X», abandona de inmediato el contenido anterior, no lo comentes ni preguntes el motivo y continúa la escena por otro camino.'];
  if (s?.lines.length) out.push(`- LÍNEAS (nunca deben aparecer, ni mencionadas): ${s.lines.join('; ')}.`);
  if (s?.veils.length) out.push(`- VELOS (pueden ocurrir, pero siempre fuera de plano y sin detalles): ${s.veils.join('; ')}.`);
  return out.join('\n');
}
