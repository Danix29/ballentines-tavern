import type { ReactNode } from 'react';
import { Embers } from '@/ui/Embers';
import { IconFlame, IconMenu } from '@/ui/icons';
import { useProfile } from '@/store/profile';

export const TABS = ['Jugar', 'Historias', 'Mundos', 'Dados', 'Mesas', 'Acertijos', 'Crónicas'] as const;
export type Tab = (typeof TABS)[number];

/** Cabecera fija (Destino · logotipo · cuenta) y barra de pestañas tipo píldora. */
export function Shell({ tab, onTab, onAccount, children }: { tab: Tab; onTab: (t: Tab) => void; onAccount: () => void; children: ReactNode }) {
  const destiny = useProfile((s) => s.destiny);
  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      <Embers />
      <header className="relative z-10 flex items-center justify-between px-4 pb-1 pt-3">
        <div className="flex w-20 items-center gap-1.5 text-world" aria-label={`${destiny} puntos de Destino`}>
          <IconFlame size={20} />
          <span className="text-sm font-medium tabular-nums text-fg">{destiny}</span>
        </div>
        <h1 className="display text-center text-[26px] leading-none">Ballentine&apos;s Tavern</h1>
        <div className="flex w-20 justify-end">
          <button className="flex h-10 w-10 items-center justify-center rounded-full text-mute active:text-fg" onClick={onAccount} aria-label="Cuenta y Taberna">
            <IconMenu size={22} />
          </button>
        </div>
      </header>
      <nav className="no-scrollbar relative z-10 flex gap-2 overflow-x-auto px-4 py-3" aria-label="Secciones">
        {TABS.map((t) => (
          <button key={t} className={`chip shrink-0 ${tab === t ? 'chip-on' : ''}`} aria-current={tab === t} onClick={() => onTab(t)}>
            {t}
          </button>
        ))}
      </nav>
      <main className="relative z-10 min-h-0 flex-1 overflow-y-auto px-4 pb-8">{children}</main>
    </div>
  );
}
