import { parseRoomLink } from '@/core/roomLink';
import { useEffect, useRef, useState } from 'react';
import { Modal } from '@/ui/kit';

interface Detector { detect(src: CanvasImageSource): Promise<{ rawValue: string }[]> }
declare const BarcodeDetector: (new (o: { formats: string[] }) => Detector) | undefined;

/** Extrae el código de sala de un QR (bt://join/ABCDE) o de un texto con el código. */
export const parseJoinCode = (raw: string): string | null => {
  const linked = parseRoomLink(raw.trim().startsWith('http') ? raw.trim() : '');
  if (linked) return linked;
  const m = /^bt:\/\/join\/([A-Za-z0-9]{4,8})$/.exec(raw.trim()) ?? /^([A-Za-z0-9]{4,8})$/.exec(raw.trim());
  return m ? (m[1] as string).toUpperCase() : null;
};

/** Escáner de QR con la cámara (BarcodeDetector del WebView). Si no hay soporte, se explica y se pide escribir el código. */
export function QrScanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState('');
  // onCode puede cambiar en cada render del padre: se guarda en una ref para no reiniciar la cámara.
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;
  useEffect(() => {
    if (typeof BarcodeDetector === 'undefined') {
      setErr('Tu dispositivo no puede leer códigos QR desde la app. Escribe el código de la sala.');
      return;
    }
    let stream: MediaStream | null = null;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = () => stream?.getTracks().forEach((t) => t.stop());
    const detector = new BarcodeDetector({ formats: ['qr_code'] });
    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!alive || !video.current) return stream.getTracks().forEach((t) => t.stop());
        video.current.srcObject = stream;
        await video.current.play();
        const tick = async () => {
          if (!alive || !video.current) return;
          const found = await detector.detect(video.current).catch(() => []);
          const code = found.map((f) => parseJoinCode(f.rawValue)).find(Boolean);
          if (code) {
            alive = false;
            stop(); // la cámara se apaga en cuanto hay un código válido
            return onCodeRef.current(code);
          }
          timer = setTimeout(() => void tick(), 300);
        };
        void tick();
      } catch {
        setErr('No se pudo abrir la cámara. Revisa el permiso o escribe el código.');
      }
    })();
    return () => {
      alive = false;
      clearTimeout(timer);
      stop();
    };
  }, []);
  return (
    <Modal title="Escanear QR" onClose={onClose}>
      {err ? <p className="narr text-mute">{err}</p> : <video ref={video} className="w-full rounded-2xl bg-black" playsInline muted />}
    </Modal>
  );
}
