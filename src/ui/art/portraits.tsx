export const ARCHETYPES = [
  { id: 'errante', name: 'El Errante', hint: 'Capa de viaje y un pasado a cuestas' },
  { id: 'erudito', name: 'La Erudita', hint: 'Libros, lámpara y demasiadas preguntas' },
  { id: 'guardian', name: 'El Centinela', hint: 'Yelmo abollado y juramentos rotos' },
  { id: 'sombra', name: 'La Sombra', hint: 'Capucha, silencio y una sonrisa' },
] as const;
export type ArchetypeId = (typeof ARCHETYPES)[number]['id'] | 'tabernero';

/** Rutas relativas: `vite.config.ts` usa base './'. */
export const avatarArtUrl = (id?: string): string => `./art/avatars/${['errante', 'erudito', 'guardian', 'sombra', 'tabernero'].includes(id ?? '') ? id : 'default'}.webp`;

export function Portrait({ id, className = '' }: { id: ArchetypeId | 'default'; className?: string }) {
  return <img src={avatarArtUrl(id)} alt="" loading="lazy" decoding="async" className={`h-full w-full object-cover object-top ${className}`} onError={(e) => { if (!e.currentTarget.src.endsWith('/default.webp')) e.currentTarget.src = './art/avatars/default.webp'; }} />;
}
