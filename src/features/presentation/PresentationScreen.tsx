import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { hostQrUrl, roomQrUrl, toggleMode, type DecisionMode } from '@/core/presentation';
import { SETTINGS } from '@/core/templates';
import { keepScreenOn } from '@/services/wakeLock';
import { qrSvg } from '@/services/share';
import { speakMessage, stopSpeaking, useTts } from '@/services/tts';
import { useToast } from '@/services/notify';
import { AmbientPlayer } from '@/features/home/AmbientPlayer';
import { AmbientBackdrop } from '@/ui/AmbientBackdrop';
import { WorldArt } from '@/ui/art/worlds';
import { Modal } from '@/ui/kit';
import { FollowText } from '@/ui/FollowText';
import { useSettings } from '@/store/settings';
import { PROJECTION_LINE_HEIGHT, SCALE_LABEL, narrationSize, normalizeScale, optionSize, stepScale } from '@/core/projectionScale';
import { usePresentation } from './store';
import { onEscape, typing, type KeyTarget } from './keys';

export interface PresentationProps {
  title: string;
  subtitle?: string;
  settingId: string;
  image?: string | null;
  narration: { id: string; text: string };
  /** Nombres que pueden hablar con voz propia. */
  cast?: readonly string[];
  /** Zona de decisión conjunta (compositor o botones). */
  joint: ReactNode;
  /** Zona cuando cada jugador decide desde su móvil. */
  mobile: ReactNode;
  /** Código de la mesa para móviles, si ya está abierta. */
  code?: string;
  /** Token del anfitrión: activa la pestaña «Mi mando (Anfitrión)» del QR. */
  hostToken?: string;
  /** Atajos 1-9 en decisión conjunta. */
  onNumber?: (index: number) => void;
  onExit: () => void;
}

const toggleFullscreen = () => void (document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.())?.catch(() => undefined);

