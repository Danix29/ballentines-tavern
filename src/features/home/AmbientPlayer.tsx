import { useEffect, useState } from 'react';
import { SCENES, ambientState, stepAmbient, subscribeAmbient, toggleAmbient } from '@/services/ambient';
import { IconNext, IconPause, IconPlay, IconPrev } from '@/ui/icons';

export function AmbientPlayer() {
  const [st, setSt] = useState(ambientState());
  useEffect(() => subscribeAmbient(() => setSt(ambientState())), []);
  return (
    <div className="card flex items-center gap-3">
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
  );
}
