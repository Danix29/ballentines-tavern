import { useState } from 'react';
import { EMPTY_COMBAT, type Combat } from '@/core/initiative';
import { EMPTY_MAP, addToken, cell, fogAll, moveToken, toggleFog, tokenAt, type Tactical } from '@/core/tactics';
import { loadJson, saveJson } from '@/services/storage/prefs';
import { Modal } from '@/ui/kit';
import { ShareRow } from './ShareRow';
import type { ActionCtx } from './types';

export const mapKey = (campaignId: string) => `bt.map.${campaignId}`;

export function TacticalGrid({ map, picked, onCell, reveal }: { map: Tactical; picked?: string | null; onCell?: (x: number, y: number) => void; reveal?: boolean }) {
  return (
    <div className="grid gap-px overflow-hidden rounded-xl border border-line bg-line" style={{ gridTemplateColumns: `repeat(${map.w}, 1fr)` }}>
      {Array.from({ length: map.w * map.h }, (_, i) => {
        const x = i % map.w;
        const y = Math.floor(i / map.w);
        const fog = map.fog.includes(cell(x, y));
        const t = fog && !reveal ? undefined : tokenAt(map, x, y);
        return (
          <button key={i} type="button" disabled={!onCell} aria-label={`Casilla ${x + 1}, ${y + 1}${t ? `: ${t.name}` : ''}${fog ? ' (niebla)' : ''}`} onClick={() => onCell?.(x, y)} className={`flex aspect-square items-center justify-center text-[11px] ${fog ? (reveal ? 'bg-fg/20' : 'bg-fg/30') : 'bg-bg'}`}>
            {t && <span className={`flex h-[85%] w-[85%] items-center justify-center rounded-full border ${t.foe ? 'border-danger text-danger' : 'border-world text-world'} ${picked === t.id ? 'bg-world/30' : ''}`}>{t.name.slice(0, 3)}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function MapModal({ ctx }: { ctx: ActionCtx }) {
  const key = mapKey(ctx.snap.campaignId);
  const [map, setMap] = useState<Tactical>(() => loadJson(key, EMPTY_MAP));
  const [picked, setPicked] = useState<string | null>(null);
  const [fogging, setFogging] = useState(false);
  const commit = (m: Tactical) => { setMap(m); saveJson(key, m); };
  const combat = loadJson<Combat>(`bt.combat.${ctx.snap.campaignId}`, EMPTY_COMBAT);
  const heroes = new Set(ctx.snap.characters.map((c) => c.name));
  const pending = [...ctx.snap.characters.map((c) => ({ id: c.id, name: c.name, foe: false })), ...combat.fighters.filter((f) => !heroes.has(f.name)).map((f) => ({ id: f.id, name: f.name, foe: true }))].filter((t) => !map.tokens.some((x) => x.id === t.id));
  const tap = (x: number, y: number) => {
    if (fogging) return commit(toggleFog(map, x, y));
    const t = tokenAt(map, x, y);
    if (t) return setPicked(picked === t.id ? null : t.id);
    if (picked) { commit(moveToken(map, picked, x, y)); setPicked(null); }
  };
  return (
    <Modal title="Mapa táctico" onClose={ctx.close}>
      <p className="mb-2 text-xs text-mute">{fogging ? 'Toca casillas para cubrirlas o descubrirlas.' : picked ? 'Toca la casilla de destino.' : 'Toca una ficha para moverla.'}</p>
      <TacticalGrid map={map} picked={picked} onCell={tap} reveal={ctx.canConfig} />
      <div className="mt-3 flex flex-wrap gap-2">
        <button className={`chip ${fogging ? 'chip-on' : ''}`} aria-pressed={fogging} onClick={() => { setFogging(!fogging); setPicked(null); }}>Niebla</button>
        {fogging && <><button className="chip" onClick={() => commit(fogAll(map, true))}>Cubrir todo</button><button className="chip" onClick={() => commit(fogAll(map, false))}>Descubrir todo</button></>}
        {picked && <button className="chip" onClick={() => { commit({ ...map, tokens: map.tokens.filter((t) => t.id !== picked) }); setPicked(null); }}>Quitar ficha</button>}
        {pending.map((t) => <button key={t.id} className="chip border-dashed" onClick={() => commit(addToken(map, t.id, t.name, t.foe))}>+ {t.name}</button>)}
      </div>
      <ShareRow ctx={ctx} name="mapa" data={map} onLoad={(d) => commit({ ...EMPTY_MAP, ...(d as Tactical) })} />
    </Modal>
  );
}
