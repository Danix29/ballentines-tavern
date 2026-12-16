import { useRef } from 'react';

/** Gesto lateral: devuelve manejadores táctiles. Umbral horizontal 70 px y predominio sobre el vertical. */
export function useSwipe(onSwipe: (dir: 'left' | 'right') => void, threshold = 70) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart: (e: React.TouchEvent) => {
      const t = e.touches[0];
      if (t) start.current = { x: t.clientX, y: t.clientY };
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const s = start.current;
      const t = e.changedTouches[0];
      start.current = null;
      if (!s || !t) return;
      const dx = t.clientX - s.x;
      if (Math.abs(dx) >= threshold && Math.abs(dx) > Math.abs(t.clientY - s.y) * 1.5) onSwipe(dx < 0 ? 'left' : 'right');
    },
  };
}
