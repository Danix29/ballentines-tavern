import { useEffect, useRef } from 'react';
import type { Message } from '@/core/schemas/state';
import { flag } from '@/core/flags';

function speak(text: string) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  // Narrador y diálogos: las frases entre comillas/raya se leen con otro tono.
  for (const part of text.split(/(«[^»]*»|"[^"]*"|—[^—\n]*)/g).filter(Boolean)) {
    const dialogue = /^(«|"|—)/.test(part);
    const u = new SpeechSynthesisUtterance(part.replace(/[«»"—]/g, ''));
    u.lang = 'es-ES';
    u.pitch = dialogue ? 1.25 : 0.85;
    u.rate = dialogue ? 1.05 : 0.95;
    window.speechSynthesis.speak(u);
  }
}

export function ChatLog({ messages, meId, onPickAction }: { messages: Message[]; meId: string; onPickAction?: (a: string) => void }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), [messages.length]);
  const lastNarr = [...messages].reverse().find((m) => m.role === 'narrator');
  return (
    <div className="space-y-3">
      {messages.map((m) => {
        if (m.kind === 'roll' || m.role === 'system') {
          return <p key={m.id} className="text-center text-xs text-mute">{m.text}</p>;
        }
        const narrator = m.role === 'narrator';
        return (
          <div key={m.id} className={`rounded-2xl border p-3 ${narrator ? 'border-line bg-raised' : m.authorId === meId ? 'ml-8 border-accent/40' : 'mr-8 border-line'}`}>
            <p className="mb-1 flex items-center justify-between text-xs text-mute">
              <span>{narrator ? '🎭 Director' : m.authorName}{m.visibility === 'private' ? ' · 🔒 privado' : ''}</span>
              {narrator && m.channel === 'ic' && flag('tts') && <button aria-label="Leer en voz alta" onClick={() => speak(m.text)}>🔊</button>}
            </p>
            <p className={narrator ? 'narr' : 'text-[15px]'}>{m.text}</p>
            {narrator && m.id === lastNarr?.id && m.meta?.suggestedActions?.length ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {m.meta.suggestedActions.map((a) => <button key={a} className="chip" onClick={() => onPickAction?.(a)}>{a}</button>)}
              </div>
            ) : null}
          </div>
        );
      })}
      <div ref={end} />
    </div>
  );
}
