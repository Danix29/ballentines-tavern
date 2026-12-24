import { useBack } from '@/services/back';
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { SETTINGS } from '@/core/templates';
import { applyWorldAccent } from '@/core/world';
import { friendlyMessage } from '@/core/gemini/errors';
import { TRAIT_LABEL, type Message } from '@/core/schemas/state';
import type { StoryRun } from '@/core/schemas/story';
import { speakMessage, stopSpeaking } from '@/services/tts';
import { useToast } from '@/services/notify';
import { useProfile } from '@/store/profile';
import { useSettings } from '@/store/settings';
import { ChatLog } from '@/features/session/ChatLog';
import { SheetView } from '@/features/session/panels';
import { IconBack, IconMenu } from '@/ui/icons';
import { Modal } from '@/ui/kit';
import { ErrorBoundary } from '@/ui/ErrorBoundary';
import { CreditsCard } from './CreditsCard';
import { OfflineStoryBackend, historyMessages, nodeOf, visibleChoices } from './offlineEngine';
import { handoffOfflineRunToAI, settingsActionFor } from './aiAdapter';
import { closeProjection, openProjection, usePresentation } from '@/features/presentation/store';

const RollOverlay = lazy(() => import('@/features/dice3d/RollOverlay').then((m) => ({ default: m.RollOverlay })));
const StoryProjection = lazy(() => import('@/features/presentation/StoryProjection'));
const FreeRoller = lazy(() => import('@/features/dice3d/FreeRoller').then((m) => ({ default: m.FreeRoller })));
const ENDING = { victory: 'Victoria', defeat: 'Derrota', neutral: 'Final agridulce' } as const;
type Panel = 'menu' | 'sheet' | 'credits' | 'marks';

