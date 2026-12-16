import { useState } from 'react';
import { useSettings } from '@/store/settings';
import { Field, Screen } from '@/ui/kit';

/** Entrada desde el enlace o QR de una sala: como mando de la pantalla proyectada o en la partida completa. */
export default function JoinScreen({ code, onController, onFull, onCancel }: { code: string; onController: () => void; onFull: () => void; onCancel: () => void }) {
  const nickname = useSettings((s) => s.nickname);
  const set = useSettings((s) => s.set);
  const [name, setName] = useState(nickname);
  const go = (next: () => void) => {
    set({ nickname: name.trim() });
    next();
  };
  return (
    <Screen title="Unirse a la mesa" onBack={onCancel}>
      <p className="display mb-4 text-center text-5xl tracking-widest">{code}</p>
      <Field label="Tu apodo"><input className="input" value={name} maxLength={32} onChange={(e) => setName(e.target.value)} placeholder="Cómo te llamas" /></Field>
      <button className="btn-primary mb-3 w-full py-4 text-[15px]" disabled={!name.trim()} onClick={() => go(onController)}>Entrar como mando</button>
      <p className="mb-4 text-center text-xs text-mute">Si estáis viendo la partida en una pantalla grande: tu móvil solo sirve para decidir.</p>
      <button className="btn w-full py-3" disabled={!name.trim()} onClick={() => go(onFull)}>Entrar en la partida completa</button>
    </Screen>
  );
}
