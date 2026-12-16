import { useEffect } from 'react';
import { useToast } from '@/services/notify';

/** Aviso descartable dentro de la app, con acción rápida opcional. */
export function Toast() {
  const { message, action, clear } = useToast();
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(clear, action ? 8000 : 5000);
    return () => clearTimeout(t);
  }, [message, action, clear]);
  if (!message) return null;
  return (
    <div className="fixed inset-x-4 top-[calc(env(safe-area-inset-top)+1rem)] z-[60] flex items-center gap-3 rounded-2xl border border-world/50 bg-surface/95 px-4 py-3 text-sm shadow-lg" role="status">
      <button className="flex-1 text-left" onClick={clear}>{message}</button>
      {action && <button className="shrink-0 rounded-full border border-world/50 px-3 py-1 text-[11px] uppercase tracking-[0.12em]" onClick={() => { action.run(); clear(); }}>{action.label}</button>}
    </div>
  );
}
