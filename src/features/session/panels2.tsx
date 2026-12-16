import { useEffect, useState } from 'react';
import { buildEvolution, buildTimeline, computeReputation, computeWorldClock, formatWorldClock, type TimelineKind } from '@/core/derive';
import { estimateTokens } from '@/core/memory/memory';
import type { Character, Message, WorldEntity } from '@/core/schemas/state';
import type { SessionSnapshot } from './backend';
import { chronicleHtml, chronicleMarkdown } from '@/features/share/chronicle';
import { db, type JournalEntry, type MapRow } from '@/services/storage/db';
import { saveAndShare } from '@/services/storage/files';
import { useRuntime } from '@/store/runtime';
import { Meter } from '@/ui/kit';

const KIND_LABEL: Record<string, string> = { cicatriz: 'Cicatriz', hito: 'Hito', titulo: 'Título', reputacion: 'Reputación' };

export function EvolutionView({ messages, ch }: { messages: Message[]; ch: Character }) {
  const evo = buildEvolution(messages, ch.name);
  return evo.length === 0 ? <p className="text-sm text-mute">La línea evolutiva de {ch.name} se irá escribiendo capítulo a capítulo.</p> : (
    <ol className="border-l border-line pl-4">
      {evo.map((c) => (
        <li key={c.chapter} className="mb-4">
          <p className="label !mb-1">Capítulo {c.chapter}</p>
          {c.summary && <p className="narr !text-[15px] text-mute">{c.summary}</p>}
          {c.items.map((i, k) => <p key={k} className="mt-1 text-sm"><span className="mr-1 text-[10px] uppercase tracking-[0.14em] text-world">{KIND_LABEL[i.kind]}</span>{i.text}</p>)}
        </li>
      ))}
    </ol>
  );
}

export function JournalView({ campaignId, ch, onWrite }: { campaignId: string; ch: Character; onWrite?: () => Promise<void> }) {
  const [rows, setRows] = useState<JournalEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const load = () => void db.journal.where('campaignId').equals(campaignId).filter((j) => j.characterId === ch.id).toArray().then((r) => setRows(r.sort((a, b) => b.chapter - a.chapter)));
  useEffect(load, [campaignId, ch.id]);
  return (
    <>
      {rows.length === 0 && <p className="text-sm text-mute">El diario se escribe solo al cerrar cada capítulo.</p>}
      {rows.map((j) => <article key={j.id} className="mb-4"><p className="label !mb-1">Capítulo {j.chapter}</p><p className="narr narr-i">{j.text}</p></article>)}
      {onWrite && <button className="btn mt-2 w-full" disabled={busy} onClick={() => { setBusy(true); setErr(''); onWrite().then(load).catch((e: Error) => setErr(e.message)).finally(() => setBusy(false)); }}>{busy ? 'Escribiendo…' : 'Escribir entrada del capítulo actual'}</button>}
      {err && <p className="mt-2 text-xs text-danger">{err}</p>}
    </>
  );
}

export function WorldView({ snap, onResolve, onPromise }: { snap: SessionSnapshot; onResolve: (e: WorldEntity) => void; onPromise: (name: string) => void }) {
  const rep = Object.entries(computeReputation(snap.messages));
  const [promise, setPromise] = useState('');
  const threads = snap.entities.filter((e) => e.kind === 'hilo');
  return (
    <>
      <p className="label">Reloj del mundo</p>
      <p className="narr mb-4">{formatWorldClock(computeWorldClock(snap.messages, snap.config.worldStart))}</p>
      <p className="label">Reputación y rumores</p>
      {rep.length === 0 && <p className="mb-4 text-sm text-mute">Ninguna facción os conoce todavía.</p>}
      {rep.map(([f, r]) => (
        <div key={f} className="mb-3">
          <Meter value={r.value + 10} max={20} label={f} color={r.value < 0 ? 'bg-danger' : 'bg-world'} />
          {r.rumors.slice(-2).map((x, i) => <p key={i} className="mt-1 text-xs italic text-mute">«{x}»</p>)}
        </div>
      ))}
      <p className="label mt-4">Hilos sueltos y promesas</p>
      {threads.length === 0 && <p className="mb-2 text-sm text-mute">Sin hilos abiertos.</p>}
      {threads.map((t) => (
        <div key={t.id} className={`mb-2 flex items-start justify-between gap-2 text-sm ${t.active ? '' : 'opacity-50'}`}>
          <span><b className="font-medium">{t.name}</b><span className="block text-mute">{t.summary}</span></span>
          {t.active && <button className="chip shrink-0" onClick={() => onResolve(t)}>Resolver</button>}
        </div>
      ))}
      <div className="mt-2 flex gap-2"><input className="input !py-2" value={promise} onChange={(e) => setPromise(e.target.value)} placeholder="Anotar una promesa" /><button className="btn-primary" disabled={!promise.trim()} onClick={() => { onPromise(promise.trim()); setPromise(''); }}>Anotar</button></div>
    </>
  );
}

