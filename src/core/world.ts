export const DEFAULT_ACCENT = '217 160 66';

/** Aplica el acento camaleónico de la ambientación (halo, botón principal, detalles). */
export function applyWorldAccent(accent: string | undefined): void {
  document.documentElement.style.setProperty('--world', accent ?? DEFAULT_ACCENT);
}
