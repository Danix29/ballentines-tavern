import { useEffect, useMemo, useRef } from 'react';
import { useFollow } from '@/services/tts/follow';
import { needsScroll, tokenize } from '@/services/tts/wordSync';
import { useSettings } from '@/store/settings';

const ON = 'fw-on';
const MANUAL_PAUSE_MS = 4000;

function scrollParent(el: Element): Element | null {
  for (let n = el.parentElement; n; n = n.parentElement) {
    const o = getComputedStyle(n).overflowY;
    if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight) return n;
  }
  return null;
}

/**
 * Texto con resaltado palabra a palabra. Solo el bloque que se narra se divide en `<span>`; el resto es texto plano.
 * El resaltado se mueve cambiando una clase directamente en el DOM: no se vuelve a renderizar en cada palabra.
 */
export function FollowText({ id, text }: { id: string; text: string }) {
  const enabled = useSettings((s) => s.ttsFollow ?? false);
  const active = useFollow((s) => s.id === id) && enabled;
  const tokens = useMemo(() => (active ? tokenize(text) : []), [active, text]);
  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!active || !el) return;
    let prev: Element | null = null;
    let pausedUntil = 0;
    const pause = () => { pausedUntil = performance.now() + MANUAL_PAUSE_MS; };
    const events = ['wheel', 'touchmove', 'pointerdown', 'keydown'] as const;
    events.forEach((e) => window.addEventListener(e, pause, { passive: true, capture: true }));
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

    const apply = (word: number) => {
      const next = word >= 0 ? (el.children[word] ?? null) : null;
      if (next === prev) return;
      prev?.classList.remove(ON);
      next?.classList.add(ON);
      prev = next;
      if (!next || performance.now() < pausedUntil) return;
      const box = next.getBoundingClientRect();
      const holder = scrollParent(el);
      const view = holder ? holder.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
      if (needsScroll(box.top, box.bottom, view.top, view.bottom)) next.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    };
    apply(useFollow.getState().word);
    const unsubscribe = useFollow.subscribe((s) => apply(s.word));
    return () => {
      unsubscribe();
      events.forEach((e) => window.removeEventListener(e, pause, { capture: true }));
      prev?.classList.remove(ON);
    };
  }, [active, tokens]);

  if (!active) return <>{text}</>;
  return <span ref={root}>{tokens.map((t) => (t.word >= 0 ? <span key={t.start} className="fw">{t.text}</span> : t.text))}</span>;
}
