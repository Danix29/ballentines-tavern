import { useEffect, useState } from 'react';
import { bondGraph } from '@/core/bondGraph';
import { sheetLines, textPdf } from '@/core/pdf';
import { MAX_LEVEL, TALENTS, canLearn, hasTalent, levelOf, levelUp } from '@/core/progress';
import { TRAITS, TRAIT_LABEL, type Character } from '@/core/schemas/state';
import { characterLog } from '@/services/characterLog';
import { FRAME_CLASS, framingOf, framingStyle, saveFraming, type Framing } from '@/services/portraitFrame';
import { saveAndShareBase64 } from '@/services/storage/files';
import { cachedImage } from '@/features/media/portrait';
import { AutoTextarea } from '@/ui/AutoTextarea';
import { Field, Modal } from '@/ui/kit';
import type { ActionCtx } from './types';

/** Selector de personaje propio; en mesas online solo se edita el tuyo. */
function useHero(ctx: ActionCtx) {
  const mine = ctx.remote ? ctx.snap.characters.filter((c) => c.ownerId === ctx.me.id) : ctx.snap.characters;
  const [id, setId] = useState(ctx.active?.id ?? mine[0]?.id ?? '');
  const hero = mine.find((c) => c.id === id) ?? mine[0];
  const picker = mine.length > 1 && <div className="mb-3 flex flex-wrap gap-2">{mine.map((c) => <button key={c.id} className={`chip ${c.id === hero?.id ? 'chip-on' : ''}`} aria-pressed={c.id === hero?.id} onClick={() => setId(c.id)}>{c.name}</button>)}</div>;
  return { hero, picker };
}
const None = ({ ctx, title }: { ctx: ActionCtx; title: string }) => <Modal title={title} onClose={ctx.close}><p className="text-sm text-mute">No tienes personaje en esta campaña.</p></Modal>;

function SheetForm({ hero, ctx }: { hero: Character; ctx: ActionCtx }) {
  const [d, setD] = useState(hero);
  const [msg, setMsg] = useState('');
  const num = (v: string, min: number, max: number) => Math.max(min, Math.min(max, Math.trunc(Number(v)) || 0));
  const save = () => {
    if (!d.name.trim()) return setMsg('El nombre no puede quedar vacío.');
    void ctx.updateCharacter({ ...hero, name: d.name.trim(), concept: d.concept, backstory: d.backstory, traits: d.traits, stress: d.stress, determination: d.determination }).then(() => setMsg('Ficha guardada.')).catch((e: Error) => setMsg(e.message));
  };
  const pdf = () => void saveAndShareBase64(`${hero.name}.pdf`, btoa(textPdf(hero.name, sheetLines(hero))), 'application/pdf').catch((e: Error) => setMsg(e.message));
  return (
    <>
      <Field label="Nombre"><input className="input" value={d.name} maxLength={60} onChange={(e) => setD({ ...d, name: e.target.value })} /></Field>
      <Field label="Concepto"><AutoTextarea value={d.concept} onChange={(v) => setD({ ...d, concept: v })} /></Field>
      <div className="mb-3 grid grid-cols-5 gap-2">
        {TRAITS.map((t) => <label key={t} className="text-center text-[11px] text-mute">{TRAIT_LABEL[t]}<input className="input !px-1 text-center" type="number" min={-1} max={4} value={d.traits[t] ?? 0} onChange={(e) => setD({ ...d, traits: { ...d.traits, [t]: num(e.target.value, -1, 4) } })} /></label>)}
      </div>
      <div className="mb-3 grid grid-cols-2 gap-2">
        <Field label="Estrés (0-10)"><input className="input" type="number" value={d.stress} onChange={(e) => setD({ ...d, stress: num(e.target.value, 0, 10) })} /></Field>
        <Field label="Determinación (0-5)"><input className="input" type="number" value={d.determination} onChange={(e) => setD({ ...d, determination: num(e.target.value, 0, 5) })} /></Field>
      </div>
      <Field label="Trasfondo"><AutoTextarea value={d.backstory} onChange={(v) => setD({ ...d, backstory: v })} /></Field>
      <div className="flex gap-2"><button className="btn-primary flex-1" onClick={save}>Guardar</button><button className="btn" onClick={pdf}>Exportar PDF</button></div>
      {msg && <p className="mt-2 text-xs text-mute" role="status">{msg}</p>}
    </>
  );
}

