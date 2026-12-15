import { Suspense, lazy, useEffect, useState } from 'react';
import type { CampaignConfig, Character } from '@/core/schemas/state';
import { CampaignCreator, type PlayMode } from '@/features/creator/CampaignCreator';
import { CharacterCreator } from '@/features/creator/CharacterCreator';
import { Home } from '@/features/multiplayer/Home';
import { SettingsScreen } from '@/features/settings/SettingsScreen';
import { SessionScreen } from '@/features/session/SessionScreen';
import { addMyCharacter, createLocalCampaign, createOnlineCampaign, joinByCode, openLocalCampaign, openRoom } from '@/features/session/flows';
import { applyTheme } from '@/features/themes/themes';
import { OTA_REPO, confirmBoot } from '@/features/ota/updater';
import { supabaseConfigured } from '@/services/supabase/client';
import { deviceId } from '@/features/session/flows';
import { useSession } from '@/store/session';
import { useSettings } from '@/store/settings';
import { keyRing } from '@/store/runtime';
import { loadRemoteFlags } from '@/core/flags';
import { log } from '@/core/logger';
import { Screen } from '@/ui/kit';
import { db } from '@/services/storage/db';

const FreeRoller = lazy(() => import('@/features/dice3d/FreeRoller').then((m) => ({ default: m.FreeRoller })));

type View =
  | { name: 'home' }
  | { name: 'settings' }
  | { name: 'dice' }
  | { name: 'newCampaign' }
  | { name: 'newChar'; cfg: CampaignConfig; mode: PlayMode; chars: Character[] }
  | { name: 'morePlayers'; cfg: CampaignConfig; chars: Character[] }
  | { name: 'joinChar' }
  | { name: 'session' };

export default function App() {
  const [view, setView] = useState<View>({ name: 'home' });
  const [back, setBack] = useState<View['name']>('home');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const s = useSettings();
  const nick = s.nickname || 'Viajero';

  useEffect(() => {
    applyTheme(s.theme, s.customAccent, s.highContrast);
    const r = document.documentElement;
    r.style.setProperty('--narr-size', `${s.fontSize}px`);
    r.style.setProperty('--narr-lh', String(s.lineHeight));
    r.dataset.dyslexia = s.dyslexiaFont ? '1' : '0';
  }, [s.theme, s.customAccent, s.highContrast, s.fontSize, s.lineHeight, s.dyslexiaFont]);

  // Pantalla encendida: Wake Lock con re-adquisición al volver a primer plano (el SO lo libera al ocultar la app).
  useEffect(() => {
    if (!s.keepAwake || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let alive = true;
    const acquire = async () => {
      try {
        lock = await navigator.wakeLock.request('screen');
        if (!alive) void lock.release();
      } catch (e) {
        log.warn('wakelock', (e as Error).message);
      }
    };
    const onVis = () => document.visibilityState === 'visible' && void acquire();
    void acquire();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVis);
      void lock?.release();
    };
  }, [s.keepAwake]);

  useEffect(() => {
    void confirmBoot();
    void loadRemoteFlags(OTA_REPO);
  }, []);

  const guard = async (fn: () => Promise<void>) => {
    setLoading(true);
    setErr('');
    try {
      await fn();
    } catch (e) {
      log.error('app', 'Acción fallida', (e as Error).message);
      setErr((e as Error).message);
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
      else await createOnlineCampaign(cfg, mode, (ownerId) => ({ ...(chars[0] as Character), ownerId }), nick);
      setView({ name: 'session' });
    });

  const onCharDone = (ch: Character, v: Extract<View, { name: 'newChar' }>) => {
    const chars = [...v.chars, ch];
    if (v.mode === 'passplay') return setView({ name: 'morePlayers', cfg: v.cfg, chars });
    void finishCampaign(v.cfg, v.mode, chars);
  };

  if (loading) return <div className="flex h-full items-center justify-center text-mute"><p className="animate-pulse">Entrando a la taberna…</p></div>;

  switch (view.name) {
    case 'settings':
      return <SettingsScreen onBack={() => setView(back === 'session' ? { name: 'session' } : { name: 'home' })} />;
    case 'dice':
      return <Suspense fallback={null}><FreeRoller onBack={() => setView({ name: 'home' })} /></Suspense>;
    case 'newCampaign':
      return <CampaignCreator onlineAvailable={supabaseConfigured} onCancel={() => setView({ name: 'home' })} onDone={(cfg, mode) => setView({ name: 'newChar', cfg, mode, chars: [] })} />;
    case 'newChar':
      return <CharacterCreator ownerId={deviceId()} onCancel={() => setView({ name: 'newCampaign' })} onDone={(ch) => onCharDone(ch, view)} />;
    case 'morePlayers':
      return (
        <Screen title="Pass & Play">
          <p className="mb-3 text-sm">Jugadores creados: {view.chars.map((c) => c.name).join(', ')}</p>
          <button className="btn mb-2 w-full" onClick={() => setView({ name: 'newChar', cfg: view.cfg, mode: 'passplay', chars: view.chars })}>＋ Añadir otro jugador</button>
          <button className="btn-primary w-full" onClick={() => void finishCampaign(view.cfg, 'passplay', view.chars)}>Empezar la partida</button>
        </Screen>
      );
    case 'joinChar':
      return <CharacterCreator ownerId={useSession.getState().backend?.myId ?? ''} onCancel={exitSession} onDone={(ch) => void guard(async () => { await addMyCharacter(ch); setView({ name: 'session' }); })} />;
    case 'session':
      return <SessionScreen onExit={exitSession} onOpenSettings={() => { setBack('session'); setView({ name: 'settings' }); }} />;
    default:
      return (
        <>
          {err && <p className="bg-danger/20 p-2 text-center text-xs text-danger" onClick={() => setErr('')}>{err}</p>}
          <Home
            onNew={() => setView({ name: 'newCampaign' })}
            onDice={() => setView({ name: 'dice' })}
            onSettings={() => { setBack('home'); setView({ name: 'settings' }); }}
            onOpenLocal={(id) => void guard(async () => { await openLocalCampaign(id); await db.campaigns.update(id, { updatedAt: Date.now() }); setView({ name: 'session' }); })}
            onOpenRoom={(id) => void guard(async () => { const r = await openRoom(id, nick); setView(r.needsCharacter ? { name: 'joinChar' } : { name: 'session' }); })}
            onJoin={(code, spectator) => void guard(async () => { const r = await joinByCode(code, nick, spectator); setView(r.needsCharacter ? { name: 'joinChar' } : { name: 'session' }); })}
          />
        </>
      );
  }
}

// keyRing import mantiene el anillo inicializado al arrancar
void keyRing;
