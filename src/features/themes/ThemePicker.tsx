import { accentFromPixels } from '@/core/palette';
import { pickImageFile, pixelsOf } from '@/services/pickImage';
import { useToast } from '@/services/notify';
import { useSettings } from '@/store/settings';
import { Field } from '@/ui/kit';
import { THEMES, hexToRgbTriplet, type Theme, type ThemeId } from './themes';

const rgb = (t: string, a = 1) => `rgb(${t.replace(/ /g, ' ')} / ${a})`;
/** Carácter tipográfico de cada tema en su tarjeta. */
const FONT: Partial<Record<ThemeId, string>> = { 'amoled-puro': 'font-medium tracking-[0.12em] uppercase text-[13px]', 'amoled-neon': 'font-semibold tracking-[0.2em] uppercase text-[12px]', claro: 'font-semibold text-[15px]', pergamino: 'narr narr-i !text-xl', bosque: 'narr !text-xl', 'amoled-dorada': 'display text-xl' };
const SHORT: Partial<Record<ThemeId, string>> = { 'amoled-puro': 'AMOLED Puro', 'amoled-dorada': 'Taberna Dorada', 'amoled-neon': 'Neón', pergamino: 'Pergamino', bosque: 'Bosque', claro: 'Claro' };

function ThemeCard({ theme, active, onPick }: { theme: Theme; active: boolean; onPick: () => void }) {
  const v = theme.vars;
  const glow = theme.id === 'amoled-neon' || theme.id === 'amoled-dorada';
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onPick}
      className="flex h-28 flex-col justify-between rounded-2xl border-2 p-3 text-left"
      style={{ background: glow ? `radial-gradient(120% 90% at 100% 0%, ${rgb(v.accent, 0.22)}, ${rgb(v.bg)} 70%)` : rgb(v.bg), borderColor: rgb(active ? v.accent : v.line), color: rgb(v.fg) }}
    >
      <span className={`leading-tight ${FONT[theme.id] ?? ''}`}>{SHORT[theme.id] ?? theme.name}</span>
      <span className="space-y-1.5" aria-hidden="true">
        <span className="block h-1 w-3/4 rounded-full" style={{ background: rgb(v.fg, 0.55) }} />
        <span className="block h-1 w-1/2 rounded-full" style={{ background: rgb(v.mute, 0.6) }} />
        <span className="flex items-center gap-1.5 pt-1">
          {[v.accent, v.good, v.danger].map((c) => <span key={c} className="h-3 w-3 rounded-full" style={{ background: rgb(c) }} />)}
          {active && <span className="ml-auto text-[10px] font-medium uppercase tracking-[0.14em]" style={{ color: rgb(v.accent) }}>Activo</span>}
        </span>
      </span>
    </button>
  );
}

/** Rejilla de temas del mismo tamaño y tarjeta Personalizado a todo el ancho, con sus controles. */
export function ThemePicker() {
  const s = useSettings();
  const custom = s.theme === 'custom';
  const fromImage = async () => {
    try {
      const file = await pickImageFile();
      if (!file) return;
      const hex = accentFromPixels(await pixelsOf(file));
      if (!hex) return useToast.getState().show('Esa imagen no tiene un color que destaque.');
      s.set({ theme: 'custom', customAccent: hex });
    } catch {
      useToast.getState().show('No se ha podido leer la imagen.');
    }
  };
  const accent = hexToRgbTriplet(s.customAccent);
  return (
    <div className="grid grid-cols-2 gap-3">
      {THEMES.map((t) => <ThemeCard key={t.id} theme={t} active={s.theme === t.id} onPick={() => s.set({ theme: t.id })} />)}
      <button type="button" aria-pressed={custom} onClick={() => s.set({ theme: 'custom' })} className="col-span-full flex h-20 items-center justify-between rounded-2xl border-2 px-4 text-left" style={{ borderColor: custom ? rgb(accent) : 'rgb(var(--c-line))', background: `linear-gradient(100deg, rgb(0 0 0) 45%, ${rgb(accent, 0.35)})`, color: '#f0f0f0' }}>
        <span>
          <span className="display block text-xl leading-tight">Personalizado</span>
          <span className="text-xs opacity-70">Tu color, contraste y bordes</span>
        </span>
        <span className="h-8 w-8 rounded-full border-2 border-white/40" style={{ background: rgb(accent) }} />
      </button>
      <button type="button" className="btn col-span-full" onClick={() => void fromImage()}>Crear tema desde una imagen</button>
      {custom && (
        <div className="col-span-full rounded-2xl border border-line p-3">
          <Field label="Color de acento"><input type="color" value={s.customAccent} onChange={(e) => s.set({ customAccent: e.target.value })} className="h-10 w-full" /></Field>
          <Field label={`Contraste del texto: ${s.customContrast.toFixed(2)}`}><input type="range" min={0.7} max={1.5} step={0.05} value={s.customContrast} onChange={(e) => s.set({ customContrast: Number(e.target.value) })} className="w-full" /></Field>
          <span className="label">Estilo de bordes</span>
          <div className="flex gap-2">{(['ninguno', 'fino', 'marcado'] as const).map((b) => <button key={b} className={`chip flex-1 py-2 text-center ${s.customBorder === b ? 'chip-on' : ''}`} onClick={() => s.set({ customBorder: b })}>{b}</button>)}</div>
        </div>
      )}
    </div>
  );
}
