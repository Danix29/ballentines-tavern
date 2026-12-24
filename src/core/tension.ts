/** Tensión de la escena entre 0 (calma) y 1 (al límite): relojes de peligro, estrés y combate. */
export function tensionOf(s: { clocks: readonly { kind: string; segments: number; filled: number }[]; characters: readonly { stress: number }[]; fighting?: boolean }): number {
  const danger = Math.max(0, ...s.clocks.filter((c) => c.kind === 'peligro' && c.segments > 0).map((c) => c.filled / c.segments));
  const stress = s.characters.length ? s.characters.reduce((a, c) => a + c.stress, 0) / s.characters.length / 10 : 0;
  return Math.min(1, danger * 0.6 + stress * 0.4 + (s.fighting ? 0.35 : 0));
}
/** Volumen de la capa de tensión: nada hasta la mitad y luego sube poco a poco. */
export const tensionGain = (t: number): number => (t <= 0.5 ? 0 : Math.round((t - 0.5) * 120) / 100);
