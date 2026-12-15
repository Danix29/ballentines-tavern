import { useEffect, useRef } from 'react';
import type { Message } from '@/core/schemas/state';
import { flag } from '@/core/flags';
import { Divider, IconBookmark, IconD20, IconSpeaker } from '@/ui/icons';

export type ReadMode = 'novela' | 'tarjetas';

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

/** Resumen y detalle de una tirada a partir del texto registrado ("Nombre — Rasgo: [..] = n · Grado (motivo)"). */
export function parseRoll(text: string): { head: string; degree: string; detail: string } {
  const m = /^(.*?) — (.*?): (.*) · (.*?) \((.*)\)$/s.exec(text);
  return m ? { head: `${m[1]} · ${m[2]}`, degree: m[4] as string, detail: `${m[3]} — ${m[5]}` } : { head: 'Tirada', degree: '', detail: text };
}

function RollChip({ m }: { m: Message }) {
  const r = parseRoll(m.text);
  return (
    <details className="mx-auto my-3 max-w-xs rounded-2xl border border-line px-3 py-2 text-center">
      <summary className="flex cursor-pointer list-none items-center justify-center gap-2 text-center text-[11px] uppercase tracking-[0.14em] text-mute">
        <IconD20 size={14} className="shrink-0 text-world" /><span>{r.head}{r.degree ? ' · ' + r.degree : ''}</span>
      </summary>
      <p className="mt-2 text-xs text-mute">{r.detail}</p>
    </details>
  );
}

interface Props { messages: Message[]; meId: string; mode: ReadMode; onPickAction?: (a: string) => void; onMark?: (m: Message) => void }

export function ChatLog({ messages, meId, mode, onPickAction, onMark }: Props) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);
  const lastNarr = [...messages].reverse().find((m) => m.role === 'narrator');
  const tools = (m: Message) => (
    <span className="flex items-center gap-3 text-mute">
      {m.channel === 'ic' && flag('tts') && <button aria-label="Leer en voz alta" onClick={() => speak(m.text)}><IconSpeaker size={16} /></button>}
      {onMark && <button aria-label="Guardar momento memorable" onClick={() => onMark(m)}><IconBookmark size={16} /></button>}
    </span>
  );
  const chips = (m: Message) =>
    m.id === lastNarr?.id && m.meta?.suggestedActions?.length ? (
      <div className="mt-3 flex flex-wrap gap-2">{m.meta.suggestedActions.map((a) => <button key={a} className="chip" onClick={() => onPickAction?.(a)}>{a}</button>)}</div>
    ) : null;

  if (mode === 'novela') {
    return (
      <article className="mx-auto max-w-prose">
        {messages.map((m, i) => {
          if (m.kind === 'roll') return <RollChip key={m.id} m={m} />;
          if (m.role === 'system') return <p key={m.id} className="my-3 text-center text-xs italic text-mute">{m.text}</p>;
          if (m.role === 'narrator') {
            const firstScene = !messages.slice(0, i).some((x) => x.role === 'narrator');
            return (
              <section key={m.id}>
                {!firstScene && <Divider className="my-7" />}
                <p className="narr first-letter:display first-letter:float-left first-letter:mr-2 first-letter:text-5xl first-letter:leading-[0.9]">{m.text}</p>
                <div className="mt-2 flex items-center justify-end">{tools(m)}</div>
                {m.visibility === 'private' && <p className="text-[11px] uppercase tracking-[0.14em] text-mute">Susurro privado</p>}
                {chips(m)}
              </section>
            );
          }
          return (
            <p key={m.id} className={`my-4 border-l border-line pl-4 ${m.authorId === meId ? 'border-world/50' : ''}`}>
              <span className="mb-0.5 block text-[11px] uppercase tracking-[0.14em] text-mute">{m.authorName}{m.visibility === 'private' ? ' · privado' : ''}</span>
              <span className="narr narr-i">{m.text}</span>
            </p>
          );
        })}
        <div ref={end} />
      </article>
    );
  }

  return (
    <div className="space-y-3">
      {messages.map((m) => {
        if (m.kind === 'roll') {
          const r = parseRoll(m.text);
          return (
            <div key={m.id} className="rounded-[20px] border border-good/40 bg-good/5 p-3">
              <p className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-good"><IconD20 size={14} />{r.head}{r.degree && ` · ${r.degree}`}</p>
              <p className="mt-1 text-sm text-mute">{r.detail}</p>
            </div>
          );
        }
        if (m.role === 'system') return <div key={m.id} className="rounded-[20px] border border-dashed border-line p-3 text-center text-xs italic text-mute">{m.text}</div>;
        const narrator = m.role === 'narrator';
        return (
          <div key={m.id} className={`rounded-[20px] border p-4 ${narrator ? 'border-world/40 bg-world/5' : m.authorId === meId ? 'ml-8 border-white/20' : 'mr-8 border-line'}`}>
            <p className="mb-1.5 flex items-center justify-between text-[11px] uppercase tracking-[0.14em] text-mute">
              <span>{narrator ? 'Director' : m.authorName}{m.visibility === 'private' ? ' · privado' : ''}</span>
              {narrator && m.channel === 'ic' ? tools(m) : null}
            </p>
            <p className={narrator ? 'narr' : 'text-[15px]'}>{m.text}</p>
            {chips(m)}
          </div>
        );
      })}
      <div ref={end} />
    </div>
  );
}
