import { useEffect, useRef, useState } from 'react';
import { listenOnce, speechSupported, stopListening } from '@/services/speech';
import { AutoTextarea } from '@/ui/AutoTextarea';
import { submitsMessage } from '@/core/keys';
import { useToast } from '@/services/notify';
import { loadDraft, saveDraft } from '@/services/drafts';
import { IconMic, IconSend, IconStop } from '@/ui/icons';

export interface Prefill { text: string; nonce: number }
let nonceSeq = 0;
/** Cada llamada devuelve un valor nuevo: rellenar dos veces seguidas con el mismo texto vuelve a escribirlo en la caja. */
export const makePrefill = (text: string): Prefill => ({ text, nonce: ++nonceSeq });

export function Composer({ placeholder, disabled, onSend, onTyping, extraLeft, prefill, reversed, focusSignal, draftKey }: { draftKey?: string; focusSignal?: number; reversed?: boolean; placeholder: string; disabled?: boolean; onSend: (text: string) => void; onTyping?: () => void; extraLeft?: React.ReactNode; prefill?: Prefill | null }) {
  const [text, setText] = useState(() => loadDraft(draftKey));
  useEffect(() => { saveDraft(draftKey, text); }, [draftKey, text]);
  const [listening, setListening] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (prefill) setText(prefill.text); }, [prefill]);
  useEffect(() => { if (focusSignal) box.current?.focus(); }, [focusSignal]);
  useEffect(() => () => stopListening(), []);
  const shown = text;

  const send = () => {
    const v = shown.trim();
    if (!v) return;
    onSend(v);
    setText('');
  };
  const dictate = () => {
    if (listening) return stopListening();
    setListening(true);
    listenOnce()
      .then((t) => t && setText((x) => `${x} ${t}`.trim()))
      .catch((e: Error) => useToast.getState().show(e.message))
      .finally(() => setListening(false));
  };

  return (
    <div className={`flex items-end gap-2 border-t border-line p-2 ${reversed ? 'flex-row-reverse' : ''}`}>
      {extraLeft}
      <AutoTextarea
        ref={box}
        className="min-h-11 flex-1"
        rows={1}
        maxHeight={128}
        value={shown}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(v) => { setText(v); onTyping?.(); }}
        onKeyDown={(e) => { if (submitsMessage(e)) { e.preventDefault(); send(); } }}
        enterKeyHint="send"
        aria-label={placeholder}
      />
      {speechSupported() && <button className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-line text-mute" onClick={dictate} aria-label={listening ? 'Detener dictado' : 'Dictar por voz'} aria-pressed={listening}>{listening ? <IconStop size={18} /> : <IconMic size={18} />}</button>}
      <button className="btn-primary !px-3.5" disabled={disabled || !shown.trim()} onClick={send} aria-label="Enviar"><IconSend size={18} /></button>
    </div>
  );
}