export function SheetModal({ ctx }: { ctx: ActionCtx }) {
  const { hero, picker } = useHero(ctx);
  if (!hero) return <None ctx={ctx} title="Editar ficha" />;
  return <Modal title="Editar ficha" onClose={ctx.close}>{picker}<SheetForm key={hero.id} hero={hero} ctx={ctx} /></Modal>;
}

export function LevelModal({ ctx }: { ctx: ActionCtx }) {
  const { hero, picker } = useHero(ctx);
  const [msg, setMsg] = useState('');
  if (!hero) return <None ctx={ctx} title="Subir de nivel" />;
  const level = levelOf(hero);
  const apply = (next: Character) => {
    if (next !== hero) void ctx.updateCharacter(next).then(() => setMsg(`${hero.name} sube a nivel ${levelOf(next)}.`)).catch((e: Error) => setMsg(e.message));
  };
  const full = level >= MAX_LEVEL;
  return (
    <Modal title={`${hero.name} · nivel ${level}`} onClose={ctx.close}>
      {picker}
      <p className="mb-3 text-sm text-mute">{full ? 'Ha llegado al nivel máximo.' : 'Elige una sola cosa: un rasgo o un talento. Los talentos se abren en orden dentro de su rama.'}</p>
      <p className="label">Mejorar un rasgo</p>
      <div className="mb-4 flex flex-wrap gap-2">{TRAITS.map((t) => <button key={t} className="chip" disabled={full || (hero.traits[t] ?? 0) >= 4} onClick={() => apply(levelUp(hero, { trait: t }))}>{TRAIT_LABEL[t]} {hero.traits[t] ?? 0}</button>)}</div>
      {(['Acero', 'Sombra', 'Voz'] as const).map((b) => (
        <section key={b} className="mb-3">
          <p className="label">Rama de {b}</p>
          {TALENTS.filter((t) => t.branch === b).map((t) => (
            <button key={t.id} className={`card mb-1 block w-full !p-3 text-left ${hasTalent(hero, t) ? '!border-world/60' : ''}`} disabled={full || !canLearn(hero, t)} onClick={() => apply(levelUp(hero, { talent: t.id }))}>
              <span className="block text-sm">{t.name}{hasTalent(hero, t) ? ' · aprendido' : canLearn(hero, t) ? '' : ' · bloqueado'}</span><span className="text-xs text-mute">{t.text}</span>
            </button>
          ))}
        </section>
      ))}
      {msg && <p className="text-xs text-mute" role="status">{msg}</p>}
    </Modal>
  );
}

export function CompanionModal({ ctx }: { ctx: ActionCtx }) {
  const [name, setName] = useState('');
  const [what, setWhat] = useState('');
  const [msg, setMsg] = useState('');
  const list = ctx.snap.entities.filter((e) => e.active && e.summary.startsWith('Compañero de '));
  const owner = ctx.active?.name ?? ctx.me.name;
  const add = () => void ctx.saveEntity({ id: crypto.randomUUID(), kind: 'npc', name: name.trim(), summary: `Compañero de ${owner}: ${what.trim() || 'siempre cerca'}`, active: true }).then(() => { setName(''); setWhat(''); }).catch((e: Error) => setMsg(e.message));
  return (
    <Modal title="Compañeros y mascotas" onClose={ctx.close}>
      <p className="mb-3 text-xs text-mute">El Director los conoce y los tiene en cuenta en la escena.</p>
      {list.map((e) => <div key={e.id} className="card mb-2 flex items-center gap-2 !p-3"><span className="min-w-0 flex-1"><span className="block text-sm">{e.name}</span><span className="text-xs text-mute">{e.summary}</span></span><button className="chip" onClick={() => void ctx.saveEntity({ ...e, active: false }).catch((x: Error) => setMsg(x.message))}>Despedir</button></div>)}
      <Field label="Nombre"><input className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Brasa" /></Field>
      <Field label="Qué es y cómo es"><input className="input" value={what} maxLength={160} onChange={(e) => setWhat(e.target.value)} placeholder="una zorra que desconfía de los nobles" /></Field>
      <button className="btn-primary w-full" disabled={!name.trim()} onClick={add}>Sumar al grupo</button>
      {msg && <p className="mt-2 text-xs text-mute" role="status">{msg}</p>}
    </Modal>
  );
}

