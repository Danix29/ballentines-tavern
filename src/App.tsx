import { Suspense, lazy, useEffect, useState } from 'react';
import type { CampaignConfig, Character } from '@/core/schemas/state';
import type { PlayMode } from '@/features/creator/CampaignCreator';
import { Shell, type Tab } from '@/features/home/Shell';
import type { WorldPick } from '@/features/home/WorldsTab';
import { NicknameGate } from '@/features/home/NicknameGate';
import { Toast } from '@/ui/Toast';
import { OfflineBanner } from '@/ui/OfflineBanner';
import { humanError } from '@/core/humanError';
import { addMyCharacter, createDemoCampaign, createLocalCampaign, createOnlineCampaign, joinByCode, openLocalCampaign, openRoom } from '@/features/session/flows';
import { applyTheme } from '@/features/themes/themes';
import { OTA_REPO, confirmBoot } from '@/features/ota/updater';
import { supabaseConfigured } from '@/services/supabase/config';
import { deviceId } from '@/features/session/flows';
import { useSession } from '@/store/session';
import { cleanRoomUrl, parseHostToken, parseRoomLink } from '@/core/roomLink';
import { useSettings } from '@/store/settings';
import { keyRing } from '@/store/runtime';
import { loadRemoteFlags } from '@/core/flags';
import { log } from '@/core/logger';
import { Screen } from '@/ui/kit';
import { ErrorBoundary } from '@/ui/ErrorBoundary';
import { db } from '@/services/storage/db';
import { keepScreenOn } from '@/services/wakeLock';
import { initialTab, rememberTab } from '@/services/lastTab';

// Pantallas secundarias: cada una en su propio chunk (arranque y OTA más ligeros).
const PlayTab = lazy(() => import('@/features/home/PlayTab').then((m) => ({ default: m.PlayTab })));
const DiceTab = lazy(() => import('@/features/home/DiceTab').then((m) => ({ default: m.DiceTab })));
const TablesTab = lazy(() => import('@/features/home/TablesTab').then((m) => ({ default: m.TablesTab })));
const RiddlesTab = lazy(() => import('@/features/home/RiddlesTab').then((m) => ({ default: m.RiddlesTab })));
const ChroniclesTab = lazy(() => import('@/features/home/ChroniclesTab').then((m) => ({ default: m.ChroniclesTab })));
const AccountScreen = lazy(() => import('@/features/home/AccountScreen').then((m) => ({ default: m.AccountScreen })));
const SettingsScreen = lazy(() => import('@/features/settings/SettingsScreen').then((m) => ({ default: m.SettingsScreen })));
const SessionScreen = lazy(() => import('@/features/session/SessionScreen').then((m) => ({ default: m.SessionScreen })));
const JoinScreen = lazy(() => import('@/features/presentation/JoinScreen'));
const ControllerView = lazy(() => import('@/features/presentation/ControllerView'));
const StoriesTab = lazy(() => import('@/features/stories/StoriesTab').then((m) => ({ default: m.StoriesTab })));
const StoryPlayer = lazy(() => import('@/features/stories/StoryPlayer').then((m) => ({ default: m.StoryPlayer })));
const CampaignCreator = lazy(() => import('@/features/creator/CampaignCreator').then((m) => ({ default: m.CampaignCreator })));
const CharacterCreator = lazy(() => import('@/features/creator/CharacterCreator').then((m) => ({ default: m.CharacterCreator })));
const WorldCreator = lazy(() => import('@/features/creator/WorldCreator').then((m) => ({ default: m.WorldCreator })));
const WorldsTab = lazy(() => import('@/features/home/WorldsTab').then((m) => ({ default: m.WorldsTab })));
const FreeRoller = lazy(() => import('@/features/dice3d/FreeRoller').then((m) => ({ default: m.FreeRoller })));

type View =
  | { name: 'home' }
  | { name: 'settings' }
  | { name: 'account' }
  | { name: 'newWorld' }
  | { name: 'dice' }
  | { name: 'newCampaign' }
  | { name: 'newChar'; cfg: CampaignConfig; mode: PlayMode; chars: Character[] }
  | { name: 'morePlayers'; cfg: CampaignConfig; chars: Character[] }
  | { name: 'joinChar' }
  | { name: 'session' }
  | { name: 'story'; runId: string }
  | { name: 'join'; code: string }
  | { name: 'mando'; code: string; hostToken?: string };

function Fallback() {
  return <div className="flex h-full items-center justify-center text-mute" role="status"><p className="animate-pulse">Cargando…</p></div>;
}

export default function App() {
  return <><OfflineBanner /><Toast /><Suspense fallback={<Fallback />}><AppInner /></Suspense></>;
}

