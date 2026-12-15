import { useState } from 'react';
import { TRAITS, TRAIT_LABEL, type Character, type Clock, type RollRecord, type WorldEntity } from '@/core/schemas/state';
import { DEGREE_LABEL } from '@/core/rules/d20';
import { Meter, Modal } from '@/ui/kit';
import { IconClock, IconFlame, IconKey, IconLock } from '@/ui/icons';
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

export function SheetView({ ch }: { ch: Character }) {
  return (
    <div>
      <div className="mb-3 flex items-center gap-3">
        <PortraitButton character={ch} />
        <div>
          <h3 className="text-lg font-semibold">{ch.name}</h3>
          <p className="text-sm text-mute">{ch.concept}</p>
          {ch.titles.length > 0 && <p className="text-xs text-accent">{ch.titles.join(' · ')}</p>}
        </div>
      </div>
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
      {ch.scars.length > 0 && <><h4 className="label mt-4">Cicatrices</h4>{ch.scars.map((s) => <p key={s} className="text-sm">• {s}</p>)}</>}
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

const TABS = ['Ficha', 'Relojes', 'Lore', 'Tiradas', 'Mesa'] as const;
export function SidePanel({ onClose, ch, clocks, entities, rolls, players, meId, extra }: { onClose: () => void; ch?: Character; clocks: Clock[]; entities: WorldEntity[]; rolls: RollRecord[]; players: PlayerInfo[]; meId: string; extra?: React.ReactNode }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Ficha');
  return (
    <Modal title="Panel de campaña" onClose={onClose}>
      <div className="mb-3 flex gap-1 overflow-x-auto">
        {TABS.map((t) => <button key={t} className={`chip whitespace-nowrap ${tab === t ? 'chip-on' : ''}`} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      {tab === 'Ficha' && (ch ? <SheetView ch={ch} /> : <p className="text-sm text-mute">Sin personaje.</p>)}
      {tab === 'Relojes' && (clocks.length ? clocks.map((c) => <ClockView key={c.id} c={c} />) : <p className="text-sm text-mute">Sin relojes activos.</p>)}
      {tab === 'Lore' && <LoreView entities={entities} />}
      {tab === 'Tiradas' && <RollsView rolls={rolls} />}
      {tab === 'Mesa' && <><PlayersView players={players} meId={meId} />{extra}</>}
    </Modal>
  );
}