export function BondsModal({ ctx }: { ctx: ActionCtx }) {
  const { nodes, links } = bondGraph(ctx.snap.characters.filter((c) => !ctx.remote || c.ownerId === ctx.me.id || !c.privacy.bonds));
  const at = (id: string) => nodes.find((n) => n.id === id)!;
  return (
    <Modal title="Red de vínculos" onClose={ctx.close}>
      {!links.length ? <p className="narr narr-i text-mute">Aún no hay vínculos: surgirán al jugar.</p> : (
        <svg viewBox="-8 -4 116 112" className="w-full" role="img" aria-label={links.map((l) => `${at(l.from).label} con ${at(l.to).label}`).join('; ')}>
          {links.map((l, i) => <line key={i} x1={at(l.from).x} y1={at(l.from).y} x2={at(l.to).x} y2={at(l.to).y} strokeWidth={0.4 + Math.min(1.4, Math.abs(l.warmth) / 10)} className={l.warmth >= 5 ? 'stroke-good' : l.warmth < 0 ? 'stroke-danger' : 'stroke-line'} />)}
          {nodes.map((n) => <g key={n.id}><circle cx={n.x} cy={n.y} r={n.hero ? 3.4 : 2.2} className={n.hero ? 'fill-world' : 'fill-mute'} /><text x={n.x} y={n.y + 7} textAnchor="middle" fontSize="4" className="fill-fg">{n.label.slice(0, 16)}</text></g>)}
        </svg>
      )}
      <p className="text-xs text-mute">Verde: cercanía. Rojo: temor. El grosor es la intensidad.</p>
    </Modal>
  );
}

export function HistoryModal({ ctx }: { ctx: ActionCtx }) {
  const { hero, picker } = useHero(ctx);
  if (!hero) return <None ctx={ctx} title="Historial de la ficha" />;
  const log = characterLog(hero.id);
  return (
    <Modal title="Historial de la ficha" onClose={ctx.close}>
      {picker}
      {!log.length && <p className="narr narr-i text-mute">Sin cambios registrados todavía en este dispositivo.</p>}
      {log.map((e, i) => <div key={i} className="card mb-2 !p-3"><p className="label">{new Date(e.at).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' })}</p>{e.lines.map((l, j) => <p key={j} className="text-sm">{l}</p>)}</div>)}
    </Modal>
  );
}

function FrameForm({ hero }: { hero: Character }) {
  const [f, setF] = useState<Framing>(() => framingOf(hero.id));
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    void cachedImage(`portrait:${hero.id}`).then((s) => setSrc(s ?? '')).catch(() => setSrc(''));
  }, [hero.id]);
  const set = (p: Partial<Framing>) => { const n = { ...f, ...p }; setF(n); saveFraming(hero.id, n); };
  if (src === '') return <p className="text-sm text-mute">Genera antes un retrato desde la ficha.</p>;
  const slider = (label: string, key: 'zoom' | 'x' | 'y', min: number, max: number, step: number) => <label className="mb-2 block text-xs text-mute">{label}<input type="range" className="w-full" min={min} max={max} step={step} value={f[key]} onChange={(e) => set({ [key]: Number(e.target.value) })} /></label>;
  return (
    <>
      <div className={`mx-auto mb-4 h-48 w-48 overflow-hidden rounded-xl ${FRAME_CLASS[f.frame]}`}>{src && <img src={src} alt={`Retrato de ${hero.name}`} className="h-full w-full object-cover" style={framingStyle(f)} />}</div>
      {slider('Acercar', 'zoom', 1, 3, 0.05)}{slider('Horizontal', 'x', 0, 100, 1)}{slider('Vertical', 'y', 0, 100, 1)}
      <div className="flex gap-2">{(['ninguno', 'fino', 'dorado', 'sello'] as const).map((n) => <button key={n} className={`chip flex-1 capitalize ${f.frame === n ? 'chip-on' : ''}`} aria-pressed={f.frame === n} onClick={() => set({ frame: n })}>{n}</button>)}</div>
    </>
  );
}
export function FrameModal({ ctx }: { ctx: ActionCtx }) {
  const { hero, picker } = useHero(ctx);
  if (!hero) return <None ctx={ctx} title="Encuadrar retrato" />;
  return <Modal title="Encuadrar retrato" onClose={ctx.close}>{picker}<FrameForm key={hero.id} hero={hero} /></Modal>;
}
