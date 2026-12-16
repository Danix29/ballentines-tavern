import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { OFFICIAL_URL, RELEASES_URL, qrSvg } from '@/services/share';

/** Enlace oficial, compartir nativo, APK de Android y QR generado en el propio dispositivo. */
export function ShareSection() {
  const [svg, setSvg] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => void qrSvg(OFFICIAL_URL).then(setSvg).catch(() => setMsg('No se pudo generar el QR.')), []);
  const copy = () => void navigator.clipboard.writeText(OFFICIAL_URL).then(() => setMsg('Enlace copiado.')).catch(() => setMsg('No se pudo copiar el enlace.'));
  const share = async () => {
    const data = { title: "Ballentine's Tavern", text: 'Rol narrativo en castellano', url: OFFICIAL_URL };
    try {
      if (Capacitor.isNativePlatform()) await (await import('@capacitor/share')).Share.share(data);
      else await navigator.share(data);
    } catch {
      /* cancelado por el usuario */
    }
  };
  const canShare = Capacitor.isNativePlatform() || (typeof navigator !== 'undefined' && 'share' in navigator);
  return (
    <div className="text-center">
      {svg && <div role="img" aria-label="Código QR del enlace de Ballentine's Tavern" className="mx-auto h-44 w-44 overflow-hidden rounded-xl [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />}
      <p className="mt-3 break-all text-xs text-mute">{OFFICIAL_URL}</p>
      <div className="mt-3 flex gap-2">
        <button className="btn flex-1" onClick={copy}>Copiar enlace</button>
        {canShare && <button className="btn-primary flex-1" onClick={() => void share()}>Compartir</button>}
      </div>
      <a className="mt-3 block text-[11px] uppercase tracking-[0.14em] text-mute underline underline-offset-4" href={RELEASES_URL} target="_blank" rel="noopener noreferrer">Descargas para Android</a>
      {msg && <p className="mt-2 text-xs text-mute">{msg}</p>}
    </div>
  );
}
