import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useSameList, useStable } from '@/ui/useStable';
import { scrollBehavior } from '@/ui/scroll';
import { copyText } from '@/services/clipboard';
import { findLast } from '@/core/findLast';
import type { Message } from '@/core/schemas/state';
import { readLive } from './draft';
import { REACTIONS, isInlineImage, isPlumbing } from '@/core/shared';
import { flag } from '@/core/flags';
import { useTts } from '@/services/tts';
import { useSettings } from '@/store/settings';
import { FollowText } from '@/ui/FollowText';
import { Divider, IconBookmark, IconD20, IconSpeaker } from '@/ui/icons';
import type { PollView } from '@/core/derive';

/** Mensajes que se montan de entrada en un relato largo; el resto se pide con un botón, por tandas. */
const FIRST = 40;
const WINDOW = 120;

export type ReadMode = 'novela' | 'tarjetas';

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

/** Solo data URL de imagen: nunca se carga una dirección externa enviada por otra persona. */
function ChatImage({ m }: { m: Message }) {
  const src = m.meta?.image;
  return src && isInlineImage(src) ? <img src={src} alt={`Imagen de ${m.authorName}`} loading="lazy" decoding="async" className="mt-2 max-h-72 rounded-xl" /> : null;
}

interface Props { messages: Message[]; meId: string; mode: ReadMode; markedIds?: Set<string>; onSpeak?: (m: Message) => void; polls?: PollView[]; onVote?: (pollId: string, option: number) => void; onPickAction?: (a: string) => void; onMark?: (m: Message) => void; reactions?: Map<string, Record<string, number>>; onReact?: (to: string, label: string) => void }

function PollCard({ p, onVote }: { p: PollView; onVote?: (pollId: string, option: number) => void }) {
  const total = Math.max(1, p.voters);
  return (
    <div className="card my-3">
      <p className="label">Votación</p>
      <p className="narr mb-2">{p.question}</p>
      {p.options.map((o, i) => (
        <button key={i} aria-label={`${o}: ${p.votes[i] ?? 0} votos`} className="relative mb-1.5 block w-full overflow-hidden rounded-xl border border-line px-3 py-2 text-left text-sm" onClick={() => onVote?.(p.id, i)}>
          <span className="absolute inset-y-0 left-0 bg-world/20" style={{ width: `${((p.votes[i] ?? 0) / total) * 100}%` }} />
          <span className="relative flex justify-between"><span>{o}</span><span className="text-mute">{p.votes[i] ?? 0}</span></span>
        </button>
      ))}
      <p className="text-[11px] text-mute">{p.voters} {p.voters === 1 ? 'voto' : 'votos'}</p>
    </div>
  );
}

