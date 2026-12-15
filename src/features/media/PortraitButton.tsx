import { useEffect, useState } from 'react';
import type { Character } from '@/core/schemas/state';
import { cachedImage, generateImage, portraitPrompt } from './portrait';
import { useSettings } from '@/store/settings';
import { ARCHETYPES, Portrait, type ArchetypeId } from '@/ui/art/portraits';

export function PortraitButton({ character }: { character: Character }) {
  const key = `portrait:${character.id}`;
  const [src, setSrc] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const enabled = useSettings((s) => s.imagesEnabled);
  useEffect(() => void cachedImage(key).then(setSrc), [key]);
  const gen = async () => {
    setBusy(true);
    setErr('');
    try {
      setSrc(await generateImage(key, portraitPrompt(character)));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="shrink-0 text-center">
      {src ? <img src={src} alt={`Retrato de ${character.name}`} className="h-20 w-20 rounded-xl object-cover" /> : <div className="h-20 w-20 overflow-hidden rounded-xl border border-line"><Portrait id={(ARCHETYPES.find((a) => `arq:${a.id}` === character.portraitKey)?.id ?? 'errante') as ArchetypeId} /></div>}
      {enabled && !src && <button className="mt-1 text-[10px] text-accent underline" disabled={busy} onClick={() => void gen()}>{busy ? 'Generando…' : 'Generar retrato'}</button>}
      {err && <p className="max-w-20 text-[9px] text-danger">{err}</p>}
    </div>
  );
}
