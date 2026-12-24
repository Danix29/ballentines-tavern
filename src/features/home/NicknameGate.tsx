import { useState } from 'react';
import { AmbientBackdrop } from '@/ui/AmbientBackdrop';

export function NicknameGate({ onSet }: { onSet: (n: string) => void }) {
  const [n, setN] = useState('');
  return (
    <div className="relative h-full">
      <AmbientBackdrop />
      <form className="relative z-10 mx-auto flex h-full max-w-sm flex-col justify-center px-6" onSubmit={(e) => { e.preventDefault(); if (n.trim()) onSet(n.trim()); }}>
        <h1 className="display text-5xl leading-none">Ballentine&apos;s Tavern</h1>
        <p className="narr narr-i mb-8 mt-3 text-mute">Rol narrativo en castellano. La chimenea está encendida; dinos cómo te llamas.</p>
        <input className="input mb-3" value={n} maxLength={32} onChange={(e) => setN(e.target.value)} placeholder="Tu apodo" aria-label="Tu apodo" enterKeyHint="go" autoComplete="nickname" autoFocus />
        <button className="btn-primary py-3.5" disabled={!n.trim()} type="submit">Entrar a la taberna</button>
      </form>
    </div>
  );
}
