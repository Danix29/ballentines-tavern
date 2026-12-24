import { Suspense, createElement, lazy, useState } from 'react';
import { ErrorBoundary } from '@/ui/ErrorBoundary';
import { useSwipe } from '@/ui/useSwipe';
import type { SessionSnapshot } from './backend';
import { TRAITS, TRAIT_LABEL, type Character, type Clock, type RollRecord, type WorldEntity } from '@/core/schemas/state';
import { DEGREE_LABEL } from '@/core/rules/d20';
import { AutoTextarea, Meter, Modal } from '@/ui/kit';
import { IconClock, IconFlame, IconKey, IconLock, IconTrash } from '@/ui/icons';
import { saveAndShare, saveAndShareBase64 } from '@/services/storage/files';
import { SETTINGS } from '@/core/templates';
import { PortraitButton } from '@/features/media/PortraitButton';
import type { PlayerInfo } from './backend';

export function Compass({ x, y }: { x: number; y: number }) {
  return (
    <div className="relative mx-auto h-32 w-32 rounded-xl border border-line" role="img" aria-label={`Brújula moral x ${x}, y ${y}`}>
      <div className="absolute inset-x-0 top-1/2 h-px bg-line" />
      <div className="absolute inset-y-0 left-1/2 w-px bg-line" />
      <span className="absolute left-1 top-1/2 -translate-y-1/2 text-[9px] text-mute">Compasión</span>
      <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[9px] text-mute">Pragmático</span>
      <span className="absolute left-1/2 top-0.5 -translate-x-1/2 text-[9px] text-mute">Orden</span>
      <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 text-[9px] text-mute">Libertad</span>
      <span className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent" style={{ left: `${50 + x / 2.2}%`, top: `${50 + y / 2.2}%` }} />
    </div>
  );
}

export function ClockView({ c }: { c: Clock }) {
  return (
    <div className="mb-3">
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="flex items-center gap-2"><IconClock segments={c.segments} filled={c.filled} size={22} className={c.kind === 'peligro' ? 'text-danger' : 'text-good'} />{c.name}</span>
        <span className="text-xs text-mute">{c.kind}</span>
      </div>
      <div className="flex gap-1">
        {Array.from({ length: c.segments }, (_, i) => (
          <div key={i} className={`h-4 flex-1 rounded-sm border border-line ${i < c.filled ? (c.kind === 'peligro' ? 'bg-danger' : 'bg-good') : ''}`} />
        ))}
      </div>
    </div>
  );
}

/** Concepto largo: recortado con elegancia y expandible; edición con textarea sin límite. */
function ConceptBlock({ concept, onSave }: { concept: string; onSave?: (c: string) => void }) {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState(concept);
  const long = concept.length > 160 || concept.split('\n').length > 3;
  if (edit) {
    return (
      <div className="mb-3">
        <AutoTextarea value={draft} onChange={setDraft} />
        <div className="mt-2 flex gap-2">
          <button className="btn-primary !py-1.5 text-xs" onClick={() => { onSave?.(draft.trim()); setEdit(false); }}>Guardar</button>
          <button className="btn !py-1.5 text-xs" onClick={() => { setDraft(concept); setEdit(false); }}>Cancelar</button>
        </div>
      </div>
    );
  }
  return (
    <div className="mb-3 min-w-0">
      <p className={`narr break-words !text-[15px] text-mute ${open ? '' : 'line-clamp-3'}`}>{concept || 'Sin concepto todavía.'}</p>
      <div className="mt-1 flex gap-4 text-[11px] uppercase tracking-[0.14em] text-mute">
        {long && <button className="underline underline-offset-4" onClick={() => setOpen(!open)}>{open ? 'Ver menos' : 'Ver más'}</button>}
        {onSave && <button className="underline underline-offset-4" onClick={() => { setDraft(concept); setEdit(true); }}>Editar</button>}
      </div>
    </div>
  );
}

