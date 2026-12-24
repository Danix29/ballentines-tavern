import { useEffect, useState } from 'react';

/** Aviso fijo mientras no hay red: explica por qué no responden el Director ni las mesas. */
export function OfflineBanner() {
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine !== false);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine !== false);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  if (online) return null;
  return (
    <p className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+0.25rem)] z-[55] mx-auto w-fit rounded-full border border-danger/50 bg-surface/95 px-3 py-1 text-[11px] text-danger" role="status">
      Sin conexión
    </p>
  );
}
