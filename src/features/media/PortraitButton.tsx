import { friendlyMessage } from '@/core/gemini/errors';
import { useEffect, useState } from 'react';
import type { Character } from '@/core/schemas/state';
import { FRAME_CLASS, framingOf, framingStyle } from '@/services/portraitFrame';
import { cachedImage, generateImage, portraitPrompt, requireImages } from './portrait';
import { ARCHETYPES, Portrait } from '@/ui/art/portraits';

export function PortraitButton({ character, onOpenSettings, settingName }: { character: Character; onOpenSettings?: () => void; settingName?: string }) {
  const key = `portrait:${character.id}`;
  const [src, setSrc] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    setSrc(undefined);
    void cachedImage(key).then(setSrc);
  }, [key]);
  const fr = framingOf(character.id);
  const gen = async () => {
    if (!requireImages(onOpenSettings)) return;
    setBusy(true);
    setErr('');
    try {
      setSrc(await generateImage(key, portraitPrompt(character, settingName), { force: true, maxSide: 512, quality: 0.8 }));
    } catch (e) {
      setErr(friendlyMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const arch = ARCHETYPES.find((a) => `arq:${a.id}` === character.portraitKey)?.id ?? 'default';
  return (
    <div className="shrink-0 text-center">
      {src ? <div className={`h-20 w-20 overflow-hidden rounded-xl ${FRAME_CLASS[fr.frame]}`}><img src={src} alt={`Retrato de ${character.name}`} decoding="async" className="h-full w-full object-cover" style={framingStyle(fr)} /></div> : <div className="h-20 w-20 overflow-hidden rounded-xl border border-line"><Portrait id={arch} /></div>}
      <button className="mt-1 min-h-[36px] text-[10px] text-accent underline" disabled={busy} onClick={() => void gen()}>{busy ? 'Generando…' : src ? 'Regenerar' : 'Generar retrato'}</button>
      {err && <p className="max-w-20 text-[9px] text-danger">{err}</p>}
    </div>
  );
}
