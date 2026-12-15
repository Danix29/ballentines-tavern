import { useState } from 'react';
import { Field } from '@/ui/kit';

const CUSTOM = '__custom__';

/** Selector de modelo con presets y opción "Modelo personalizado" (ID libre, p. ej. un modelo futuro). */
export function ModelSelect({ label, value, presets, onChange }: { label: string; value: string; presets: readonly string[]; onChange: (v: string) => void }) {
  const isPreset = presets.includes(value);
  const [custom, setCustom] = useState(!isPreset);
  return (
    <Field label={label}>
      <select
        className="input"
        value={custom || !isPreset ? CUSTOM : value}
        onChange={(e) => {
          if (e.target.value === CUSTOM) setCustom(true);
          else {
            setCustom(false);
            onChange(e.target.value);
          }
        }}
      >
        {presets.map((p) => <option key={p} value={p}>{p}</option>)}
        <option value={CUSTOM}>Modelo personalizado</option>
      </select>
      {(custom || !isPreset) && <input className="input mt-2" value={value} onChange={(e) => onChange(e.target.value.trim())} placeholder="ID del modelo, p. ej. gemini-…" autoCapitalize="none" spellCheck={false} />}
    </Field>
  );
}
