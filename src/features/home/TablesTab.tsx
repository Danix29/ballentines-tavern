import { Suspense, lazy, useEffect, useState } from 'react';
import { supabaseConfigured } from '@/services/supabase/config';
import { ensureSession } from '@/services/supabase/auth';
import { myRooms, type RoomSummary } from '@/features/session/remoteBackend';
import { useSettings } from '@/store/settings';
import { keyRing } from '@/store/runtime';
import { humanError } from '@/core/humanError';
import { normalizeRoomCode } from '@/core/roomCode';
import { IconKey, IconPlus, IconUsers, IconD20 } from '@/ui/icons';
import { Eyebrow } from '@/ui/kit';

interface Props {
  onCreateOnline: () => void;
  onPassPlay: () => void;
  onOpenRoom: (id: string) => void;
  onJoin: (code: string, spectator: boolean) => void;
  onSettings: () => void;
}

const QrScanner = lazy(() => import('@/features/multiplayer/QrScanner').then((m) => ({ default: m.QrScanner })));

export function TablesTab({ onCreateOnline, onPassPlay, onOpenRoom, onJoin, onSettings }: Props) {
  const nickname = useSettings((s) => s.nickname);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [err, setErr] = useState('');
  const [code, setCode] = useState('');
  const [spectator, setSpectator] = useState(false);
  const [scan, setScan] = useState(false);
  const hasKey = keyRing.hasAny();

  const [loading, setLoading] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!supabaseConfigured || !nickname) return;
    let alive = true;
    setLoading(true);
    void ensureSession(nickname)
      .then(() => myRooms())
      .then((r) => { if (alive) { setRooms(r); setErr(''); } })
      .catch((e: unknown) => { if (alive) setErr(humanError(e)); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [nickname, attempt]);
  // Al volver a la app (o recuperar la red) la lista se pone al día sola.
  useEffect(() => {
    const again = () => { if (document.visibilityState === 'visible') setAttempt((n) => n + 1); };
    document.addEventListener('visibilitychange', again);
    window.addEventListener('online', again);
    return () => {
      document.removeEventListener('visibilitychange', again);
      window.removeEventListener('online', again);
    };
  }, []);
  const join = () => { if (code.length >= 4) onJoin(code, spectator); };

  return (
    <div className="page">
      <div className="card mt-2 flex items-center gap-3">
        <span className={`flex h-9 w-9 items-center justify-center rounded-full border ${hasKey ? 'border-world/50 text-world' : 'border-line text-mute'}`}><IconKey size={18} /></span>
        <div className="flex-1">
          <p className="text-sm">{hasKey ? 'API Key de Gemini configurada' : 'Sin API Key de Gemini'}</p>
          <p className="text-[11px] uppercase tracking-[0.14em] text-mute">{supabaseConfigured ? (err ? 'Servidor de mesas sin respuesta' : 'Servidor de mesas configurado') : 'Servidor de mesas sin configurar'}</p>
        </div>
        {!hasKey && <button className="text-[11px] font-medium uppercase tracking-[0.14em] underline underline-offset-4" onClick={onSettings}>Añadir</button>}
      </div>

      <div className="mt-4 grid gap-3">
        <button className="card flex items-center gap-3 text-left disabled:opacity-40" disabled={!supabaseConfigured} onClick={onCreateOnline}>
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-world"><IconPlus size={18} /></span>
          <span><span className="block text-[15px]">Crear mesa online</span><span className="text-xs text-mute">En Directo o Asíncrono, con tu clave y la de tus amigos</span></span>
        </button>
        <button className="card flex items-center gap-3 text-left" onClick={onPassPlay}>
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-world"><IconUsers size={18} /></span>
          <span><span className="block text-[15px]">Pass &amp; Play local</span><span className="text-xs text-mute">Varios amigos en un solo móvil, con pantalla de privacidad</span></span>
        </button>
        {supabaseConfigured && (
          <div className="card">
            <label className="label" htmlFor="code">Unirse por código</label>
            <div className="flex flex-wrap gap-2">
              <input id="code" className="input !w-full uppercase tracking-[0.3em]" value={code} onChange={(e) => setCode(normalizeRoomCode(e.target.value))} onKeyDown={(e) => e.key === 'Enter' && join()} placeholder="ABCDE" autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="go" />
              <button className="btn flex-1 whitespace-nowrap" onClick={() => setScan(true)}>Escanear QR</button>
              <button className="btn-primary flex-1" disabled={code.length < 4} onClick={join}>Unirme</button>
            </div>
            <label className="mt-3 flex items-center gap-2 text-sm text-mute"><input type="checkbox" checked={spectator} onChange={(e) => setSpectator(e.target.checked)} /> Entrar como espectador (sin API Key)</label>
          </div>
        )}
      </div>

      <Eyebrow className="mt-8">Mesas activas</Eyebrow>
      {loading && rooms.length === 0 && <p className="mt-3 animate-pulse text-sm text-mute" role="status">Buscando tus mesas…</p>}
      {!loading && !err && rooms.length === 0 && <p className="narr narr-i mt-3 text-mute">{supabaseConfigured ? 'No participas en ninguna mesa.' : 'Configura Supabase para jugar online.'}</p>}
      {rooms.map((r) => (
        <button key={r.id} className="card mt-3 block w-full text-left" onClick={() => onOpenRoom(r.id)}>
          <span className="flex items-center justify-between">
            <span className="display text-xl">{r.name}</span>
            <span className="flex items-center gap-1 text-[11px] uppercase tracking-[0.14em] text-mute"><IconD20 size={14} />{r.code}</span>
          </span>
          <span className="mt-1 block text-[11px] uppercase tracking-[0.14em] text-mute">
            {r.pace === 'directo' ? 'En directo' : `Asíncrono · ronda ${r.roundNo} · ${r.answered} de ${r.players} han respondido`}
            {r.turnState === 'awaiting_ai' ? ' · el Director está escribiendo' : r.pace === 'directo' ? ` · ${r.players} jugadores` : ''}
          </span>
        </button>
      ))}
      {err && <div className="mt-3 text-xs text-danger" role="alert"><p>{err}</p><button className="chip mt-2" onClick={() => setAttempt((n) => n + 1)}>Reintentar</button></div>}
      {scan && <Suspense fallback={null}><QrScanner onClose={() => setScan(false)} onCode={(c) => { setScan(false); onJoin(c, spectator); }} /></Suspense>}
    </div>
  );
}
