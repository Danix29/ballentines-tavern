import { useEffect, useRef, useState } from 'react';
import { SHELF_PX, shelfSlots, type TrayItem } from './tray';

const label = (i: TrayItem) => `${i.die}${i.count > 1 ? ` ×${i.count}` : ''}`;

/**
 * Capa sobre la bandejita 3D: etiquetas y botones accesibles (el toque lo resuelve el raycaster del lienzo).
 * En modo 2D (`flat`) son los propios botones visibles.
 */
export function TrayShelf({ items, flat, onRemove }: { items: TrayItem[]; flat: boolean; onRemove: (item: TrayItem) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    setWidth(el.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const { centers } = shelfSlots(items.length, width);

  return (
    <div ref={box} className="pointer-events-none absolute inset-x-0 bottom-0 border-t border-line" style={{ height: SHELF_PX }} role="group" aria-label="Bandeja de dados">
      {items.length === 0 && <p className="pt-9 text-center text-xs text-mute">Bandeja vacía</p>}
      {flat ? (
        <div className="pointer-events-auto flex h-full flex-wrap items-center justify-center gap-1.5 px-2">
          {items.map((i) => <button key={i.index} type="button" className="chip" aria-label={`Quitar un ${i.die}`} onClick={() => onRemove(i)}>{label(i)}</button>)}
        </div>
      ) : (
        items.map((i, n) => (
          <span key={i.index}>
            <button type="button" className="sr-only" onClick={() => onRemove(i)}>Quitar un {i.die}{i.count > 1 ? ` (hay ${i.count})` : ''}</button>
            <span className="absolute bottom-0.5 -translate-x-1/2 whitespace-nowrap text-[10px] tabular-nums text-mute" style={{ left: centers[n] }} aria-hidden="true">{label(i)}</span>
          </span>
        ))
      )}
    </div>
  );
}