function EditableList({ title, items, onChange, placeholder }: { title: string; items: string[]; onChange?: (v: string[]) => void; placeholder: string }) {
  const [draft, setDraft] = useState('');
  if (!items.length && !onChange) return null;
  return (
    <>
      <h4 className="label mt-4">{title}</h4>
      {items.map((x, i) => (
        <p key={i} className="mb-1 flex items-start justify-between gap-2 break-words text-sm"><span>{x}</span>{onChange && <button className="shrink-0 text-mute" aria-label="Quitar" onClick={() => onChange(items.filter((_, k) => k !== i))}><IconTrash size={14} /></button>}</p>
      ))}
      {onChange && <div className="mt-1 flex gap-2"><input className="input !py-2 text-sm" value={draft} placeholder={placeholder} onChange={(e) => setDraft(e.target.value)} /><button className="btn !px-3 !py-2 text-xs" disabled={!draft.trim()} onClick={() => { onChange([...items, draft.trim()]); setDraft(''); }}>Añadir</button></div>}
    </>
  );
}

const PRIVACY_LABEL = { backstory: 'Trasfondo', dilemmas: 'Dilemas', bonds: 'Vínculos', compass: 'Brújula moral' } as const;

export function SheetView({ ch, onEditConcept, onUpdate, accent, onOpenSettings, settingName }: { ch: Character; onEditConcept?: (c: string) => void; onUpdate?: (c: Character) => void; accent?: string; onOpenSettings?: () => void; settingName?: string }) {
  const [msg, setMsg] = useState('');
  return (
    <div>
      <div className="mb-3 flex items-center gap-3">
        <PortraitButton character={ch} onOpenSettings={onOpenSettings} settingName={settingName} />
        <div className="min-w-0">
          <h3 className="display break-words text-3xl leading-tight">{ch.name}</h3>
          {ch.titles.length > 0 && <p className="text-xs text-world">{ch.titles.join(' · ')}</p>}
        </div>
      </div>
      <ConceptBlock concept={ch.concept} onSave={onEditConcept} />
      <div className="mb-3 grid grid-cols-5 gap-1 text-center">
        {TRAITS.map((k) => (
          <div key={k} className="rounded-lg border border-line py-1">
            <p className="text-lg font-bold">{(ch.traits[k] ?? 0) > 0 ? `+${ch.traits[k]}` : ch.traits[k]}</p>
            <p className="text-[10px] text-mute">{TRAIT_LABEL[k]}</p>
          </div>
        ))}
      </div>
      <Meter value={ch.stress} label="Estrés" color={ch.stress >= 8 ? 'bg-danger' : 'bg-accent'} />
      <p className="mb-3 mt-1 flex items-center gap-1 text-xs text-mute">Determinación {Array.from({ length: 5 }, (_, i) => <IconFlame key={i} size={14} className={i < ch.determination ? 'text-world' : 'opacity-30'} />)}{ch.stress >= 8 ? <span className="ml-2 text-danger">En crisis</span> : ch.stress === 0 ? <span className="ml-2">Lucidez</span> : null}</p>
      {ch.quirks.map((q) => (
        <p key={q.id} className="mb-1 text-sm"><span className={`mr-1 text-[10px] uppercase tracking-[0.14em] ${q.kind === 'virtud' ? 'text-good' : 'text-danger'}`}>{q.kind}</span><b className="font-medium">{q.name}</b> <span className="text-mute">— {q.description}</span></p>
      ))}
      <h4 className="label mt-4">Brújula moral</h4>
      <Compass x={ch.compass.x} y={ch.compass.y} />
      <h4 className="label mt-4">Vínculos</h4>
      {ch.bonds.length === 0 && <p className="text-sm text-mute">Aún sin vínculos.</p>}
      {ch.bonds.map((b) => (
        <div key={b.npcId} className="card mb-2 !p-3">
          <p className="mb-1 text-sm font-medium">{b.name} <span className="text-xs text-mute">({b.role})</span></p>
          <Meter value={b.trust} label="Confianza" color="bg-good" />
          <Meter value={b.affection} label="Afecto" />
          <Meter value={b.fear} label="Temor" color="bg-danger" />
        </div>
      ))}
      {ch.backstory && <><h4 className="label mt-4">Trasfondo</h4><p className="narr !text-sm">{ch.backstory}</p></>}
      {ch.secret && <><h4 className="label mt-4 flex items-center gap-1.5"><IconLock size={12} />Secreto (solo tú)</h4><p className="narr !text-sm">{ch.secret}</p></>}
      <EditableList title="Cicatrices y traumas" items={ch.scars} placeholder="Una cicatriz o un trauma…" onChange={onUpdate && ((v) => onUpdate({ ...ch, scars: v }))} />
      <EditableList title="Hitos" items={ch.milestones} placeholder="Un hito narrativo…" onChange={onUpdate && ((v) => onUpdate({ ...ch, milestones: v }))} />
      {onUpdate && (
        <>
          <h4 className="label mt-4">Privacidad frente a la mesa</h4>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(PRIVACY_LABEL) as (keyof typeof PRIVACY_LABEL)[]).map((k) => <button key={k} className={`chip ${ch.privacy?.[k] ? 'chip-on' : ''}`} onClick={() => onUpdate({ ...ch, privacy: { ...ch.privacy, [k]: !ch.privacy?.[k] } })}>{ch.privacy?.[k] ? 'Oculto' : 'Visible'}: {PRIVACY_LABEL[k]}</button>)}
          </div>
          <p className="mt-1 text-[11px] text-mute">Lo oculto solo lo ves tú; el resto de la mesa no lo recibe.</p>
        </>
      )}
      <div className="mt-4 flex gap-2">
        <button className="btn flex-1 !py-2 text-xs" onClick={() => void import('@/features/share/characterCard').then((m) => m.renderCharacterCard(ch, accent)).then((b64) => saveAndShareBase64(`${ch.name}.png`, b64)).then(() => setMsg('Tarjeta lista.')).catch((e: Error) => setMsg(e.message))}>Tarjeta PNG</button>
        <button className="btn flex-1 !py-2 text-xs" onClick={() => void import('@/features/share/json').then((m) => saveAndShare(`${ch.name}.json`, m.exportCharacter(ch))).then(() => setMsg('Personaje exportado.')).catch((e: Error) => setMsg(e.message))}>Exportar JSON</button>
      </div>
      {msg && <p className="mt-2 text-xs text-mute">{msg}</p>}
    </div>
  );
}

