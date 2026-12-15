import { useEffect, useRef, useState } from 'react';

interface SpeechRec { start(): void; stop(): void; lang: string; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null }

const SpeechCtor = (() => {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
})();

export function Composer({ placeholder, disabled, onSend, onTyping, onDice, extraLeft, prefill }: { placeholder: string; disabled?: boolean; onSend: (text: string) => void; onTyping?: () => void; onDice?: () => void; extraLeft?: React.ReactNode; prefill?: string }) {
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const rec = useRef<SpeechRec | null>(null);
  useEffect(() => { if (prefill) setText(prefill); }, [prefill]);
  useEffect(() => () => rec.current?.stop(), []);
  const shown = text;

  const send = () => {
    const v = shown.trim();
    if (!v) return;
    onSend(v);
    setText('');
  };
  const dictate = () => {
    if (!SpeechCtor) return;
    if (listening) return rec.current?.stop();
    const r = new SpeechCtor();
    r.lang = 'es-ES';
    r.onresult = (e) => setText((t) => `${t} ${e.results[0]?.[0]?.transcript ?? ''}`.trim());
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r;
    setListening(true);
    try {
      r.start();
    } catch {
      setListening(false);
    }
  };

  return (
    <div className="flex items-end gap-2 border-t border-line p-2">
      {extraLeft}
      <textarea
        className="input max-h-32 min-h-11 flex-1 resize-none"
        rows={1}
        value={shown}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => { setText(e.target.value); onTyping?.(); }}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
      />
      {SpeechCtor && <button className="btn !px-3" onClick={dictate} aria-label="Dictar por voz">{listening ? '⏹' : '🎤'}</button>}
      {onDice && <button className="btn !px-3" onClick={onDice} aria-label="Mesa de dados">🎲</button>}
      <button className="btn-primary !px-4" disabled={disabled || !shown.trim()} onClick={send}>➤</button>
    </div>
  );
}
