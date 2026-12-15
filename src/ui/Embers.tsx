import { useMemo } from 'react';
import { useSettings } from '@/store/settings';

/** Brasas microscópicas y lentas en CSS puro. Se desactiva en modo ahorro y con "reducir movimiento". */
export function Embers({ count = 14 }: { count?: number }) {
  const powerSave = useSettings((s) => s.powerSave);
  const dots = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1; // determinista: sin parpadeos entre renders
        return { left: `${r(1) * 100}%`, size: 1 + r(2) * 1.6, d: `${22 + r(3) * 26}s`, dl: `-${r(4) * 40}s`, dx: `${(r(5) - 0.5) * 60}px`, o: 0.25 + r(6) * 0.4 };
      }),
    [count],
  );
  if (powerSave) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {dots.map((d, i) => (
        <span key={i} className="ember" style={{ left: d.left, width: d.size, height: d.size, ['--d' as string]: d.d, ['--dl' as string]: d.dl, ['--dx' as string]: d.dx, ['--o' as string]: d.o }} />
      ))}
    </div>
  );
}
