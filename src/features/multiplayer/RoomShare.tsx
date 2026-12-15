import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** Código corto + QR (bt://join/CODE) para invitar a la mesa. */
export function RoomShare({ code }: { code: string }) {
  const [qr, setQr] = useState('');
  useEffect(() => void QRCode.toDataURL(`bt://join/${code}`, { margin: 1, width: 200, color: { dark: '#000000', light: '#ffffff' } }).then(setQr), [code]);
  return (
    <div className="mt-4 text-center">
      <p className="label">Código de sala</p>
      <p className="mb-2 text-3xl font-bold tracking-widest">{code}</p>
      {qr && <img src={qr} alt={`QR de la sala ${code}`} className="mx-auto h-40 w-40 rounded-xl" />}
      <button className="btn mt-2" onClick={() => void navigator.clipboard.writeText(code)}>Copiar código</button>
    </div>
  );
}
