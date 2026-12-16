import { useEffect } from 'react';
import { useToast } from '@/services/notify';

/** Aviso dentro de la app (avisos de turno sin permisos nativos). */
export function Toast() {
  const { message, clear } = useToast();
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(clear, 5000);
    return () => clearTimeout(t);
  }, [message, clear]);
  if (!message) return null;
  return (
    <button className="fixed inset-x-4 top-4 z-[60] rounded-2xl border border-world/50 bg-surface/95 px-4 py-3 text-left text-sm shadow-lg" role="status" onClick={clear}>
      {message}
    </button>
  );
}
