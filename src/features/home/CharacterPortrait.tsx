import { useEffect, useState } from 'react';
import type { Character } from '@/core/schemas/state';
import { ARCHETYPES, Portrait, type ArchetypeId } from '@/ui/art/portraits';
import { cachedImage } from '@/features/media/portrait';

const archetypeOf = (c?: Character): ArchetypeId => {
  const id = c?.portraitKey?.replace('arq:', '');
  return (ARCHETYPES.find((a) => a.id === id)?.id ?? 'errante') as ArchetypeId;
};

/** Retrato cuadrado con halo camaleónico: imagen generada (si existe en caché) o arquetipo local. */
export function CharacterPortrait({ character, size = 168, tint = '217 160 66' }: { character?: Character; size?: number; tint?: string }) {
  const [img, setImg] = useState<string>();
  useEffect(() => {
    setImg(undefined);
    if (character) void cachedImage(`portrait:${character.id}`).then(setImg);
  }, [character]);
  return (
    <div className="relative mx-auto" style={{ width: size, height: size }}>
      <div className="halo absolute -inset-10 rounded-full blur-xl" aria-hidden="true" />
      <div className="relative h-full w-full overflow-hidden rounded-2xl border border-world/40 bg-bg">
        {img ? <img src={img} alt={`Retrato de ${character?.name ?? ''}`} className="h-full w-full object-cover" /> : <Portrait id={archetypeOf(character)} tint={tint} />}
      </div>
    </div>
  );
}