export function LoreView({ entities }: { entities: WorldEntity[] }) {
  if (!entities.length) return <p className="text-sm text-mute">El Lorebook se irá llenando solo con la historia.</p>;
  return <>{entities.map((e) => <p key={e.id} className="mb-2 text-sm"><span className="chip mr-2">{e.kind}</span><b>{e.name}</b><span className="block text-mute">{e.summary}</span></p>)}</>;
}

export function RollsView({ rolls }: { rolls: RollRecord[] }) {
  if (!rolls.length) return <p className="text-sm text-mute">Aún no hay tiradas.</p>;
  return (
    <>
      {[...rolls].reverse().map((r) => (
        <p key={r.id} className="mb-2 border-b border-line pb-2 text-sm">
          <b>{r.playerName}</b> · {r.formula} {r.trait ? `(${TRAIT_LABEL[r.trait]})` : ''} → [{r.dice.join(', ')}] = <b>{r.total}</b>{' '}
          {r.degree && <span className="text-accent">{DEGREE_LABEL[r.degree]}</span>}
          {r.reason && <span className="block text-xs text-mute">{r.reason}</span>}
        </p>
      ))}
    </>
  );
}

export function PlayersView({ players, meId }: { players: PlayerInfo[]; meId: string }) {
  return (
    <>
      {players.map((p) => (
        <p key={p.id} className="mb-1 text-sm">
          {p.nickname}{p.id === meId ? ' (tú)' : ''} <span className="chip ml-1">{p.role}</span> {p.hasKey ? <IconKey size={14} className="inline text-world" /> : <span className="text-xs text-mute">sin clave</span>}
        </p>
      ))}
    </>
  );
}

