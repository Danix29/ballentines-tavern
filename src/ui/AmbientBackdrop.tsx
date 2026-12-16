import { useEffect, useMemo, useState } from 'react';
import { PARTICLES, resolveBackdrop } from '@/core/backdrop';
import { ambientState, subscribeAmbient } from '@/services/ambient';
import { useSettings } from '@/store/settings';

const rand = (i: number, n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1; // determinista: sin parpadeos

/** Partículas discretas en CSS puro; se pausan en segundo plano y desaparecen en modo ahorro. */
export function AmbientBackdrop({ settingId }: { settingId?: string }) {
  const powerSave = useSettings((s) => s.powerSave);
  const pref = useSettings((s) => s.backdrop);
  const [sound, setSound] = useState(ambientState);
  const [hidden, setHidden] = useState(false);
  useEffect(() => subscribeAmbient(() => setSound(ambientState())), []);
  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);
  const reducedMotion = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const kind = powerSave ? 'ninguno' : resolveBackdrop({ pref, playing: sound.playing, scene: sound.scene, settingId, reducedMotion });
  const dots = useMemo(
    () => Array.from({ length: kind === 'ninguno' ? 0 : PARTICLES[kind] }, (_, i) => ({ left: `${rand(i, 1) * 100}%`, top: `${rand(i, 7) * 100}%`, size: 1 + rand(i, 2) * 2, d: rand(i, 3), dl: rand(i, 4), dx: `${(rand(i, 5) - 0.5) * 50}px`, o: 0.2 + rand(i, 6) * 0.35 })),
    [kind],
  );
  if (kind === 'ninguno') return null;
  const seconds = { farolillos: [9, 9], lluvia: [1.1, 0.9], nieve: [12, 10], bruma: [20, 18] }[kind] as [number, number];
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {dots.map((p, i) => {
        const duration = seconds[0] + p.d * seconds[1];
        return (
          <span
            key={`${kind}-${i}`}
            className={`bd bd-${kind}`}
            style={{
              left: p.left,
              ...(kind === 'farolillos' || kind === 'bruma' ? { top: p.top } : {}),
              ...(kind === 'lluvia' ? {} : { width: p.size + (kind === 'farolillos' ? 1 : 0), height: p.size + (kind === 'farolillos' ? 1 : 0) }),
              animationDuration: `${duration}s`,
              animationDelay: `-${p.dl * duration}s`,
              animationPlayState: hidden ? 'paused' : 'running',
              ['--dx' as string]: p.dx,
              ['--o' as string]: p.o,
            }}
          />
        );
      })}
    </div>
  );
}
