import { useEffect, useState } from 'react';
import { db, type CampaignRow } from '@/services/storage/db';
import { myRooms } from '@/features/session/remoteBackend';
import { supabaseConfigured } from '@/services/supabase/client';
import { ensureSession } from '@/services/supabase/auth';
import { useSettings } from '@/store/settings';
import { keyRing } from '@/store/runtime';
import { Field } from '@/ui/kit';
import { OtaPanel } from '@/features/ota/OtaPanel';

interface Props {
  onNew: () => void;
  onOpenLocal: (id: string) => void;
  onOpenRoom: (id: string) => void;
  onJoin: (code: string, spectator: boolean) => void;
  onDice: () => void;
  onSettings: () => void;
}

export function Home({ onNew, onOpenLocal, onOpenRoom, onJoin, onDice, onSettings }: Props) {
  const { nickname, set } = useSettings();
  const [camps, setCamps] = useState<CampaignRow[]>([]);
  const [rooms, setRooms] = useState<{ id: string; code: string; name: string; pace: string }[]>([]);
  const [code, setCode] = useState('');
  const [spectator, setSpectator] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => void db.campaigns.orderBy('updatedAt').reverse().toArray().then(setCamps), []);
  useEffect(() => {
    if (!supabaseConfigured || !nickname) return;
    void ensureSession(nickname).then(() => myRooms()).then(setRooms).catch((e: Error) => setErr(e.message));
  }, [nickname]);

  if (!nickname.trim()) return <NicknameGate onSet={(n) => set({ nickname: n })} />;

  return (
    <div className="mx-auto flex h-full max-w-lg flex-col overflow-y-auto p-5">
      <header className="mb-5 flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold">🍺 Ballentine&apos;s Tavern</h1>
          <p className="text-sm text-mute">Hola, {nickname}. La chimenea está encendida.</p>
        </div>
        <button className="btn !px-3" onClick={onSettings} aria-label="Ajustes">⚙</button>
      </header>
      {!keyRing.hasAny() && <button className="card mb-4 text-left text-sm" onClick={onSettings}>🔑 Añade tu API Key de Gemini en Ajustes para que el Director pueda narrar.</button>}
      <OtaPanel auto />
      <div className="my-4 grid grid-cols-2 gap-2">
        <button className="btn-primary" onClick={onNew}>＋ Nueva campaña</button>
        <button className="btn" onClick={onDice}>🎲 Mesa de dados</button>
      </div>

      {camps.length > 0 && <h2 className="label">Tus partidas locales</h2>}
      {camps.map((c) => (
        <button key={c.id} className="card mb-2 text-left" onClick={() => onOpenLocal(c.id)}>
          <b>{c.config.title}</b>
          <span className="block text-xs text-mute">{c.mode === 'solo' ? 'Solitario' : 'Pass & Play'} · Cap. {c.config.chapter} · {new Date(c.updatedAt).toLocaleDateString('es-ES')}</span>
        </button>
      ))}

      {supabaseConfigured && (
        <>
          <h2 className="label mt-4">Mesas online</h2>
          {rooms.map((r) => (
            <button key={r.id} className="card mb-2 text-left" onClick={() => onOpenRoom(r.id)}>
              <b>{r.name}</b><span className="block text-xs text-mute">Código {r.code} · {r.pace === 'directo' ? 'En directo' : 'Asíncrono'}</span>
            </button>
          ))}
          <div className="card mt-2">
            <Field label="Unirse con código">
              <input className="input uppercase" value={code} maxLength={8} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABCDE" />
            </Field>
            <label className="mb-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={spectator} onChange={(e) => setSpectator(e.target.checked)} /> Entrar como espectador (sin API Key)</label>
            <button className="btn-primary w-full" disabled={code.length < 4} onClick={() => onJoin(code, spectator)}>Unirme</button>
          </div>
        </>
      )}
      {err && <p className="mt-3 text-xs text-danger">{err}</p>}
    </div>
  );
}

function NicknameGate({ onSet }: { onSet: (n: string) => void }) {
  const [n, setN] = useState('');
  return (
    <div className="mx-auto flex h-full max-w-sm flex-col justify-center p-6">
      <h1 className="mb-1 text-3xl font-bold">🍺 Ballentine&apos;s Tavern</h1>
      <p className="mb-6 text-mute">Rol narrativo en castellano. Elige un apodo y entra.</p>
      <input className="input mb-3" value={n} maxLength={32} onChange={(e) => setN(e.target.value)} placeholder="Tu apodo" autoFocus />
      <button className="btn-primary" disabled={n.trim().length < 1} onClick={() => onSet(n.trim())}>Entrar a la taberna</button>
    </div>
  );
}
