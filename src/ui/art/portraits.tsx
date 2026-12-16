export const ARCHETYPES = [
  { id: 'errante', name: 'El Errante', hint: 'Capa de viaje y un pasado a cuestas' },
  { id: 'erudito', name: 'La Erudita', hint: 'Libros, lámpara y demasiadas preguntas' },
  { id: 'guardian', name: 'El Centinela', hint: 'Yelmo abollado y juramentos rotos' },
  { id: 'sombra', name: 'La Sombra', hint: 'Capucha, silencio y una sonrisa' },
  { id: 'corsaria-bruma', name: 'La Corsaria', hint: 'Capitana de mares sombríos' },
  { id: 'ronin-ceniza', name: 'El Ronin', hint: 'Acero gastado y ceniza en los hombros' },
  { id: 'alquimista-dunas', name: 'La Alquimista', hint: 'Viales que brillan en el desierto' },
  { id: 'ilusionista-espejos', name: 'El Ilusionista', hint: 'Media máscara y manos rápidas' },
  { id: 'cazarrecompensas-hierro', name: 'El Cazarrecompensas', hint: 'Gabardina y una reliquia que zumba' },
  { id: 'ingeniera-abisal', name: 'La Ingeniera', hint: 'Escafandra abierta y luz fría' },
  { id: 'inquisidor-reliquias', name: 'El Inquisidor', hint: 'Farol, cadenas y dudas' },
  { id: 'bardo-cronista', name: 'El Cronista', hint: 'Laúd, grimorio y oído fino' },
] as const;
export type ArchetypeId = (typeof ARCHETYPES)[number]['id'] | 'tabernero';

/** Rutas relativas: `vite.config.ts` usa base './'. */
export const avatarArtUrl = (id?: string): string => `./art/avatars/${id === 'tabernero' || ARCHETYPES.some((a) => a.id === id) ? id : 'default'}.webp`;

export function Portrait({ id, className = '' }: { id: ArchetypeId | 'default'; className?: string }) {
  return <img src={avatarArtUrl(id)} alt="" loading="lazy" decoding="async" className={`h-full w-full object-cover object-top ${className}`} onError={(e) => { if (!e.currentTarget.src.endsWith('/default.webp')) e.currentTarget.src = './art/avatars/default.webp'; }} />;
}
