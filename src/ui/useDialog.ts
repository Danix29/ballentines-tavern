import { useEffect, useRef } from 'react';
import { useBack } from '@/services/back';
import { nextFocusIndex } from '@/core/focusTrap';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/** Comportamiento de diálogo: Atrás/Escape cierran, el foco entra, no se escapa con Tab y vuelve donde estaba. */
export function useDialog(onClose: () => void) {
  const box = useRef<HTMLDivElement>(null);
  useBack(onClose);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const el = box.current;
    if (!el) return;
    if (!el.contains(document.activeElement)) el.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const items = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const next = nextFocusIndex(items.indexOf(document.activeElement as HTMLElement), items.length, e.shiftKey);
      if (next === null) return;
      e.preventDefault();
      items[next]?.focus();
    };
    el.addEventListener('keydown', onKey);
    return () => {
      el.removeEventListener('keydown', onKey);
      before?.focus?.({ preventScroll: true });
    };
  }, []);
  return box;
}
