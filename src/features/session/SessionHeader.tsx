import { openProjection } from '@/features/presentation/store';
import { useSettings } from '@/store/settings';
import { IconBack, IconBook, IconCards, IconEye, IconGear } from '@/ui/icons';

export function SessionHeader({ title, place, onExit, onOpenSettings, onImmersive }: { title: string; place: string; onExit: () => void; onOpenSettings: () => void; onImmersive: () => void }) {
  const readMode = useSettings((s) => s.readMode);
  const setSettings = useSettings((s) => s.set);
  return (
    <header className="relative z-10 flex items-center gap-1 border-b border-line px-2 py-2">
      <button className="flex h-9 w-9 items-center justify-center rounded-full text-mute" onClick={onExit} aria-label="Salir de la partida"><IconBack size={20} /></button>
      <div className="min-w-0 flex-1 text-center">
        <h1 className="display truncate text-xl leading-tight">{title}</h1>
        <p className="truncate text-[10px] uppercase tracking-[0.06em] text-mute">{place}</p>
      </div>
      <div className="flex rounded-xl border border-line p-0.5" role="group" aria-label="Modo de lectura">
        {([['novela', IconBook, 'Modo Novela'], ['tarjetas', IconCards, 'Modo Tarjetas']] as const).map(([id, Ico, label]) => (
          <button key={id} className={`flex h-8 w-8 items-center justify-center rounded-full ${readMode === id ? 'bg-[#18181b] text-fg' : 'text-mute'}`} aria-label={label} aria-pressed={readMode === id} onClick={() => setSettings({ readMode: id })}><Ico size={16} /></button>
        ))}
      </div>
      <button className="flex h-9 w-9 items-center justify-center rounded-full text-mute" onClick={() => { onImmersive(); void document.documentElement.requestFullscreen?.().catch(() => undefined); }} aria-label="Lectura inmersiva"><IconEye size={20} /></button>
      <button className="chip hidden md:block" onClick={openProjection}>Proyectar</button>
      <button className="flex h-9 w-9 items-center justify-center rounded-full text-mute" onClick={onOpenSettings} aria-label="Ajustes"><IconGear size={20} /></button>
    </header>
  );
}
