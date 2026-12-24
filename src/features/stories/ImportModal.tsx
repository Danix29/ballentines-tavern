import { AutoTextarea } from '@/ui/AutoTextarea';
import { useEffect, useState } from 'react';
import { MAX_CARTRIDGE_BYTES, parseAndValidateCartridge, type StoryCartridge } from '@/core/schemas/story';
import { copyText } from '@/services/clipboard';
import { pickTextFile } from '@/services/storage/files';
import { Modal } from '@/ui/kit';
import { CreditsCard } from './CreditsCard';
import { CONVERTER_PROMPT, saveStory } from './library';

/** Importador local: archivo o texto pegado, con vista previa de créditos antes de guardar. */
export function ImportModal({ initial, onClose, onSaved }: { initial?: string; onClose: () => void; onSaved: () => void }) {
  const [text, setText] = useState('');
  const [preview, setPreview] = useState<StoryCartridge>();
  const [msg, setMsg] = useState('');
  const check = (raw: string) => {
    setMsg('');
    try {
      setPreview(parseAndValidateCartridge(raw));
    } catch (e) {
      setPreview(undefined);
      setMsg((e as Error).message);
    }
  };
  useEffect(() => { if (initial) check(initial); }, [initial]);
  const save = () => void saveStory(preview!, 'imported').then(() => { onSaved(); onClose(); }).catch((e: Error) => setMsg(e.message));
  const pick = () => void pickTextFile().then((t) => { setText(t.length > MAX_CARTRIDGE_BYTES ? '' : t); check(t); }).catch((e: Error) => setMsg(e.message));
  return (
    <Modal title="Importar historia" onClose={onClose}>
      {preview ? (
        <>
          <p className="display text-2xl">{preview.title}</p>
          <p className="narr mb-3">{preview.summary}</p>
          <CreditsCard credits={preview.credits} />
          <button className="btn-primary mt-4 w-full" onClick={save}>Guardar en Mis historias</button>
          <button className="btn mt-2 w-full" onClick={() => setPreview(undefined)}>Volver</button>
        </>
      ) : (
        <>
          <button className="btn mb-3 w-full" onClick={pick}>Elegir archivo .btstory.json</button>
          <AutoTextarea className="mb-2 min-h-32" maxHeight={320} value={text} onChange={setText} placeholder="O pega aquí el JSON de la historia…" aria-label="JSON de la historia" />
          <button className="btn-primary w-full" disabled={!text.trim()} onClick={() => check(text)}>Revisar</button>
          <button className="btn mt-3 w-full !py-2 text-xs" onClick={() => void copyText(CONVERTER_PROMPT, 'Prompt copiado. Pégalo en tu asistente junto a la aventura.')}>Copiar prompt conversor</button>
        </>
      )}
      {msg && <p className="mt-2 text-sm text-mute">{msg}</p>}
    </Modal>
  );
}
