import type { ComponentType } from 'react';
import { useRuntime } from '@/store/runtime';
import { IconD20 } from '@/ui/icons';
import { Composer, makePrefill, type Prefill } from './Composer';

export interface FooterProps {
  campaignId: string;
  tab: 'ic' | 'ooc';
  /** Mano izquierda: invierte el orden de los controles. */
  left: boolean;
  remote: boolean;
  busy: boolean;
  spectator: boolean;
  quick: string[];
  /** Texto del botón de tirada pendiente; null si no hay. */
  roll: string | null;
  onRoll: () => void;
  tools: { icon: ComponentType<{ size?: number }>; label: string; run: () => void }[];
  icHint: string;
  whisperPrivate: boolean;
  setWhisperPrivate: (v: boolean) => void;
  prefill: Prefill | null;
  setPrefill: (p: Prefill | null) => void;
  oocPrefill: Prefill | null;
  setOocPrefill: (p: Prefill | null) => void;
  focusSignal: number;
  onSendIC: (t: string) => void;
  onSendOOC: (t: string) => void;
  onTyping: () => void;
}

/** Zona inferior de la partida: tirada pendiente, sugerencias, herramientas y caja de texto. */
export function SessionFooter(p: FooterProps) {
  const { tab, left, remote, whisperPrivate } = p;
  const tokens = useRuntime((s) => s.tokensIn + s.tokensOut);
  const calls = useRuntime((s) => s.calls);
  return (
    <div className="relative z-10 border-t border-line bg-bg">
      <div className="mx-auto w-full max-w-3xl desk:max-w-4xl">
        {p.roll && <button className="btn-primary mx-3 mt-3 flex w-[calc(100%-1.5rem)] items-center justify-center gap-2" onClick={p.onRoll}><IconD20 size={18} />{p.roll}</button>}
        {p.spectator ? (
          <p className="p-3 text-center text-sm text-mute">Modo espectador (solo lectura)</p>
        ) : (
          <>
            {tab === 'ic' && p.quick.length > 0 && !p.busy && <div className={`no-scrollbar flex gap-2 overflow-x-auto px-3 pt-2 ${left ? 'flex-row-reverse' : ''}`}>{p.quick.map((a) => <button key={a} className="chip shrink-0" onClick={() => p.setPrefill(makePrefill(a))}>{a}</button>)}</div>}
            <div className={`flex justify-around px-2 pt-2 text-mute ${left ? 'flex-row-reverse' : ''}`}>
              {p.tools.map(({ icon: Ico, label, run }) => (
                <button key={label} className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] uppercase tracking-[0.14em] ${label === 'Susurro' && tab === 'ooc' ? 'text-world' : ''}`} onClick={run}><Ico size={20} />{label}</button>
              ))}
            </div>
            {tab === 'ooc' && (remote ? (
              <div className="mx-4 mb-1 flex gap-2" role="group" aria-label="Destino del mensaje">
                <button className={`chip ${!whisperPrivate ? 'chip-on' : ''}`} aria-pressed={!whisperPrivate} onClick={() => p.setWhisperPrivate(false)}>Chat de grupo (sin IA)</button>
                <button className={`chip ${whisperPrivate ? 'chip-on' : ''}`} aria-pressed={whisperPrivate} onClick={() => p.setWhisperPrivate(true)}>Susurro privado al Director</button>
              </div>
            ) : <p className="mx-4 mb-1 text-[11px] uppercase tracking-[0.12em] text-mute">Consulta al Director: ajusta ritmo o corrige detalles sin romper la inmersión</p>)}
            {tab === 'ic' ? (
              <Composer key="ic" draftKey={`${p.campaignId}.ic`} reversed={left} prefill={p.prefill} placeholder={p.icHint} disabled={p.busy} onSend={(t) => { p.setPrefill(null); p.onSendIC(t); }} onTyping={p.onTyping} />
            ) : (
              <Composer key="ooc" draftKey={`${p.campaignId}.ooc`} reversed={left} prefill={p.oocPrefill} focusSignal={p.focusSignal} placeholder={remote && !whisperPrivate ? 'Escribe al grupo…' : 'Susurra al Director…'} disabled={false} onSend={(t) => { p.setOocPrefill(null); p.onSendOOC(t); }} />
            )}
          </>
        )}
        <p className="px-4 pb-1 text-center text-[10px] uppercase tracking-[0.14em] text-mute">{tokens.toLocaleString('es-ES')} tokens · {calls} llamadas</p>
      </div>
    </div>
  );
}
