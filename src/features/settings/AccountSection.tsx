import { useEffect, useState } from 'react';
import { currentMe, ensureSession, linkAccount, signInWithEmail, type Me } from '@/services/supabase/auth';
import { supabaseConfigured } from '@/services/supabase/config';
import { useSettings } from '@/store/settings';
import { credentialsError } from '@/core/credentials';
import { humanError } from '@/core/humanError';

export function AccountSection() {
  const nickname = useSettings((s) => s.nickname);
  const set = useSettings((s) => s.set);
  const [me, setMe] = useState<Me | null>(null);
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (supabaseConfigured) void currentMe(nickname).then(setMe).catch(() => setMe(null));
  }, [nickname]);
  const nick = (
    <label className="mb-3 block">
      <span className="label">Apodo</span>
      <input className="input" value={nickname} maxLength={32} onChange={(e) => set({ nickname: e.target.value })} placeholder="Viajero" />
    </label>
  );
  if (!supabaseConfigured) return <div>{nick}<div className="card text-sm text-mute">Multijugador no configurado (ver docs/SUPABASE_SETUP.md).</div></div>;
  const run = async (fn: () => Promise<void>, ok: string) => {
    const invalid = credentialsError(email, pw);
    if (invalid) return setMsg(invalid);
    setBusy(true);
    try { await fn(); setMsg(ok); setMe(await ensureSession(nickname)); } catch (e) { setMsg(humanError(e)); } finally { setBusy(false); }
  };
  return (
    <div>
      {nick}
      <div className="card">
      <h3 className="mb-1 font-semibold">Cuenta</h3>
      <p className="mb-2 text-xs text-mute">{me ? (me.isAnonymous ? 'Sesión anónima: vincula un correo para no perder tus personajes si cambias de móvil.' : `Cuenta: ${me.email}`) : 'Entras como invitado con tu apodo.'}</p>
      <input className="input mb-2" type="email" placeholder="correo" aria-label="Correo" autoCapitalize="none" autoCorrect="off" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      <input className="input mb-2" type="password" placeholder="contraseña (mín. 6)" aria-label="Contraseña" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
      <div className="flex gap-2">
        <button className="btn-primary flex-1" disabled={busy} onClick={() => void run(() => linkAccount(email.trim(), pw), 'Cuenta vinculada. Revisa tu correo si pide confirmación.')}>Vincular cuenta</button>
        <button className="btn flex-1" disabled={busy} onClick={() => void run(() => signInWithEmail(email.trim(), pw), 'Sesión iniciada')}>Entrar</button>
      </div>
      {msg && <p className="mt-2 text-xs text-mute" role="status">{msg}</p>}
      </div>
    </div>
  );
}
