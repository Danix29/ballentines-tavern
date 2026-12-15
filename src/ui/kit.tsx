import type { ReactNode } from 'react';

export function Screen({ title, onBack, right, children }: { title: string; onBack?: () => void; right?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-2 border-b border-line px-3 py-2.5">
        {onBack && (
          <button className="btn !px-3 !py-1.5" onClick={onBack} aria-label="Volver">
            ←
          </button>
        )}
        <h1 className="flex-1 truncate text-base font-semibold">{title}</h1>
        {right}
      </header>
      <main className="flex-1 overflow-y-auto p-4">{children}</main>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="mb-3 block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

export function Meter({ value, max = 10, color = 'bg-accent', label }: { value: number; max?: number; color?: string; label?: string }) {
  return (
    <div className="flex items-center gap-2" role="meter" aria-valuenow={value} aria-valuemax={max} aria-label={label}>
      {label && <span className="w-16 text-xs text-mute">{label}</span>}
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
        <div className={`h-full ${color}`} style={{ width: `${(value / max) * 100}%` }} />
      </div>
      <span className="w-6 text-right text-xs tabular-nums text-mute">{value}</span>
    </div>
  );
}

export function Toggle({ label, value, onChange, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <button type="button" className="flex w-full items-center justify-between gap-3 py-2 text-left" onClick={() => onChange(!value)} role="switch" aria-checked={value}>
      <span>
        <span className="block text-sm">{label}</span>
        {hint && <span className="block text-xs text-mute">{hint}</span>}
      </span>
      <span className={`h-6 w-11 shrink-0 rounded-full border border-line p-0.5 transition ${value ? 'bg-accent' : 'bg-bg'}`}>
        <span className={`block h-4.5 w-4.5 h-[18px] w-[18px] rounded-full transition ${value ? 'translate-x-5 bg-accent-fg' : 'bg-mute'}`} />
      </span>
    </button>
  );
}

export function Modal({ onClose, children, title }: { onClose: () => void; children: ReactNode; title: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 sm:items-center" onClick={onClose}>
      <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-line bg-surface p-5 sm:rounded-3xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button className="btn !px-3 !py-1" onClick={onClose}>
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
