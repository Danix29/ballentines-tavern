import { useDraft } from './draft';

/** Aviso de que el Director escribe, con la escena según llega. Las sugerencias y tiradas aparecen al terminar. */
export function WritingNotice({ slow, recent }: { slow: boolean; recent: string[] }) {
  const draft = useDraft((s) => s.text);
  const text = recent.includes(draft) ? '' : draft; // la escena definitiva ya está en el relato
  return (
    <>
      {text && <p className="narr mt-4 whitespace-pre-wrap" aria-hidden="true" data-draft>{text}</p>}
      <p className="mt-4 animate-pulse text-center text-sm italic text-mute" role="status">{slow && !draft ? 'El Director sigue escribiendo; las escenas largas tardan un poco más…' : 'El Director está escribiendo…'}</p>
    </>
  );
}