const TABS = ['Ficha', 'Evolución', 'Diario', 'Mundo', 'Relojes', 'Lore', 'Línea', 'Mapa', 'Tiradas', 'Contexto', 'Crónica', 'Mesa'] as const;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyC = React.ComponentType<any>;
// eslint-disable-next-line @typescript-eslint/consistent-type-imports
type P2 = typeof import('./panels2');
const lz = (k: keyof P2) => lazy(async () => ({ default: (await import('./panels2'))[k] as unknown as AnyC }));
const Evolution = lz('EvolutionView');
const Journal = lz('JournalView');
const WorldV = lz('WorldView');
const ContextV = lz('ContextView');
const Timeline = lz('TimelineView');
const MapV = lz('MapView');
const ExportV = lz('ExportView');

export interface PanelProps {
  onClose: () => void;
  onOpenSettings?: () => void;
  snap: SessionSnapshot;
  ch?: Character;
  meId: string;
  accent?: string;
  tokens: number;
  initialTab?: (typeof TABS)[number];
  extra?: React.ReactNode;
  canEdit: boolean;
  onEditConcept?: (c: string) => void;
  onUpdateCharacter: (c: Character) => void;
  onResolveThread: (e: WorldEntity) => void;
  onAddPromise: (name: string) => void;
  onWriteJournal?: () => Promise<void>;
}

export function PanelBody(p: PanelProps & { tab: (typeof TABS)[number] }) {
  const { snap, ch, tab } = p;
  const A = (C: AnyC, props: object) => <Suspense fallback={<p className="text-sm text-mute">Cargando…</p>}>{createElement(C, props)}</Suspense>;
  return (
    <ErrorBoundary compact label={`panel ${tab}`}>
      {tab === 'Ficha' && (ch ? <SheetView ch={ch} accent={p.accent} onOpenSettings={p.onOpenSettings} settingName={SETTINGS.find((t) => t.id === p.snap.config.settingId)?.worldName} onEditConcept={p.onEditConcept} onUpdate={p.canEdit ? p.onUpdateCharacter : undefined} /> : <p className="text-sm text-mute">Sin personaje.</p>)}
      {tab === 'Evolución' && (ch ? A(Evolution, { messages: snap.messages, ch }) : null)}
      {tab === 'Diario' && (ch ? A(Journal, { campaignId: snap.campaignId, ch, onWrite: p.canEdit ? p.onWriteJournal : undefined }) : null)}
      {tab === 'Mundo' && A(WorldV, { snap, onResolve: p.onResolveThread, onPromise: p.onAddPromise })}
      {tab === 'Relojes' && (snap.clocks.length ? snap.clocks.map((c) => <ClockView key={c.id} c={c} />) : <p className="text-sm text-mute">Sin relojes activos.</p>)}
      {tab === 'Lore' && <LoreView entities={snap.entities} />}
      {tab === 'Línea' && A(Timeline, { messages: snap.messages })}
      {tab === 'Mapa' && A(MapV, { campaignId: snap.campaignId, places: snap.entities.filter((e) => e.kind === 'lugar') })}
      {tab === 'Tiradas' && <RollsView rolls={snap.rolls} />}
      {tab === 'Contexto' && A(ContextV, { tokens: p.tokens })}
      {tab === 'Crónica' && A(ExportV, { title: snap.config.title, premise: snap.config.premise, messages: snap.messages })}
      {tab === 'Mesa' && <><PlayersView players={snap.players} meId={p.meId} />{p.extra}</>}
    </ErrorBoundary>
  );
}

/** Panel de campaña: cajón inferior en móvil; columna fija en tabletas (ver SessionScreen). */
export function SidePanel(p: PanelProps) {
  const [tab, setTab] = useState<(typeof TABS)[number]>(p.initialTab ?? 'Ficha');
  const order = TABS as readonly (typeof TABS)[number][];
  const swipe = useSwipe((dir) => setTab(order[Math.max(0, Math.min(order.length - 1, order.indexOf(tab) + (dir === 'left' ? 1 : -1)))] as (typeof TABS)[number]));
  return (
    <Modal title="Panel de campaña" onClose={p.onClose}>
      <div className="mb-3 flex gap-1 overflow-x-auto no-scrollbar">
        {TABS.map((t) => <button key={t} aria-pressed={tab === t} className={`chip whitespace-nowrap ${tab === t ? 'chip-on' : ''}`} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      <div {...swipe}><PanelBody {...p} tab={tab} /></div>
    </Modal>
  );
}

export { TABS as PANEL_TABS };
