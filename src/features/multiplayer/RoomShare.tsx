import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import QRCode from 'qrcode';
import { inviteUrl } from '@/core/roomCode';
import { log } from '@/core/logger';
import { copyText } from '@/services/clipboard';
import { OFFICIAL_URL } from '@/services/share';

/** Código corto + QR en SVG (bt://join/CODE), generado en local, y enlace de invitación. */
export function RoomShare({ code }: { code: string }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    void QRCode.toString(`bt://join/${code}`, { type: 'svg', margin: 1, color: { dark: '#000000', light: '#ffffff' } })
      .then(setSvg)
      .catch((e: Error) => log.warn('qr', e.message));
  }, [code]);
  const invite = async () => {
    const url = inviteUrl(OFFICIAL_URL, code);
    const data = { title: "Ballentine's Tavern", text: `Únete a mi mesa (${code})`, url };
    try {
      if (Capacitor.isNativePlatform()) await (await import('@capacitor/share')).Share.share(data);
      else if (navigator.share) await navigator.share(data);
      else await copyText(url, 'Enlace de invitación copiado.');
    } catch {
      /* cancelado por el usuario */
    }
  };
  return (
    <div className="mt-4 text-center">
      <p className="label">Código de sala</p>
      <p className="mb-2 select-all text-3xl font-bold tracking-widest">{code}</p>
      {svg && <div role="img" aria-label={`QR de la sala ${code}`} className="mx-auto h-40 w-40 overflow-hidden rounded-xl [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />}
      <div className="mt-2 flex justify-center gap-2">
        <button className="btn" onClick={() => void copyText(code, 'Código copiado.')}>Copiar código</button>
        <button className="btn-primary" onClick={() => void invite()}>Invitar</button>
      </div>
    </div>
  );
}