function AppInner() {
  // Enlace o QR de sala (?sala=CODIGO): se lee una vez y se limpia de la barra de direcciones.
  const [view, setView] = useState<View>(() => {
    const code = parseRoomLink(window.location.search);
    const hostToken = parseHostToken(window.location.search);
    if (code && hostToken) return { name: 'mando', code, hostToken };
    return code ? { name: 'join', code } : { name: 'home' };
  });
  useEffect(() => {
    if (parseRoomLink(window.location.search)) window.history.replaceState(null, '', cleanRoomUrl(window.location.href));
  }, []);
  const [back, setBack] = useState<'home' | 'session' | 'account' | { name: 'story'; runId: string }>('home');
  const [tab, setTab] = useState<Tab>(initialTab);
  useEffect(() => { rememberTab(tab); }, [tab]);
  const [newOpts, setNewOpts] = useState<{ prefill?: WorldPick; mode?: PlayMode }>({});
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const s = useSettings();
  const nick = s.nickname || 'Viajero';

  useEffect(() => {
    document.documentElement.dataset.saver = s.powerSave ? '1' : '0';
    applyTheme(s.theme, s.customAccent, s.highContrast, { contrast: s.customContrast, border: s.customBorder });
    const r = document.documentElement;
    r.style.setProperty('--narr-size', `${s.fontSize}px`);
    r.style.setProperty('--narr-lh', String(s.lineHeight));
    r.style.setProperty('--col-w', `${s.columnWidth}px`);
    r.dataset.dyslexia = s.dyslexiaFont ? '1' : '0';
  }, [s.theme, s.customAccent, s.highContrast, s.fontSize, s.lineHeight, s.dyslexiaFont, s.columnWidth, s.customContrast, s.customBorder, s.powerSave]);

  // Pantalla encendida (se recupera al volver a primer plano).
  useEffect(() => {
    if (s.keepAwake) return keepScreenOn();
  }, [s.keepAwake]);

  useEffect(() => {
    void confirmBoot();
    void loadRemoteFlags(OTA_REPO);
    // La copia automática espera a que la app esté en reposo.
    const t = setTimeout(() => void import('@/services/storage/snapshots').then((m) => m.autoSnapshot(useSettings.getState().autoBackup ?? 'semanal')), 8000);
    return () => clearTimeout(t);
  }, []);

  const guard = async (fn: () => Promise<void>) => {
    setLoading(true);
    setErr('');
    try {
      await fn();
    } catch (e) {
      log.error('app', 'Acción fallida', (e as Error).message);
      setErr(humanError(e));
      setView({ name: 'home' });
    } finally {
      setLoading(false);
    }
  };

  const exitSession = () => {
    useSession.getState().close();
    setView({ name: 'home' });
  };

  const finishCampaign = (cfg: CampaignConfig, mode: PlayMode, chars: Character[]) =>
    guard(async () => {
      if (mode === 'solo' || mode === 'passplay') await createLocalCampaign(cfg, mode, chars, nick);
      else await createOnlineCampaign(cfg, mode === 'asincrono' ? 'esperar' : mode, (ownerId) => ({ ...(chars[0] as Character), ownerId }), nick);
      setView({ name: 'session' });
    });

  const onCharDone = (ch: Character, v: Extract<View, { name: 'newChar' }>) => {
    const chars = [...v.chars, ch];
    if (v.mode === 'passplay') return setView({ name: 'morePlayers', cfg: v.cfg, chars });
    void finishCampaign(v.cfg, v.mode, chars);
  };

  if (loading) return <div className="flex h-full items-center justify-center text-mute" role="status"><p className="animate-pulse">Entrando a la taberna…</p></div>;

  const openSettings = () => { setBack('home'); setView({ name: 'settings' }); };
  switch (view.name) {
    case 'settings':
      return <SettingsScreen onBack={() => setView(typeof back === 'object' ? back : back === 'session' ? { name: 'session' } : back === 'account' ? { name: 'account' } : { name: 'home' })} />;
    case 'newWorld':
      return <WorldCreator onOpenSettings={openSettings} onCancel={() => setView({ name: 'home' })} onDone={() => { setTab('Mundos'); setView({ name: 'home' }); }} />;
    case 'account':
      return <AccountScreen onBack={() => setView({ name: 'home' })} onConfig={() => { setBack('account'); setView({ name: 'settings' }); }} />;
    case 'dice':
      return <Suspense fallback={null}><FreeRoller onBack={() => setView({ name: 'home' })} /></Suspense>;
    case 'newCampaign':
      return <CampaignCreator onOpenSettings={openSettings} prefill={newOpts.prefill} initialMode={newOpts.mode} onlineAvailable={supabaseConfigured} onCancel={() => setView({ name: 'home' })} onDone={(cfg, mode) => setView({ name: 'newChar', cfg, mode, chars: [] })} />;
    case 'newChar':
      return <CharacterCreator onOpenSettings={openSettings} ownerId={deviceId()} onCancel={() => setView({ name: 'newCampaign' })} onDone={(ch) => onCharDone(ch, view)} />;
    case 'morePlayers':
      return (
        <Screen title="Pass & Play" onBack={() => setView({ name: 'home' })}>
          <p className="mb-3 text-sm">Jugadores creados: {view.chars.map((c) => c.name).join(', ')}</p>
          <button className="btn mb-2 w-full" onClick={() => setView({ name: 'newChar', cfg: view.cfg, mode: 'passplay', chars: view.chars })}>Añadir otro jugador</button>
          <button className="btn-primary w-full" onClick={() => void finishCampaign(view.cfg, 'passplay', view.chars)}>Empezar la partida</button>
        </Screen>
      );
    case 'joinChar':
      return <CharacterCreator ownerId={useSession.getState().backend?.myId ?? ''} onCancel={exitSession} onDone={(ch) => void guard(async () => { await addMyCharacter(ch); setView({ name: 'session' }); })} />;
    case 'join':
      return <JoinScreen code={view.code} onCancel={() => setView({ name: 'home' })} onController={() => setView({ name: 'mando', code: view.code })} onFull={() => void guard(async () => { const r = await joinByCode(view.code, useSettings.getState().nickname || 'Viajero', false); setView(r.needsCharacter ? { name: 'joinChar' } : { name: 'session' }); })} />;
    case 'mando':
      return <ErrorBoundary label="mando"><ControllerView code={view.code} hostToken={view.hostToken} onExit={() => setView({ name: 'home' })} /></ErrorBoundary>;
    case 'story':
      return <ErrorBoundary label="historia"><StoryPlayer runId={view.runId} onExit={() => { setTab('Historias'); setView({ name: 'home' }); }} onAI={() => setView({ name: 'session' })} onOpenSettings={() => { setBack({ name: 'story', runId: view.runId }); setView({ name: 'settings' }); }} /></ErrorBoundary>;
    case 'session':
      return <ErrorBoundary label="partida"><SessionScreen onExit={exitSession} onOpenSettings={() => { setBack('session'); setView({ name: 'settings' }); }} /></ErrorBoundary>;
    default: {
      if (!s.nickname.trim()) return <NicknameGate onSet={(n) => s.set({ nickname: n })} />;
      const startNew = (opts: { prefill?: WorldPick; mode?: PlayMode } = {}) => {
        setNewOpts(opts);
        setView({ name: 'newCampaign' });
      };
      return (
        <Shell tab={tab} onTab={setTab} onAccount={() => setView({ name: 'account' })}>
          {err && <button type="button" role="alert" className="mb-3 w-full rounded-2xl border border-danger/40 p-3 text-center text-xs text-danger" onClick={() => setErr('')}>{err}<span className="mt-1 block text-mute">Tocar para cerrar</span></button>}
          <ErrorBoundary key={tab} label={`pestaña ${tab}`} compact>
          {tab === 'Jugar' && (
            <PlayTab
              onNew={() => startNew()}
              onDemo={() => void guard(async () => { await createDemoCampaign(nick); setView({ name: 'session' }); })}
              onOpenLocal={(id) => void guard(async () => { await openLocalCampaign(id); await db.campaigns.update(id, { updatedAt: Date.now() }); setView({ name: 'session' }); })}
            />
          )}
          {tab === 'Historias' && <Suspense fallback={<Fallback />}><StoriesTab onPlay={(runId) => setView({ name: 'story', runId })} onAI={() => setView({ name: 'session' })} /></Suspense>}
          {tab === 'Mundos' && <WorldsTab onStart={(p) => startNew({ prefill: p })} onCreate={() => setView({ name: 'newWorld' })} />}
          {tab === 'Dados' && <DiceTab onLauncher={() => setView({ name: 'dice' })} />}
          {tab === 'Mesas' && (
            <TablesTab
              onCreateOnline={() => startNew({ mode: 'hibrido' })}
              onPassPlay={() => startNew({ mode: 'passplay' })}
              onSettings={() => { setBack('home'); setView({ name: 'settings' }); }}
              onOpenRoom={(id) => void guard(async () => { const r = await openRoom(id, nick); setView(r.needsCharacter ? { name: 'joinChar' } : { name: 'session' }); })}
              onJoin={(code, spectator) => void guard(async () => { const r = await joinByCode(code, nick, spectator); setView(r.needsCharacter ? { name: 'joinChar' } : { name: 'session' }); })}
            />
          )}
          {tab === 'Acertijos' && <RiddlesTab onRumorToCampaign={(p) => startNew({ prefill: p })} />}
          {tab === 'Crónicas' && <ChroniclesTab />}
          </ErrorBoundary>
        </Shell>
      );
    }
  }
}

// keyRing import mantiene el anillo inicializado al arrancar
void keyRing;
