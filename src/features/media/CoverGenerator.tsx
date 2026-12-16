import { friendlyMessage } from '@/core/gemini/errors';
import { useState } from 'react';
import { WorldArt } from '@/ui/art/worlds';
import { coverPrompt, generateImage, requireImages, type CoverInput } from './portrait';

/** Botón y vista previa de la portada generada; solo se guarda la clave de caché (nunca el data URL). */
export function CoverGenerator({ coverKey, value, input, onChange, onOpenSettings }: { coverKey: string; value?: string; input: CoverInput; onChange: (key: string) => void; onOpenSettings?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [version, setVersion] = useState(0);
  const gen = async () => {
    if (!requireImages(onOpenSettings)) return;
    setBusy(true);
    setErr('');
    try {
      await generateImage(coverKey, coverPrompt(input), { force: true, maxSide: 768, quality: 0.8 });
      setVersion((v) => v + 1);
      onChange(coverKey);
    } catch (e) {
      setErr(friendlyMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mb-4">
      {value && <WorldArt key={version} settingId={input.settingId ?? ''} coverKey={value} className="mx-auto mb-2 h-52 w-40 rounded-2xl" />}
      <button type="button" className="btn w-full !py-2 text-xs" disabled={busy} onClick={() => void gen()}>{busy ? 'Generando…' : value ? 'Regenerar portada con IA' : 'Generar portada con IA'}</button>
      {err && <p className="mt-1 text-xs text-danger">{err}</p>}
    </div>
  );
}