function ChatLogBase({ messages: all, meId, mode, polls = [], markedIds, onSpeak, onVote, onPickAction, onMark, reactions, onReact }: Props) {
  const speakingId = useTts((x) => x.speakingId);
  const preparing = useTts((x) => x.phase === 'loading');
  const follow = useSettings((s) => s.ttsFollow ?? false);
  const [limit, setLimit] = useState(FIRST);
  useEffect(() => {
    const all = () => setLimit(Infinity); // saltar a un marcador antiguo exige tenerlo montado
    window.addEventListener('bt:show-all', all);
    return () => window.removeEventListener('bt:show-all', all);
  }, []);
  const talk = useMemo(() => all.filter((m) => !isPlumbing(m)), [all]);
  const hidden = Math.max(0, talk.length - limit);
  const messages = hidden ? talk.slice(hidden) : talk; // votos, reacciones y estado compartido no son conversación
  const end = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const [behind, setBehind] = useState(false);
  const toEnd = () => end.current?.scrollIntoView({ behavior: scrollBehavior(), block: 'end' });
  useEffect(() => {
    const node = end.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const watch = new IntersectionObserver(([e]) => {
      atEnd.current = !!e?.isIntersecting;
      if (atEnd.current) setBehind(false);
    }, { rootMargin: '0px 0px 160px 0px' });
    watch.observe(node);
    return () => watch.disconnect();
  }, [mode]);
  // Solo baja solo si ya estabas al final (o el mensaje es tuyo): releer una escena no se interrumpe.
  const last = messages[messages.length - 1];
  useEffect(() => {
    if (atEnd.current || (last?.role === 'player' && last.authorId === meId)) toEnd();
    else setBehind(true);
  }, [messages.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const jump = behind && <button type="button" className="chip chip-on sticky bottom-2 mx-auto block" onClick={toEnd}>Ver lo nuevo</button>;
  const lastNarr = findLast(messages, (m) => m.role === 'narrator');
  const firstNarrId = messages.find((m) => m.role === 'narrator')?.id;
  // Botones con área táctil cómoda; stopPropagation evita que el contenedor (lectura inmersiva, gestos) se coma el toque.
  const tools = (m: Message) => {
    const marked = markedIds?.has(m.id) ?? false;
    const speaking = speakingId === m.id;
    const btn = 'flex min-h-[36px] items-center gap-1.5 rounded-xl px-2.5 text-[11px] uppercase tracking-[0.1em]';
    return (
      <span className="flex items-center gap-1 text-mute">
        {flag('tts') && onSpeak && <button type="button" className={`${btn} ${speaking ? 'text-world' : ''}`} aria-pressed={speaking} aria-label={speaking ? 'Detener lectura' : 'Narrar en voz alta'} onClick={(e) => { e.stopPropagation(); onSpeak(m); }}><IconSpeaker size={16} />{speaking ? (preparing ? 'Preparando…' : 'Detener') : 'Narrar'}</button>}
        {flag('tts') && speaking && <button type="button" className={`${btn} ${follow ? 'text-world' : ''}`} aria-pressed={follow} aria-label="Seguir texto al narrar" onClick={(e) => { e.stopPropagation(); useSettings.getState().set({ ttsFollow: !follow }); }}>Seguir</button>}
        <button type="button" className={btn} aria-label="Copiar pasaje" onClick={(e) => { e.stopPropagation(); void copyText(m.text, 'Pasaje copiado.'); }}>Copiar</button>
        {onMark && <button type="button" className={`${btn} ${marked ? 'text-world' : ''}`} aria-pressed={marked} aria-label={marked ? 'Quitar marcador' : 'Marcar pasaje'} onClick={(e) => { e.stopPropagation(); onMark(m); }}><IconBookmark size={16} className={marked ? 'fill-current' : ''} />{marked ? 'Marcado' : 'Marcar'}</button>}
      </span>
    );
  };
  const known = useRef<Set<string> | null>(null);
  known.current ??= new Set(all.map((m) => m.id)); // lo que ya estaba al abrir no se anima
  for (const m of all) if (m.role === 'narrator' && readLive(m.text)) known.current.add(m.id); // ya se leyó en directo
  const enter = (m: Message) => (known.current!.has(m.id) ? '' : ' scene-in');
  const older = hidden > 0 && <button type="button" className="chip mx-auto mb-4 block" onClick={() => setLimit(limit + WINDOW)}>Ver {Math.min(WINDOW, hidden)} anteriores</button>;
  const feel = (m: Message) => {
    const row = reactions?.get(m.id);
    return onReact && (
      <details className="text-[11px] text-mute">
        <summary className="cursor-pointer list-none py-1 text-right">{row ? Object.entries(row).map(([k, n]) => `${k} ${n}`).join(' · ') : 'Reaccionar'}</summary>
        <div className="flex flex-wrap justify-end gap-1.5">{REACTIONS.map((r) => <button key={r} type="button" className="chip" onClick={(e) => { e.stopPropagation(); onReact(m.id, r); }}>{r}</button>)}</div>
      </details>
    );
  };
  const chips = (m: Message) =>
    m.id === lastNarr?.id && m.meta?.suggestedActions?.length ? (
      <div className="mt-3 flex flex-wrap gap-2">{m.meta.suggestedActions.map((a) => <button key={a} className="chip" onClick={() => onPickAction?.(a)}>{a}</button>)}</div>
    ) : null;

  if (mode === 'novela') {
    return (
      <article aria-live="polite" aria-relevant="additions" className="mx-auto" style={{ maxWidth: 'var(--col-w, 640px)' }}>
        {older}
        {messages.map((m) => {
          if (m.meta?.poll) return <PollCard key={m.id} p={polls.find((x) => x.id === m.meta!.poll!.id) ?? { ...m.meta.poll, votes: [], voters: 0 }} onVote={onVote} />;
          if (m.kind === 'roll') return <RollChip key={m.id} m={m} />;
          if (m.role === 'system') return <p key={m.id} className="my-3 text-center text-xs italic text-mute">{m.text}</p>;
          if (m.role === 'narrator') {
            return (
              <section key={m.id} id={`msg-${m.id}`} className={`msg-cv${enter(m)}`}>
                {m.id !== firstNarrId && <Divider className="my-7" />}
                <p className="narr dropcap"><FollowText id={m.id} text={m.text} /></p>
                <div className="mt-2 flex items-center justify-end">{tools(m)}</div>
                {m.visibility === 'private' && <p className="text-[11px] uppercase tracking-[0.14em] text-mute">Susurro privado</p>}
                {feel(m)}
                {chips(m)}
              </section>
            );
          }
          return (
            <p key={m.id} className={`msg-cv my-4 border-l border-line pl-4 ${m.authorId === meId ? 'border-world/50' : ''}`}>
              <span className="mb-0.5 block text-[11px] uppercase tracking-[0.14em] text-mute">{m.authorName}{m.visibility === 'private' ? ' · privado' : ''}</span>
              <span className="narr narr-i">{m.text}</span>
              <ChatImage m={m} />
            </p>
          );
        })}
        <div ref={end} />
        {jump}
      </article>
    );
  }

  return (
    <div className="space-y-3" aria-live="polite" aria-relevant="additions">
      {older}
      {messages.map((m) => {
        if (m.meta?.poll) return <PollCard key={m.id} p={polls.find((x) => x.id === m.meta!.poll!.id) ?? { ...m.meta.poll, votes: [], voters: 0 }} onVote={onVote} />;
        if (m.kind === 'roll') {
          const r = parseRoll(m.text);
          return (
            <div key={m.id} className="rounded-2xl border border-good/40 bg-good/5 p-3">
              <p className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-good"><IconD20 size={14} />{r.head}{r.degree && ` · ${r.degree}`}</p>
              <p className="mt-1 text-sm text-mute">{r.detail}</p>
            </div>
          );
        }
        if (m.role === 'system') return <div key={m.id} className="rounded-2xl border border-dashed border-line p-3 text-center text-xs italic text-mute">{m.text}</div>;
        const narrator = m.role === 'narrator';
        return (
          <div key={m.id} id={`msg-${m.id}`} className={`msg-cv${enter(m)} rounded-2xl border p-4 ${narrator ? 'border-world/40 bg-world/5' : m.authorId === meId ? 'ml-8 border-white/20' : 'mr-8 border-line'}`}>
            <p className="mb-1.5 flex items-center justify-between text-[11px] uppercase tracking-[0.14em] text-mute">
              <span>{narrator ? 'Director' : m.authorName}{m.visibility === 'private' ? ' · privado' : ''}</span>
              {narrator ? tools(m) : null}
            </p>
            <p className={narrator ? 'narr' : 'text-[15px]'}>{narrator ? <FollowText id={m.id} text={m.text} /> : m.text}</p>
            <ChatImage m={m} />
            {narrator && feel(m)}
            {chips(m)}
          </div>
        );
      })}
      <div ref={end} />
      {jump}
    </div>
  );
}

const Memo = memo(ChatLogBase);

/** Memorizado: escribir, abrir un panel o ver quién teclea no vuelve a pintar todo el relato. */
export function ChatLog(props: Props) {
  const messages = useSameList(props.messages) as Message[];
  const marked = useSameList([...(props.markedIds ?? [])]);
  const markedIds = useMemo(() => new Set(marked), [marked]);
  const onSpeak = useStable((m: Message) => props.onSpeak?.(m));
  const onVote = useStable((id: string, option: number) => props.onVote?.(id, option));
  const onPickAction = useStable((a: string) => props.onPickAction?.(a));
  const onMark = useStable((m: Message) => props.onMark?.(m));
  const onReact = useStable((to: string, label: string) => props.onReact?.(to, label));
  return <Memo reactions={props.reactions} onReact={props.onReact && onReact} messages={messages} meId={props.meId} mode={props.mode} polls={props.polls} markedIds={markedIds} onSpeak={props.onSpeak && onSpeak} onVote={onVote} onPickAction={onPickAction} onMark={props.onMark && onMark} />;
}
