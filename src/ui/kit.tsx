import { useId, type ReactNode } from 'react';
import { useDialog } from './useDialog';
import { meterPercent } from '@/core/meter';
import { useBack } from '@/services/back';
import { IconBack, IconClose } from './icons';

/** `wide`: usa todo el ancho de escritorio (ajustes, mesa de dados); por defecto, una columna cómoda para formularios. */
export function Screen({ title, onBack, right, wide = false, children }: { title: string; onBack?: () => void; right?: ReactNode; wide?: boolean; children: ReactNode }) {
  const box = wide ? 'page' : 'page-form';
  useBack(() => onBack?.(), !!onBack, false);
  return (
    <div className="relative z-10 flex h-full flex-col">
      <header className="px-4 py-3"><div className={`${box} flex items-center gap-2`}>
        {onBack && (
          <button className="-ml-1 flex h-11 w-11 items-center justify-center rounded-full text-mute active:text-fg" onClick={onBack} aria-label="Volver">
            <IconBack />
          </button>
        )}
        <h1 className="display flex-1 truncate text-2xl">{title}</h1>
        {right}
      </div></header>
      <main tabIndex={0} className="flex-1 overflow-y-auto px-4 pb-6"><div className={`${box} h-full`}>{children}</div></main>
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
    <div className="flex gap-1" role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={total} aria-label={`${value} de ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <div key={i} className={`h-2 flex-1 rounded-[3px] ${i < value ? tint : 'bg-line'}`} />
      ))}
    </div>
  );
}

export function Meter({ value, max = 10, color = 'bg-world', label }: { value: number; max?: number; color?: string; label?: string }) {
  return (
    <div className="flex items-center gap-2" role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label ?? `${value} de ${max}`}>
      {label && <span className="w-20 text-[11px] uppercase tracking-[0.12em] text-mute">{label}</span>}
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
        <div className={`h-full ${color}`} style={{ width: `${meterPercent(value, max)}%` }} />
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
  const box = useDialog(onClose);
  const titleId = useId();
  return (
    <div className="safe-overlay fixed inset-0 z-50 flex items-end justify-center bg-black/80 sm:items-center" onClick={onClose}>
      <div className="max-h-[88vh] supports-[height:100dvh]:max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-line bg-surface p-5 outline-none sm:rounded-[28px]" onClick={(e) => e.stopPropagation()} ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="mb-4 flex items-center justify-between">
          <h2 id={titleId} className="display text-2xl">{title}</h2>
          <button className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-mute" onClick={onClose} aria-label="Cerrar">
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

export { AutoTextarea } from './AutoTextarea';