export function ContextView({ tokens, window: win = 32000 }: { tokens: number; window?: number }) {
  const used = useRuntime((s) => s.tokensIn + s.tokensOut);
  const calls = useRuntime((s) => s.calls);
  const pct = Math.min(100, Math.round((tokens / win) * 100));
  return (
    <>
      <p className="label">Ventana de contexto activa (estimada)</p>
      <Meter value={pct} max={100} label={`${tokens.toLocaleString('es-ES')} tokens`} color={pct > 80 ? 'bg-danger' : 'bg-world'} />
      <p className="mb-4 mt-1 text-xs text-mute">Presupuesto de referencia: {win.toLocaleString('es-ES')} tokens por turno. La memoria resume lo antiguo para no desbordarlo.</p>
      <p className="label">Consumo de esta sesión</p>
      <p className="narr">{used.toLocaleString('es-ES')} tokens en {calls} llamadas.</p>
      <p className="mt-2 text-xs text-mute">Estimación a partir del recuento de uso que devuelve Gemini; la facturación real puede variar.</p>
    </>
  );
}

export function TimelineView({ messages }: { messages: Message[] }) {
  const [chapter, setChapter] = useState<number | undefined>();
  const [entity, setEntity] = useState('');
  const [kind, setKind] = useState<TimelineKind | undefined>();
  const chapters = [...new Set(messages.map((m) => m.chapter))].sort((a, b) => a - b);
  const items = buildTimeline(messages, { chapter, entity, kind });
  return (
    <>
      <div className="mb-2 flex flex-wrap gap-1.5">
        <button className={`chip ${chapter === undefined ? 'chip-on' : ''}`} onClick={() => setChapter(undefined)}>Todos</button>
        {chapters.map((c) => <button key={c} className={`chip ${chapter === c ? 'chip-on' : ''}`} onClick={() => setChapter(c)}>Cap. {c}</button>)}
      </div>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {(['escena', 'decision', 'tirada', 'resumen'] as const).map((k) => <button key={k} className={`chip ${kind === k ? 'chip-on' : ''}`} onClick={() => setKind(kind === k ? undefined : k)}>{k === 'decision' ? 'decisiones' : k === 'escena' ? 'escenas' : k === 'tirada' ? 'tiradas' : 'resúmenes'}</button>)}
      </div>
      <input className="input mb-3 !py-2" value={entity} onChange={(e) => setEntity(e.target.value)} placeholder="Filtrar por personaje, NPC o lugar" />
      {items.length === 0 && <p className="text-sm text-mute">Nada que mostrar con estos filtros.</p>}
      <ol className="border-l border-line pl-4">
        {items.map((i) => (
          <li key={i.id} className="mb-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-mute">Cap. {i.chapter} · {i.kind === 'decision' ? i.author : i.kind}</p>
            <p className="line-clamp-3 break-words text-sm">{i.text}</p>
          </li>
        ))}
      </ol>
    </>
  );
}