/** Libro-juego sin conexión: decisiones táctiles, tiradas en 3D y salto al Director IA. */
export function StoryPlayer({ runId, onExit, onAI, onOpenSettings }: { runId: string; onExit: () => void; onAI: () => void; onOpenSettings: () => void }) {
  useBack(onExit, true, false);
  const [backend, setBackend] = useState<OfflineStoryBackend>();
  const [run, setRun] = useState<StoryRun>();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [rolling, setRolling] = useState(false);
  const [dice, setDice] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const projecting = usePresentation((s) => s.open);
  const busyRef = useRef(false);
  const readMode = useSettings((s) => s.readMode);
  const setSettings = useSettings((s) => s.set);
  const moments = useProfile((s) => s.moments);
  const toggleMoment = useProfile((s) => s.toggleMoment);
  const toast = (m: string, action?: { label: string; run: () => void }) => useToast.getState().show(m, action);

  useEffect(() => {
    let alive = true;
    void OfflineStoryBackend.open(runId)
      .then((b) => {
        if (!alive) return;
        setBackend(b);
        setRun(b.run);
      })
      .catch((e: Error) => setError(e.message));
    return () => {
      alive = false;
      closeProjection();
      stopSpeaking();
    };
  }, [runId]);
  const settingId = backend?.cartridge.settingId;
  useEffect(() => {
    applyWorldAccent(SETTINGS.find((t) => t.id === settingId)?.accent);
    return () => applyWorldAccent(undefined);
  }, [settingId]);

  if (!backend || !run)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-mute">
        <p>{error || 'Abriendo la historia…'}</p>
        {error && <button className="btn" onClick={onExit}>Volver</button>}
      </div>
    );
  if (dice) return <Suspense fallback={null}><FreeRoller onBack={() => setDice(false)} /></Suspense>;

  const cart = backend.cartridge;
  const node = nodeOf(cart, run.currentNodeId);
  const pending = run.pendingCheck ? node.choices.find((c) => c.id === run.pendingCheck!.choiceId)?.check : undefined;
  const choices = visibleChoices(cart, run);
  const mine = moments.filter((m) => m.campaignId === run.id);
  /** Serializa las acciones: un doble toque no avanza dos veces ni crea dos campañas. */
  const exclusive = (fn: () => Promise<void>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    void fn().finally(() => {
      busyRef.current = false;
      setBusy(false);
    });
  };
  const step = (action: () => Promise<StoryRun>) => exclusive(() => action().then(setRun).catch((e: Error) => toast(e.message)));
  const mark = (m: Message) => toast(toggleMoment({ campaign: cart.title, campaignId: run.id, messageId: m.id, author: 'Narrador', text: m.text.slice(0, 280) }) ? 'Pasaje marcado.' : 'Marcador quitado.');
  const handoff = () =>
    exclusive(() =>
      handoffOfflineRunToAI(run, cart)
        .then(() => onAI())
        .catch((e: unknown) => toast(friendlyMessage(e), settingsActionFor(onOpenSettings))),
    );
  const jump = (id?: string) => {
    setPanel(null);
    setTimeout(() => document.getElementById(`msg-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
  };
  const menu: [string, () => void][] = [
    ['Continuar con el Director IA', handoff],
    ['Proyectar', () => { setPanel(null); openProjection(); }],
    ['Ficha', () => setPanel('sheet')],
    ['Mesa de dados', () => { setPanel(null); setDice(true); }],
    [`Marcadores (${mine.length})`, () => setPanel('marks')],
    [readMode === 'novela' ? 'Ver en modo Tarjetas' : 'Ver en modo Novela', () => { setSettings({ readMode: readMode === 'novela' ? 'tarjetas' : 'novela' }); setPanel(null); }],
    ['Créditos de la historia', () => setPanel('credits')],
  ];

  return (
    <div className="relative flex h-full flex-col">
      <header className="flex items-center gap-1 px-3 py-2">
        <button className="flex h-11 w-11 items-center justify-center rounded-full text-mute" onClick={onExit} aria-label="Salir de la historia"><IconBack size={20} /></button>
        <div className="min-w-0 flex-1 text-center">
          <p className="display truncate text-xl leading-tight">{cart.title}</p>
          <p className="truncate text-[10px] uppercase tracking-[0.08em] text-mute">{[node.title ?? 'Sin conexión', node.atmosphere].filter(Boolean).join(' · ')}</p>
        </div>
        <button className="flex h-9 w-9 items-center justify-center rounded-full text-mute" onClick={() => setPanel('menu')} aria-label="Más"><IconMenu size={20} /></button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <ChatLog messages={historyMessages(run)} meId={backend.myId} mode={readMode} markedIds={new Set(mine.map((m) => m.messageId!))} onSpeak={(m) => void speakMessage(m.id, m.text, (t) => toast(t), { style: SETTINGS.find((t) => t.id === cart.settingId)?.tagline })} onMark={mark} />
      </div>
      <div className="max-h-[45%] space-y-2 overflow-y-auto border-t border-line p-3 md:px-[max(0.75rem,calc((100%_-_48rem)/2))]">
        {run.finished ? (
          <>
            <p className="display text-center text-2xl text-world">{ENDING[run.finished]}</p>
            <button className="btn-primary w-full py-3" disabled={busy} onClick={handoff}>Continuar con el Director IA</button>
            <button className="btn w-full" onClick={() => setPanel('credits')}>Créditos de la historia</button>
          </>
        ) : pending ? (
          <>
            <p className="text-center text-sm">{pending.label} · {TRAIT_LABEL[pending.stat]} · CD {pending.dc}</p>
            <button className="btn-primary w-full py-3" disabled={busy} onClick={() => setRolling(true)}>Lanzar los dados</button>
            <button className="btn w-full !py-2 text-xs" disabled={busy} onClick={() => step(() => backend.cancelCheck())}>Elegir otra cosa</button>
          </>
        ) : (
          <>
            {choices.map((c) => (
              <button key={c.id} className="card block min-h-[44px] w-full !py-3 text-left text-sm disabled:opacity-50" disabled={busy} onClick={() => step(() => backend.choose(c.id))}>
                {c.label}
                {c.check && <span className="ml-2 text-[10px] uppercase tracking-[0.12em] text-world">{TRAIT_LABEL[c.check.stat]} · CD {c.check.dc}</span>}
              </button>
            ))}
            {choices.length === 0 && <p className="text-center text-sm text-mute">No queda ningún camino desde aquí.</p>}
            <button className="w-full text-center text-[11px] uppercase tracking-[0.14em] text-mute underline underline-offset-4" onClick={() => setPanel('credits')}>Créditos de la historia</button>
          </>
        )}
      </div>

      {projecting && (
        <Suspense fallback={null}>
          <ErrorBoundary label="proyección" compact>
            <StoryProjection
              title={cart.title}
              sceneTitle={node.title}
              settingId={cart.settingId}
              sceneId={`${run.currentNodeId}:${run.history.length}`}
              text={node.text}
              options={run.finished || pending ? [] : choices.map((c) => c.label)}
              ending={run.finished ? ENDING[run.finished] : undefined}
              pending={pending ? `Lanzar: ${pending.label} (CD ${pending.dc})` : undefined}
              busy={busy}
              onPick={(i) => { const c = choices[i]; if (c) step(() => backend.choose(c.id)); }}
              onRoll={() => setRolling(true)}
              onExit={closeProjection}
            />
          </ErrorBoundary>
        </Suspense>
      )}

      {panel === 'menu' && (
        <Modal title="Más" onClose={() => setPanel(null)}>
          {menu.map(([label, fn]) => <button key={label} disabled={busy && fn === handoff} className="card mb-2 block w-full text-left disabled:opacity-50" onClick={fn}>{label}</button>)}
        </Modal>
      )}
      {panel === 'sheet' && (
        <Modal title="Ficha" onClose={() => setPanel(null)}>
          {run.inventory.length > 0 && <p className="mb-3 text-sm">Inventario: {run.inventory.join(', ')}</p>}
          <SheetView ch={run.character} onOpenSettings={onOpenSettings} />
        </Modal>
      )}
      {panel === 'credits' && <Modal title="Créditos" onClose={() => setPanel(null)}><CreditsCard credits={cart.credits} /></Modal>}
      {panel === 'marks' && (
        <Modal title="Marcadores" onClose={() => setPanel(null)}>
          {mine.length === 0 && <p className="text-sm text-mute">Aún no has marcado ningún pasaje.</p>}
          {mine.map((m) => <button key={m.id} className="card mb-2 block w-full text-left" onClick={() => jump(m.messageId)}><span className="narr line-clamp-3 !text-sm">{m.text}</span></button>)}
        </Modal>
      )}
      {rolling && pending && (
        <Suspense fallback={null}>
          <ErrorBoundary compact label="tirada">
            <RollOverlay
              plan={{ label: pending.label, modifier: run.character.traits[pending.stat] ?? 0, advantage: 'none', difficulty: 'normal', system: 'd20-ligero', dc: pending.dc, reason: `${TRAIT_LABEL[pending.stat]} · CD ${pending.dc}` }}
              onClose={(o) => {
                setRolling(false);
                if (!o) return;
                useProfile.getState().recordRoll(o.degree);
                step(() => backend.resolveCheck({ die: o.kept, total: o.total }));
              }}
            />
          </ErrorBoundary>
        </Suspense>
      )}
    </div>
  );
}
