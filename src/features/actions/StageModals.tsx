import { useState } from 'react';
import { buildAlbum } from '@/core/album';
import { cachedImage } from '@/features/media/portrait';
import { SFX, playSfx, type Sfx } from '@/services/sfx';
import { saveAndShare } from '@/services/storage/files';
import { Modal } from '@/ui/kit';
import type { ActionCtx } from './types';

export function SfxModal({ ctx }: { ctx: ActionCtx }) {
  const [msg, setMsg] = useState('');
  const fire = (name: Sfx) => {
    playSfx(name);
    if (ctx.remote && ctx.canConfig) void ctx.post(name, { sfx: name }, 'ooc', 'system').catch((e: Error) => setMsg(e.message));
  };
  return (
    <Modal title="Efectos de sonido" onClose={ctx.close}>
      <div className="grid grid-cols-2 gap-2">{SFX.map((n) => <button key={n} className="btn" onClick={() => fire(n)}>{n}</button>)}</div>
      <p className="mt-3 text-xs text-mute">{ctx.remote ? (ctx.canConfig ? 'Suena en toda la mesa, en los móviles que tengan los sonidos activados.' : 'Solo el anfitrión los lanza para todos; los tuyos suenan aquí.') : 'Suena en este dispositivo.'}</p>
      {msg && <p className="mt-2 text-xs text-danger" role="alert">{msg}</p>}
    </Modal>
  );
}

export function AlbumModal({ ctx }: { ctx: ActionCtx }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const { snap } = ctx;
  const make = async () => {
    setBusy(true);
    try {
      const images: Record<string, string> = {};
      for (const m of snap.messages) {
        const src = m.role === 'narrator' ? await cachedImage(`scene:${m.id}`) : undefined;
        if (src) images[m.id] = src;
      }
      const characters = await Promise.all(snap.characters.map(async (c) => ({ name: c.name, concept: c.concept, portrait: await cachedImage(c.portraitKey?.startsWith('portrait:') ? c.portraitKey : `portrait:${c.id}`) })));
      await saveAndShare(`${snap.config.title}.html`, buildAlbum({ title: snap.config.title, characters, messages: snap.messages, images }), 'text/html');
      setMsg('Álbum listo. Se abre en cualquier navegador y se puede imprimir.');
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title="Álbum de la campaña" onClose={ctx.close}>
      <p className="narr mb-4">Toda la historia en una página: personajes, escenas, tiradas e ilustraciones. Los susurros y la charla de mesa se quedan fuera.</p>
      <button className="btn-primary w-full" disabled={busy} onClick={() => void make()}>{busy ? 'Encuadernando…' : 'Crear álbum'}</button>
      {msg && <p className="mt-2 text-xs text-mute" role="status">{msg}</p>}
    </Modal>
  );
}
