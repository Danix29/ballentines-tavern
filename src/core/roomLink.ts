/** Enlaces de sala (lo único de la proyección que necesita el arranque de la app). */
const CODE = /^[A-Z0-9]{4,8}$/;

/** Código de sala de una URL (`?sala=` o `?join=`); null si no hay o no es válido. */
export function parseRoomLink(search: string): string | null {
  const q = new URLSearchParams(search.slice(search.indexOf('?') + 1));
  const code = (q.get('sala') ?? q.get('join') ?? '').trim().toUpperCase();
  return CODE.test(code) ? code : null;
}

/** La misma URL sin los parámetros de sala, para que al recargar no se vuelva a disparar. */
export function cleanRoomUrl(href: string): string {
  const url = new URL(href);
  url.searchParams.delete('sala');
  url.searchParams.delete('join');
  return url.href;
}
