import type { RollStats } from './stats';

// Silueta (contorno + aristas interiores) de cada poliedro, en una caja 24x24.
const ICONS: Record<number, string> = {
  4: 'M12 2 22 20H2zM12 2v12.5L2 20M12 14.5 22 20',
  6: 'M12 2 21 7v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10',
  8: 'M12 2 21 12l-9 10-9-10zM3 12h18M12 2v20',
  10: 'M12 2 21 10v4l-9 8-9-8v-4zM12 2 7 13l5 3 5-3zM3 14l4-1M21 14l-4-1M12 16v6',
  12: 'M12 2 22 9.5 18 21H6L2 9.5zM12 7l5 3.5-2 6H9l-2-6zM12 2v5M22 9.5l-5 1M18 21l-3-4.5M6 21l3-4.5M2 9.5l5 1',
  20: 'M12 2 21 7v10l-9 5-9-5V7zM12 6.5 17 15.5H7zM12 2v4.5M21 7l-4 8.5M21 17h-4M12 22 7 15.5M3 17l4-1.5M3 7l4 8.5',
  100: 'M9 3 16 9v3l-7 6-7-6V9zM9 3v8M16 8l6 5v2l-6 6-5-4',
};

export function DieIcon({ sides, size = 26 }: { sides: number; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[sides] ?? ICONS[6]} />
    </svg>
  );
}

/** Puntuaciones por tipo de dado con máximos, pifias y descartados destacados. */
export function StatsPanel({ stats, caption }: { stats: RollStats; caption?: string }) {
  return (
    <div className="max-h-[70%] overflow-y-auto rounded-2xl border border-line bg-surface/95 p-3" aria-live="polite">
      <ul className="space-y-2">
        {stats.groups.map((g) => (
          <li key={g.sides} className="flex items-start gap-2">
            <span className="flex w-12 shrink-0 flex-col items-center text-world">
              <DieIcon sides={g.sides} />
              <span className="text-[10px] text-mute">d{g.sides}</span>
            </span>
            <span className="flex flex-wrap gap-1.5">
              {g.dice.map((d, i) => (
                <span
                  key={i}
                  title={d.dropped ? 'Descartado' : d.max ? 'Máximo' : d.fumble ? 'Pifia' : undefined}
                  className={`min-w-9 rounded-lg border px-2 py-1 text-center text-sm font-semibold tabular-nums ${
                    d.dropped ? 'border-line text-mute line-through opacity-60' : d.max ? 'border-world bg-world/20 text-world' : d.fumble ? 'border-danger bg-danger/20 text-danger' : 'border-line'
                  }`}
                >
                  {d.value}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 flex items-baseline justify-center gap-2 border-t border-line pt-2">
        {stats.modifier !== 0 && <span className="text-xs text-mute">Modificador {stats.modifier > 0 ? '+' : ''}{stats.modifier}</span>}
        <span className="text-xs text-mute">{caption ?? 'Total'}</span>
        <span className="display text-3xl tabular-nums">{stats.total}</span>
      </p>
    </div>
  );
}
