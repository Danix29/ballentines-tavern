import { useCallback, useEffect, useRef, useState } from 'react';
import { db, type BoardNode, type BoardRow } from '@/services/storage/db';
import type { WorldEntity } from '@/core/schemas/state';
import { IconPlus, IconTrash } from '@/ui/icons';
import { Modal } from '@/ui/kit';

const W = 360;
const H = 480;
const KIND_COLOR: Record<BoardNode['kind'], string> = { pista: 'rgb(var(--world))', sospechoso: '#ff6a6a', lugar: '#7fb2ff' };

/** Tablero de investigación táctil: nodos de pistas, sospechosos y lugares, arrastrables y conectables. Se guarda en el dispositivo. */
export function InvestigationBoard({ campaignId, entities, onClose }: { campaignId: string; entities: WorldEntity[]; onClose: () => void }) {
  const [board, setBoard] = useState<BoardRow>({ campaignId, nodes: [], links: [] });
  const [sel, setSel] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [kind, setKind] = useState<BoardNode['kind']>('pista');
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const loaded = useRef(false);

  useEffect(() => {
    void db.boards.get(campaignId).then((b) => {
      if (b) setBoard(b);
      loaded.current = true;
    });
  }, [campaignId]);
  const persist = useCallback((b: BoardRow) => void db.boards.put(b), []);
  const update = (b: BoardRow) => { setBoard(b); if (loaded.current) persist(b); };

  const pt = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  const add = (l: string, k: BoardNode['kind']) => {
    if (!l.trim()) return;
    update({ ...board, nodes: [...board.nodes, { id: crypto.randomUUID(), kind: k, label: l.trim().slice(0, 40), x: 60 + Math.random() * 240, y: 60 + Math.random() * 360 }] });
    setLabel('');
  };
  const tapNode = (id: string) => {
    if (sel && sel !== id) {
      const exists = board.links.some(([a, b]) => (a === sel && b === id) || (a === id && b === sel));
      update({ ...board, links: exists ? board.links.filter(([a, b]) => !((a === sel && b === id) || (a === id && b === sel))) : [...board.links, [sel, id]] });
      setSel(null);
    } else setSel(sel === id ? null : id);
  };
  const imported = new Set(board.nodes.map((n) => n.label.toLowerCase()));
  const fromLore = entities.filter((e) => ['npc', 'lugar', 'objeto'].includes(e.kind) && !imported.has(e.name.toLowerCase()));

  return (
    <Modal title="Tablero de investigación" onClose={onClose}>
      <p className="mb-2 text-xs text-mute">Arrastra los nodos. Toca uno y luego otro para conectarlos (o desconectarlos).</p>
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full touch-none rounded-2xl border border-line bg-black" onPointerMove={(e) => { const d = drag.current; if (!d) return; const p = pt(e); setBoard((b) => ({ ...b, nodes: b.nodes.map((n) => (n.id === d.id ? { ...n, x: Math.max(20, Math.min(W - 20, p.x - d.dx)), y: Math.max(16, Math.min(H - 16, p.y - d.dy)) } : n)) })); }} onPointerUp={() => { if (drag.current) { drag.current = null; persist(board); } }} onPointerLeave={() => { if (drag.current) { drag.current = null; persist(board); } }}>
        {board.links.map(([a, b]) => { const na = board.nodes.find((n) => n.id === a); const nb = board.nodes.find((n) => n.id === b); return na && nb ? <line key={`${a}${b}`} x1={na.x} y1={na.y} x2={nb.x} y2={nb.y} stroke="#8a8a92" strokeWidth="1.4" strokeDasharray="4 3" /> : null; })}
        {board.nodes.map((n) => (
          <g key={n.id} onPointerDown={(e) => { const p = pt(e); drag.current = { id: n.id, dx: p.x - n.x, dy: p.y - n.y }; (e.target as Element).setPointerCapture?.(e.pointerId); }} onClick={() => tapNode(n.id)} style={{ cursor: 'grab' }}>
            <rect x={n.x - 44} y={n.y - 13} width="88" height="26" rx="13" fill="#09090b" stroke={KIND_COLOR[n.kind]} strokeWidth={sel === n.id ? 2.5 : 1.2} />
            <text x={n.x} y={n.y + 4} textAnchor="middle" fontSize="10.5" fill="#e8e8ee" style={{ pointerEvents: 'none' }}>{n.label.length > 14 ? `${n.label.slice(0, 13)}…` : n.label}</text>
          </g>
        ))}
        {board.nodes.length === 0 && <text x={W / 2} y={H / 2} textAnchor="middle" fontSize="12" fill="#6a6a72">Añade tu primera pista</text>}
      </svg>
      <div className="mt-3 flex gap-2">
        <select className="input !w-32 !py-2" value={kind} onChange={(e) => setKind(e.target.value as BoardNode['kind'])} aria-label="Tipo de nodo">{['pista', 'sospechoso', 'lugar'].map((k) => <option key={k}>{k}</option>)}</select>
        <input className="input !py-2" value={label} onChange={(e) => setLabel(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add(label, kind)} placeholder="Nueva nota" />
        <button className="btn-primary !px-3" aria-label="Añadir nodo" onClick={() => add(label, kind)}><IconPlus size={18} /></button>
      </div>
      {sel && <button className="chip mt-2 flex items-center gap-1.5" onClick={() => { update({ nodes: board.nodes.filter((n) => n.id !== sel), links: board.links.filter(([a, b]) => a !== sel && b !== sel), campaignId }); setSel(null); }}><IconTrash size={13} />Quitar nodo seleccionado</button>}
      {fromLore.length > 0 && (
        <div className="mt-3"><span className="label">Del Lorebook</span><div className="flex flex-wrap gap-2">{fromLore.slice(0, 12).map((e) => <button key={e.id} className="chip" onClick={() => add(e.name, e.kind === 'lugar' ? 'lugar' : e.kind === 'npc' ? 'sospechoso' : 'pista')}>{e.name}</button>)}</div></div>
      )}
    </Modal>
  );
}
