import type { ReactNode } from 'react';
import { IconBack, IconClose } from './icons';

export function Screen({ title, onBack, right, children }: { title: string; onBack?: () => void; right?: ReactNode; children: ReactNode }) {
  return (
    <div className="relative z-10 flex h-full flex-col">
      <header className="flex items-center gap-2 px-4 py-3">
        {onBack && (
          <button className="-ml-1 flex h-10 w-10 items-center justify-center rounded-full text-mute active:text-fg" onClick={onBack} aria-label="Volver">
            <IconBack />
          </button>
        )}
        <h1 className="display flex-1 truncate text-2xl">{title}</h1>
        {right}
      </header>
      <main className="flex-1 overflow-y-auto px-4 pb-6">{children}</main>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="mb-4 block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

/** Barra segmentada (progresión artesanal en bloques). */
export function Segments({ value, total = 10, tint = 'bg-world' }: { value: number; total?: number; tint?: string }) {
  return (
    <div className="flex gap-1" role="meter" aria-valuenow={value} aria-valuemax={total}>
      {Array.from({ length: total }, (_, i) => (
        <div key={i} className={`h-2 flex-1 rounded-[3px] ${i < value ? tint : 'bg-line'}`} />
      ))}
    </div>
  );
}

export function Meter({ value, max = 10, color = 'bg-world', label }: { value: number; max?: number; color?: string; label?: string }) {
  return (
    <div className="flex items-center gap-2" role="meter" aria-valuenow={value} aria-valuemax={max} aria-label={label}>
      {label && <span className="w-20 text-[11px] uppercase tracking-[0.12em] text-mute">{label}</span>}
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
        <div className={`h-full ${color}`} style={{ width: `${(value / max) * 100}%` }} />
      </div>
      <span className="w-6 text-right text-xs tabular-nums text-mute">{value}</span>
    </div>
  );
}

export function Toggle({ label, value, onChange, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <button type="button" className="flex w-full items-center justify-between gap-3 py-2.5 text-left" onClick={() => onChange(!value)} role="switch" aria-checked={value}>
      <span>
        <span className="block text-sm">{label}</span>
        {hint && <span className="block text-xs text-mute">{hint}</span>}
      </span>
      <span className={`h-6 w-11 shrink-0 rounded-full border p-0.5 transition ${value ? 'border-world/50 bg-world/20' : 'border-line bg-bg'}`}>
        <span className={`block h-[18px] w-[18px] rounded-full transition ${value ? 'translate-x-5 bg-world' : 'bg-mute'}`} />
      </span>
    </button>
  );
}

export function Modal({ onClose, children, title }: { onClose: () => void; children: ReactNode; title: string }) {
  return (
    <div className="safe-overlay fixed inset-0 z-50 flex items-end justify-center bg-black/80 sm:items-center" onClick={onClose}>
      <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-line bg-surface p-5 sm:rounded-[28px]" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="display text-2xl">{title}</h2>
          <button className="flex h-9 w-9 items-center justify-center rounded-full text-mute" onClick={onClose} aria-label="Cerrar">
            <IconClose size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Etiqueta de sección: mayúsculas espaciadas, gris apagado. */
export const Eyebrow = ({ children, className = '' }: { children: ReactNode; className?: string }) => <p className={`label !mb-0 ${className}`}>{children}</p>;

/** Textarea con crecimiento automático y sin límite de longitud (con scroll suave a partir de una altura máxima). */
export function AutoTextarea({ value, onChange, className = '', maxHeight = 320, ...rest }: { value: string; onChange: (v: string) => void; className?: string; maxHeight?: number; placeholder?: string; autoFocus?: boolean; 'aria-label'?: string }) {
  const grow = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
  };
  return (
    <textarea
      ref={grow}
      rows={2}
      className={`input resize-none overflow-y-auto break-words [scroll-behavior:smooth] ${className}`}
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
        grow(e.target);
      }}
      {...rest}
    />
  );
}
