import { useEffect, useRef, type ReactNode, type TouchEvent } from 'react';
import { AmbientBackdrop } from '@/ui/AmbientBackdrop';
import { IconMenu } from '@/ui/icons';
import { useProfile } from '@/store/profile';
import { scrollBehavior } from '@/ui/scroll';
import { useBack } from '@/services/back';
import { blocksSwipe, neighbourTab, startsAtEdge, swipeStep, type GestureNode } from '@/ui/swipeTabs';

export const TABS = ['Jugar', 'Historias', 'Mundos', 'Dados', 'Mesas', 'Acertijos', 'Crónicas'] as const;
export type Tab = (typeof TABS)[number];

/** Cabecera fija (marca · nombre · cuenta), pestañas tipo píldora y cambio de pestaña deslizando. */
export function Shell({ tab, onTab, onAccount, children }: { tab: Tab; onTab: (t: Tab) => void; onAccount: () => void; children: ReactNode }) {
  const destiny = useProfile((s) => s.destiny);
  const start = useRef<{ x: number; y: number } | null>(null);
  const activeRef = useRef<HTMLButtonElement>(null);
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: scrollBehavior() });
    document.title = `${tab} · Ballentine's Tavern`;
    if (main.current) main.current.scrollTop = 0; // cada pestaña empieza arriba
  }, [tab]);

  useBack(() => onTab('Jugar'), tab !== 'Jugar', false);

  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0];
    const blocked = !t || e.touches.length > 1 || startsAtEdge(t.clientX, window.innerWidth) || !!document.querySelector('[role="dialog"]') || blocksSwipe(e.target as unknown as GestureNode, (n) => getComputedStyle(n as unknown as Element).overflowX);
    start.current = blocked ? null : { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: TouchEvent) => {
    const from = start.current;
    const t = e.changedTouches[0];
    start.current = null;
    if (!from || !t) return;
    const next = neighbourTab(TABS, tab, swipeStep(t.clientX - from.x, t.clientY - from.y));
    if (next !== tab) onTab(next);
  };

  return (
    <div className="relative flex h-full flex-col overflow-hidden" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <AmbientBackdrop />
      <header className="relative z-10 px-4 pb-1 pt-3"><div className="page flex items-center justify-between">
        <div className="flex w-[72px] items-center gap-2">
          <img src="./favicon.svg" alt="Ballentine's Tavern" width={40} height={40} className="h-10 w-10 shrink-0 rounded-xl" />
          <span className="text-sm font-medium tabular-nums" title="Puntos de Destino" aria-label={`${destiny} puntos de Destino`}>{destiny}</span>
        </div>
        <h1 className="display min-w-0 text-center text-[24px] leading-none sm:text-[26px]">Ballentine&apos;s Tavern</h1>
        <div className="flex w-[72px] justify-end">
          <button className="flex h-10 w-10 items-center justify-center rounded-full text-mute active:text-fg" onClick={onAccount} aria-label="Cuenta y Taberna">
            <IconMenu size={22} />
          </button>
        </div>
      </div></header>
      <nav className="no-scrollbar relative z-10 overflow-x-auto px-4 py-3" aria-label="Secciones"><div className="page flex gap-2">
        {TABS.map((t) => (
          <button key={t} ref={tab === t ? activeRef : undefined} className={`chip shrink-0 ${tab === t ? 'chip-on' : ''}`} aria-current={tab === t ? 'page' : undefined} onClick={() => onTab(t)}>
            {t}
          </button>
        ))}
      </div></nav>
      <main ref={main} tabIndex={0} className="relative z-10 min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 pb-8" aria-label={tab}>{children}</main>
    </div>
  );
}
