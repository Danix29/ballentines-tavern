import { useCallback, useLayoutEffect, useRef, type Ref, type TextareaHTMLAttributes } from 'react';

export interface FitTarget {
  style: { height: string; overflowY: string };
  scrollHeight: number;
  offsetHeight: number;
  clientHeight: number;
}

/** Ajusta la altura al contenido sin pasar de `maxHeight`; solo hay scroll interno al superar el tope. */
export function fitHeight(el: FitTarget, maxHeight: number): void {
  el.style.height = 'auto';
  if (!el.scrollHeight) return; // oculto: se medirá cuando vuelva a ser visible
  const full = el.scrollHeight + Math.max(0, el.offsetHeight - el.clientHeight); // suma el borde (box-sizing: border-box)
  el.style.height = `${Math.min(full, maxHeight)}px`;
  el.style.overflowY = full > maxHeight ? 'auto' : 'hidden';
}

/** Tope en píxeles para `maxRows`, a partir de la altura de línea y del relleno con bordes. */
export const rowsToHeight = (rows: number, lineHeight: number, chrome: number): number => Math.ceil(rows * lineHeight + chrome);

/** El navegador ajusta la altura él solo (Chrome 123+): sin medir la página a cada tecla. Los demás usan `fitHeight`. */
const native = typeof CSS !== 'undefined' && !!CSS.supports?.('field-sizing', 'content');
/** Alto de `rows` líneas más el relleno y el borde de `.input`. */
const tall = (rows: number): string => `calc(${rows}lh + 1.5rem + 2px)`;

type Props = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> & {
  value: string;
  onChange: (v: string) => void;
  maxHeight?: number;
  maxRows?: number;
  ref?: Ref<HTMLTextAreaElement>;
};

export function AutoTextarea({ value, onChange, className = '', maxHeight = 420, maxRows, rows = 2, ref, style, ...rest }: Props) {
  const own = useRef<HTMLTextAreaElement | null>(null);
  const setRef = useCallback((el: HTMLTextAreaElement | null) => {
    own.current = el;
    if (typeof ref === 'function') ref(el);
    else if (ref) ref.current = el;
  }, [ref]);

  const fit = useCallback(() => {
    const el = own.current;
    if (!el || native) return;
    let limit = maxHeight;
    if (maxRows) {
      const s = getComputedStyle(el);
      const chrome = [s.paddingTop, s.paddingBottom, s.borderTopWidth, s.borderBottomWidth].reduce((sum, v) => sum + (parseFloat(v) || 0), 0);
      limit = Math.min(limit, rowsToHeight(maxRows, parseFloat(s.lineHeight) || 24, chrome));
    }
    fitHeight(el, limit);
  }, [maxHeight, maxRows]);

  // También cuando `value` cambia por código (montaje con texto, vaciado tras enviar).
  useLayoutEffect(() => { fit(); }, [fit, value]);
  // Cambios de anchura (rotación, panel que se despliega) recolocan las líneas.
  useLayoutEffect(() => {
    const el = own.current;
    if (!el || native || typeof ResizeObserver === 'undefined') return;
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      fit();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [fit]);

  const auto = native ? { fieldSizing: 'content' as const, minHeight: tall(rows), maxHeight: maxRows ? `min(${maxHeight}px, ${tall(maxRows)})` : maxHeight } : undefined;
  return <textarea ref={setRef} rows={rows} style={{ ...auto, ...style }} value={value} onChange={(e) => onChange(e.target.value)} className={`input !rounded-xl resize-none break-words ${className}`} {...rest} />;
}