/** Vista de proyección a pantalla grande: escena, narración y decisión; mantiene la pantalla encendida. */
export function PresentationScreen(p: PresentationProps) {
  const mode = usePresentation((s) => s.mode);
  const speaking = useTts((x) => x.speakingId === p.narration.id);
  const preparing = useTts((x) => x.phase === 'loading');
  const scale = normalizeScale(useSettings((s) => s.projectionScale));
  const follow = useSettings((s) => s.ttsFollow ?? false);
  const setScale = (dir: 1 | -1) => useSettings.getState().set({ projectionScale: stepScale(scale, dir) });
  const [bar, setBar] = useState(true);
  const [panel, setPanel] = useState<'ambiente' | 'qr' | null>(null);
  const [svg, setSvg] = useState('');
  const [hostSvg, setHostSvg] = useState('');
  const [qrTab, setQrTab] = useState<'jugadores' | 'anfitrion'>('jugadores');
  const latest = useRef(p);
  latest.current = p;
  const world = SETTINGS.find((s) => s.id === p.settingId);

  useEffect(() => {
    const release = keepScreenOn();
    return () => {
      release();
      stopSpeaking();
      if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined);
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typing(e.target as KeyTarget | null) || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[role="dialog"]')) return;
      if (e.key === 'f' || e.key === 'F') toggleFullscreen();
      else if (e.key === 'Escape') onEscape(document, () => latest.current.onExit());
      else if (/^[1-9]$/.test(e.key) && usePresentation.getState().mode === 'conjunta') latest.current.onNumber?.(Number(e.key) - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (p.code) void qrSvg(roomQrUrl(p.code)).then(setSvg).catch(() => setSvg(''));
  }, [p.code]);
  useEffect(() => {
    if (p.code && p.hostToken) void qrSvg(hostQrUrl(p.code, p.hostToken)).then(setHostSvg).catch(() => setHostSvg(''));
  }, [p.code, p.hostToken]);

  const narrate = () => void speakMessage(p.narration.id, p.narration.text, (m) => useToast.getState().show(m), { style: world?.tagline, cast: p.cast });
  const setMode = (m: DecisionMode) => usePresentation.setState({ mode: m });

  return (
    <div className="safe-overlay fixed inset-0 z-40 flex flex-col bg-bg" style={{ '--proj-narr': narrationSize(scale), '--proj-opt': optionSize(scale) } as CSSProperties}>
      <AmbientBackdrop settingId={p.settingId} />
      {bar ? (
        <header className="relative z-10 flex flex-wrap items-center gap-2 px-4 py-2">
          <p className="display mr-auto min-w-0 truncate text-xl">{p.title}{p.subtitle ? <span className="ml-3 text-sm text-mute">{p.subtitle}</span> : null}</p>
          <button className="chip" onClick={narrate}>{speaking ? (preparing ? 'Preparando…' : 'Detener') : 'Narrar'}</button>
          <button className={`chip ${follow ? 'chip-on' : ''}`} aria-pressed={follow} onClick={() => useSettings.getState().set({ ttsFollow: !follow })}>Seguir texto</button>
          <div className="flex items-center gap-1" role="group" aria-label="Tamaño de letra">
            <button className="chip !px-3" aria-label="A- Letra más pequeña" disabled={scale === 'estandar'} onClick={() => setScale(-1)}>A-</button>
            <span className="min-w-[5.5rem] text-center text-[11px] uppercase tracking-[0.1em] text-mute" aria-live="polite">{SCALE_LABEL[scale]}</span>
            <button className="chip !px-3" aria-label="A+ Letra más grande" disabled={scale === 'enorme'} onClick={() => setScale(1)}>A+</button>
          </div>
          <button className="chip" onClick={() => setPanel('ambiente')}>Ambiente</button>
          <button className="chip" onClick={toggleFullscreen}>Pantalla completa</button>
          {p.code && <button className="chip" onClick={() => setPanel('qr')}>QR de mesa</button>}
          <button className="chip" onClick={() => setBar(false)}>Ocultar</button>
          <button className="chip chip-on" onClick={p.onExit}>Salir de proyección</button>
        </header>
      ) : (
        <button className="chip absolute right-3 top-3 z-20 opacity-50" onClick={() => setBar(true)}>Menú</button>
      )}

      <main className="relative z-10 flex min-h-0 flex-1 flex-col items-center gap-4 px-4 landscape:flex-row landscape:items-stretch">
        <div key={p.image ?? p.settingId} className="drift scene-in h-32 w-full shrink-0 overflow-hidden rounded-2xl landscape:h-auto landscape:w-[34%]">
          {p.image ? <img src={p.image} alt="" decoding="async" className="h-full w-full object-cover" /> : <WorldArt settingId={p.settingId} className="h-full w-full" />}
        </div>
        <div tabIndex={0} role="region" aria-label="Narración" className="relative min-h-0 w-full flex-1 overflow-y-auto">
          <div className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(closest-side at 50% 40%, rgb(${world?.accent ?? '217 160 66'} / 0.14), transparent)` }} aria-hidden="true" />
          <div key={p.narration.id} className="scene-in relative flex min-h-full items-center justify-center">
            <p className="narr mx-auto max-w-[44ch] text-center" style={{ fontSize: 'var(--proj-narr)', lineHeight: PROJECTION_LINE_HEIGHT }}><FollowText id={p.narration.id} text={p.narration.text} /></p>
          </div>
        </div>
      </main>

      <footer className="relative z-10 space-y-3 border-t border-line px-4 py-3">
        <div className="mx-auto flex w-fit rounded-xl border border-line p-0.5" role="group" aria-label="Modo de decisión">
          {([['conjunta', 'Decisión conjunta'], ['moviles', 'Cada jugador en su móvil']] as const).map(([id, label]) => (
            <button key={id} className={`rounded-lg px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] ${mode === id ? 'seg-on text-fg' : 'text-mute'}`} aria-pressed={mode === id} onClick={() => mode !== id && setMode(toggleMode(mode))}>{label}</button>
          ))}
        </div>
        <div className="mx-auto max-h-[32vh] max-w-4xl overflow-y-auto desk:max-w-6xl">{mode === 'conjunta' ? p.joint : p.mobile}</div>
      </footer>

      {panel === 'ambiente' && <Modal title="Ambiente" onClose={() => setPanel(null)}><AmbientPlayer /></Modal>}
      {panel === 'qr' && p.code && (
        <Modal title="Mesa para móviles" onClose={() => setPanel(null)}>
          <div className="text-center">
            {p.hostToken && (
              <div className="mx-auto mb-3 flex w-fit rounded-xl border border-line p-0.5" role="tablist" aria-label="Tipo de QR">
                {([['jugadores', 'Jugadores'], ['anfitrion', 'Mi mando (Anfitrión)']] as const).map(([id, label]) => (
                  <button key={id} role="tab" aria-selected={qrTab === id} className={`rounded-lg px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] ${qrTab === id ? 'seg-on text-fg' : 'text-mute'}`} onClick={() => setQrTab(id)}>{label}</button>
                ))}
              </div>
            )}
            {qrTab === 'anfitrion' && p.hostToken ? (
              <>
                <p className="display text-3xl">Mi mando</p>
                {hostSvg && <div role="img" aria-label={`QR de mi mando de anfitrión, mesa ${p.code}`} className="mx-auto my-3 h-64 w-64 overflow-hidden rounded-xl [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: hostSvg }} />}
                <p className="text-xs text-mute">Solo para ti: juegas tu personaje y controlas la mesa desde tu móvil, sin ocupar otro asiento. No lo compartas.</p>
                <p className="mt-2 break-all text-xs text-mute" data-testid="host-link">{hostQrUrl(p.code, p.hostToken)}</p>
              </>
            ) : (
              <>
                <p className="display text-5xl tracking-widest">{p.code}</p>
                {svg && <div role="img" aria-label={`QR de la mesa ${p.code}`} className="mx-auto my-3 h-64 w-64 overflow-hidden rounded-xl [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />}
                <p className="break-all text-xs text-mute">{roomQrUrl(p.code)}</p>
              </>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
