/** Los avisos largos (errores) duran más: unos 60 ms por carácter, entre 4 y 12 segundos. */
export function toastDuration(message: string, hasAction: boolean): number {
  const byLength = Math.max(4000, Math.min(12_000, message.length * 60));
  return hasAction ? Math.max(8000, byLength) : byLength;
}
