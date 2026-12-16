/** Atajos de la proyección, sin depender del DOM. */
export interface KeyTarget { tagName?: string; isContentEditable?: boolean }

export const typing = (t: KeyTarget | null): boolean => !!t && (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName ?? '') || !!t.isContentEditable);

/** En pantalla completa, Esc solo sale de ella; la proyección se cierra con un segundo Esc. */
export function onEscape(doc: { fullscreenElement: unknown; exitFullscreen?: () => Promise<void> }, exit: () => void): void {
  if (doc.fullscreenElement) void doc.exitFullscreen?.().catch(() => undefined);
  else exit();
}
