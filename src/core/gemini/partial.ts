/** Cadena de `narration` en un JSON que aún se está recibiendo; se detiene antes de un escape a medias. */
const NARRATION = /^\s*(?:```(?:json)?\s*)?\{\s*"narration"\s*:\s*"((?:[^"\\]+|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*)/;

/** Texto legible de la narración recibida hasta ahora ('' si todavía no hay). Nunca enseña otros campos del contrato. */
export function partialNarration(raw: string): string {
  const body = NARRATION.exec(raw)?.[1];
  if (!body) return '';
  // eslint-disable-next-line no-control-regex
  const safe = body.replace(/[\u0000-\u001f]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
  return (JSON.parse(`"${safe}"`) as string).replace(/[\uD800-\uDBFF]$/, '');
}
