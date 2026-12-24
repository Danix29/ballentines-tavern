import { parseRoomLink } from './roomLink';

/** Lo que se teclea o pega en «Unirse por código»: admite el enlace de invitación entero o bt://join/CODIGO. */
export function normalizeRoomCode(raw: string): string {
  const text = raw.trim();
  const linked = /^https?:\/\//i.test(text) ? parseRoomLink(text) : null;
  if (linked) return linked;
  const app = /^bt:\/\/join\/([a-z0-9]+)/i.exec(text)?.[1];
  return (app ?? text).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

export const inviteUrl = (base: string, code: string): string => `${base.replace(/[?#].*$/, '')}?sala=${encodeURIComponent(code)}`;
