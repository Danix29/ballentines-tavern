import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** Código corto + QR en SVG (bt://join/CODE), generado en local. */
export function RoomShare({ code }: { code: string }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    void QRCode.toString(`bt://join/${code}`, { type: 'svg', margin: 1, color: { dark: '#000000', light: '#ffffff' } }).then(setSvg);
  }, [code]);
  return (
    <div className="mt-4 text-center">
      <p className="label">Código de sala</p>
      <p className="mb-2 text-3xl font-bold tracking-widest">{code}</p>
      {svg && <div role="img" aria-label={`QR de la sala ${code}`} className="mx-auto h-40 w-40 overflow-hidden rounded-xl [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />}
      <button className="btn mt-2" onClick={() => void navigator.clipboard.writeText(code)}>Copiar código</button>
    </div>
  );
}
