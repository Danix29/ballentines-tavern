import { useEffect, useState } from 'react';
import { SCENES, ambientMix, ambientState, setAmbientLayer, stepAmbient, subscribeAmbient, toggleAmbient } from '@/services/ambient';
import { BACKDROP_PREFS } from '@/core/backdrop';
import { Disclosure } from '@/ui/Disclosure';
import { Toggle } from '@/ui/kit';
import { useSettings } from '@/store/settings';
import { IconNext, IconPause, IconPlay, IconPrev } from '@/ui/icons';

export function AmbientPlayer() {
  const [st, setSt] = useState(ambientState());
  const backdrop = useSettings((s) => s.backdrop) ?? 'auto';
  const adaptive = useSettings((s) => s.adaptiveAmbient ?? false);
  const set = useSettings((s) => s.set);
  const mix = st.playing ? ambientMix() : {};
  useEffect(() => subscribeAmbient(() => setSt(ambientState())), []);
  return (
    <div className="card">
    <div className="flex items-center gap-3">
      <div className="flex h-8 items-end gap-[3px]" aria-hidden="true">
        {[0.0, 0.3, 0.6, 0.15, 0.45].map((d, i) => (
          <span key={i} className={`w-[3px] rounded-sm bg-world ${st.playing ? 'eq-bar' : ''}`} style={{ height: st.playing ? '100%' : `${30 + i * 8}%`, animationDelay: `${d}s`, opacity: st.playing ? 1 : 0.4 }} />
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] uppercase tracking-[0.16em] text-mute">Ambiente</p>
        <p className="narr truncate">{SCENES[st.scene]}</p>
      </div>
      <button className="p-2 text-mute" aria-label="Anterior" onClick={() => stepAmbient(-1)}><IconPrev size={18} /></button>
      <button className="flex h-10 w-10 items-center justify-center rounded-full border border-world/50 bg-world/15" aria-label={st.playing ? 'Pausar' : 'Reproducir'} onClick={toggleAmbient}>{st.playing ? <IconPause size={18} /> : <IconPlay size={18} />}</button>
      <button className="p-2 text-mute" aria-label="Siguiente" onClick={() => stepAmbient(1)}><IconNext size={18} /></button>
    </div>
      <div className="mt-3">
        <Disclosure title="Mezclar ambientes" summary="Lluvia y chimenea a la vez, cada una a su volumen">
          {SCENES.map((name, i) => (
            <label key={name} className="mb-2 block text-xs text-mute">{name}
              <input type="range" className="w-full" min={0} max={1} step={0.05} value={mix[i] ?? 0} onChange={(e) => setAmbientLayer(i, Number(e.target.value))} />
            </label>
          ))}
        </Disclosure>
      </div>
      <Toggle label="Sonido según la tensión" hint="Se oscurece con los relojes de peligro, el estrés y el combate" value={adaptive} onChange={(v) => set({ adaptiveAmbient: v })} />
      <span className="label mt-3">Efecto de fondo</span>
      <div className="flex flex-wrap gap-2">
        {BACKDROP_PREFS.map(([id, label]) => <button key={id} className={`chip ${backdrop === id ? 'chip-on' : ''}`} onClick={() => set({ backdrop: id })}>{label}</button>)}
      </div>
    </div>
  );
}