/** Mapa narrativo: lugares del Lorebook como nodos arrastrables y conectables; marca dónde estáis. Se guarda en el dispositivo. */
export function MapView({ campaignId, places }: { campaignId: string; places: WorldEntity[] }) {
  const [row, setRow] = useState<MapRow>({ campaignId, positions: {}, links: [] });
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => void db.maps.get(campaignId).then((r) => r && setRow(r)), [campaignId]);
  const save = (r: MapRow) => { setRow(r); void db.maps.put(r); };
  const pos = (id: string, i: number) => row.positions[id] ?? { x: 60 + (i % 3) * 110, y: 50 + Math.floor(i / 3) * 90 };
  const tap = (id: string) => {
    if (sel && sel !== id) {
      const has = row.links.some(([a, b]) => (a === sel && b === id) || (a === id && b === sel));
      save({ ...row, links: has ? row.links.filter(([a, b]) => !((a === sel && b === id) || (a === id && b === sel))) : [...row.links, [sel, id]] });
      setSel(null);
    } else setSel(sel === id ? null : id);
  };
  if (places.length === 0) return <p className="text-sm text-mute">Cuando el Director presente lugares, aparecerán aquí como nodos que podrás conectar.</p>;
  return (
    <>
      <p className="mb-2 text-xs text-mute">Toca un lugar para seleccionarlo y otro para conectarlos. Con un lugar seleccionado, pulsa «Estamos aquí» para marcar la posición actual.</p>
      <svg viewBox={`0 0 360 ${Math.max(220, Math.ceil(places.length / 3) * 90 + 40)}`} className="w-full rounded-2xl border border-line bg-black">
        {row.links.map(([a, b]) => { const ia = places.findIndex((p) => p.id === a); const ib = places.findIndex((p) => p.id === b); if (ia < 0 || ib < 0) return null; const pa = pos(a, ia); const pb = pos(b, ib); return <line key={`${a}${b}`} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} stroke="#8a8a92" strokeDasharray="4 3" />; })}
        {places.map((p, i) => { const q = pos(p.id, i); return (
          <g key={p.id} onClick={() => tap(p.id)} style={{ cursor: 'pointer' }}>
            <circle cx={q.x} cy={q.y} r="16" fill="#09090b" stroke={row.current === p.id ? 'rgb(var(--world))' : sel === p.id ? '#fff' : '#3a3a40'} strokeWidth={row.current === p.id ? 3 : 1.4} />
            <text x={q.x} y={q.y + 30} textAnchor="middle" fontSize="10" fill="#d8d8de">{p.name.length > 16 ? `${p.name.slice(0, 15)}…` : p.name}</text>
          </g>
        ); })}
      </svg>
      {sel && <button className="btn-primary mt-3 w-full" onClick={() => { save({ ...row, current: sel }); setSel(null); }}>Estamos aquí</button>}
    </>
  );
}

export function ExportView({ title, premise, messages }: { title: string; premise: string; messages: Message[] }) {
  const [msg, setMsg] = useState('');
  const slug = title.toLowerCase().replace(/[^a-z0-9áéíóúñ]+/gi, '-').slice(0, 40) || 'cronica';
  const run = (fn: () => Promise<void>) => fn().then(() => setMsg('Listo.')).catch((e: Error) => setMsg(e.message));
  const src = { title, premise, messages };
  return (
    <>
      <p className="narr mb-3 text-mute">Convierte la campaña en una crónica legible: las escenas del Director como prosa y las acciones de los jugadores como citas.</p>
      <div className="flex flex-col gap-2">
        <button className="btn" onClick={() => void run(() => saveAndShare(`${slug}.md`, chronicleMarkdown(src), 'text/markdown'))}>Exportar en Markdown</button>
        <button className="btn" onClick={() => void run(() => saveAndShare(`${slug}.html`, chronicleHtml(src), 'text/html'))}>Exportar HTML imprimible</button>
        <button className="btn" onClick={() => { const w = window.open('', '_blank'); if (w) { w.document.write(chronicleHtml(src)); w.document.close(); w.print(); } else setMsg('Tu dispositivo no permite imprimir desde aquí: exporta el HTML y ábrelo en el navegador.'); }}>Imprimir o guardar como PDF</button>
      </div>
      {msg && <p className="mt-3 text-xs text-mute">{msg}</p>}
      <p className="mt-3 text-[11px] text-mute">{estimateTokens(chronicleMarkdown(src)).toLocaleString('es-ES')} tokens aprox. de historia.</p>
    </>
  );
}
