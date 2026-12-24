import { useEffect, useState } from 'react';
import type { Character } from '@/core/schemas/state';
import type { StoryCartridge, StoryRun } from '@/core/schemas/story';
import { db } from '@/services/storage/db';
import { useSettings } from '@/store/settings';
import { deviceId } from '@/features/session/flows';
import { friendlyMessage } from '@/core/gemini/errors';
import { WorldArt } from '@/ui/art/worlds';
import { Modal } from '@/ui/kit';
import { CreditsCard } from './CreditsCard';
import { OfflineStoryBackend } from './offlineEngine';
import { StoryProgress } from './StoryProgress';
import { startStoryWithAI } from './aiAdapter';
import { pregen } from './pregen';
import { PREGENS, buildPregen } from '@/core/pregens';

/** Ficha de una historia disponible sin conexión: créditos, personaje y los dos modos de juego. */
export function StoryDetail({ cart, onClose, onPlay, onAI, onDelete }: { cart: StoryCartridge; onClose: () => void; onPlay: (runId: string) => void; onAI: () => void; onDelete?: () => void }) {
  const nickname = useSettings((s) => s.nickname) || 'Viajero';
  const [chars, setChars] = useState<Character[]>([]);
  const [charId, setCharId] = useState('');
  const [runs, setRuns] = useState<StoryRun[]>([]);
  const run = runs.filter((x) => !x.finished).at(-1);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void db.myCharacters.toArray().then(setChars);
    void db.storyRuns.where('storyId').equals(cart.id).sortBy('updatedAt').then(setRuns);
  }, [cart.id]);

  const character = () => chars.find((c) => c.id === charId) ?? (PREGENS.some((p) => p.id === charId) ? buildPregen(charId, deviceId()) : pregen(deviceId(), nickname));
  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMsg('');
    try {
      await fn();
    } catch (e) {
      setMsg(friendlyMessage(e));
      setBusy(false);
    }
  };

  return (
    <Modal title={cart.title} onClose={onClose}>
      <WorldArt settingId={cart.settingId} className="mb-3 h-40 w-full rounded-2xl" />
      <p className="narr mb-1">{cart.summary}</p>
      <p className="mb-3 text-[11px] uppercase tracking-[0.14em] text-mute">Unos {cart.estimatedMinutes} minutos</p>
      <CreditsCard credits={cart.credits} />
      <p className="label mt-4">Personaje</p>
      <div className="mb-4 flex flex-wrap gap-2">
        <button className={`chip ${charId === '' ? 'chip-on' : ''}`} onClick={() => setCharId('')}>{nickname} (prefabricado)</button>
        {PREGENS.map((p) => <button key={p.id} className={`chip ${charId === p.id ? 'chip-on' : ''}`} onClick={() => setCharId(p.id)}>{p.name}</button>)}
        {chars.map((c) => <button key={c.id} className={`chip ${charId === c.id ? 'chip-on' : ''}`} onClick={() => setCharId(c.id)}>{c.name}</button>)}
      </div>
      {run && <button className="btn-primary mb-2 w-full py-3" disabled={busy} onClick={() => onPlay(run.id)}>Continuar sin conexión</button>}
      <button className={`${run ? 'btn' : 'btn-primary'} mb-2 w-full py-3`} disabled={busy} onClick={() => void act(async () => onPlay(await OfflineStoryBackend.start(cart, character())))}>{run ? 'Empezar de nuevo sin conexión' : 'Jugar sin conexión'}</button>
      <button className="btn w-full py-3" disabled={busy} onClick={() => void act(async () => { await startStoryWithAI(cart, character(), nickname); onAI(); })}>Jugar con Director IA</button>
      {msg && <p className="mt-2 text-sm text-danger">{msg}</p>}
      <StoryProgress cart={cart} runs={runs} />
      {onDelete && <button className="mt-4 text-[11px] uppercase tracking-[0.14em] text-danger underline underline-offset-4" onClick={() => window.confirm(`¿Borrar "${cart.title}" y sus partidas sin conexión?`) && onDelete()}>Borrar historia</button>}
    </Modal>
  );
}
