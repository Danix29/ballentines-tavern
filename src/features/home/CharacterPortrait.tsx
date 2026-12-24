import { useEffect, useState } from 'react';
import type { Character } from '@/core/schemas/state';
import { ARCHETYPES, Portrait, type ArchetypeId } from '@/ui/art/portraits';
import { cachedImage } from '@/features/media/portrait';
import { FRAME_CLASS, framingOf, framingStyle, NO_FRAMING } from '@/services/portraitFrame';

const archetypeOf = (c?: Character): ArchetypeId | 'default' => {
  if (!c) return 'default';
  const id = c?.portraitKey?.replace('arq:', '');
  return ARCHETYPES.find((a) => a.id === id)?.id ?? 'default';
};

/** Retrato cuadrado con halo camaleónico: imagen generada (si existe en caché) o arquetipo local. */
export function CharacterPortrait({ character, size = 168 }: { character?: Character; size?: number; tint?: string }) {
  const [img, setImg] = useState<string>();
  useEffect(() => {
    setImg(undefined);
    if (character) void cachedImage(character.portraitKey?.startsWith('portrait:') ? character.portraitKey : `portrait:${character.id}`).then(setImg);
  }, [character]);
  const frame = character ? framingOf(character.id) : NO_FRAMING;
  return (
    <div className="relative mx-auto" style={{ width: size, height: size }}>
      <div className="halo absolute -inset-10 rounded-full blur-xl" aria-hidden="true" />
      <div className={`relative h-full w-full overflow-hidden rounded-2xl border border-world/40 bg-bg ${FRAME_CLASS[frame.frame]}`}>
        {img ? <img src={img} alt={`Retrato de ${character?.name ?? ''}`} decoding="async" className="h-full w-full object-cover" style={framingStyle(frame)} /> : <Portrait id={archetypeOf(character)} />}
      </div>
    </div>
  );
}
