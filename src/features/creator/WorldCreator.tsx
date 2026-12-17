import { AutoTextarea } from '@/ui/AutoTextarea';
import { useRef, useState } from 'react';
import { CoverGenerator } from '@/features/media/CoverGenerator';
import { TONES, type Tone } from '@/core/schemas/state';
import { SETTINGS } from '@/core/templates';
import { useMyWorlds } from '@/store/myWorlds';
import { WorldArt } from '@/ui/art/worlds';
import { Field, Screen } from '@/ui/kit';

const TONE_LABEL: Record<(typeof TONES)[number], string> = { crudo: 'Crudo', melancolico: 'Melancólico', epico: 'Épico', distendido: 'Distendido', intriga: 'Intriga', terror: 'Terror psicológico' };
const level = (v: number, low: string, mid: string, high: string) => (v <= 2 ? low : v <= 6 ? mid : high);
const STEPS = ['Nombre y atmósfera', 'Magia y tecnología', 'Conflicto central', 'Tres facciones', 'Tono'] as const;

/** Creador guiado de mundos propios: atmósfera, magia/tecnología, conflicto, 3 facciones y tono. */
export function WorldCreator({ onDone, onCancel, onOpenSettings }: { onDone: () => void; onCancel: () => void; onOpenSettings?: () => void }) {
  const add = useMyWorlds((s) => s.add);
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const coverId = useRef(crypto.randomUUID()).current;
  const [coverKey, setCoverKey] = useState<string>();
  const [settingId, setSettingId] = useState(SETTINGS[0]!.id);
  const [magic, setMagic] = useState(5);
  const [tech, setTech] = useState(2);
  const [conflict, setConflict] = useState('');
  const [factions, setFactions] = useState(['', '', '']);
  const [tone, setTone] = useState<Tone>(SETTINGS[0]!.tone);

  const premise = `Un mundo con ${level(magic, 'magia casi inexistente', 'magia discreta y peligrosa', 'magia omnipresente')} y ${level(tech, 'tecnología de herrería y velas', 'tecnología de pólvora y vapor', 'tecnología avanzada')}.`;
  const canNext = [name.trim().length > 1, true, conflict.trim().length > 3, factions.every((f) => f.trim()), true][step] ?? false;
  const save = () => {
    add({ name: name.trim(), settingId, premise, conflict: conflict.trim(), factions: factions.map((f) => f.trim()), tone, magic, tech, coverKey });
    onDone();
  };

  return (
    <Screen title={`Nuevo mundo · ${step + 1}/${STEPS.length}`} onBack={step === 0 ? onCancel : () => setStep(step - 1)}>
      <div className="mb-4 flex gap-1" aria-hidden="true">{STEPS.map((s, i) => <div key={s} className={`h-1 flex-1 rounded-full ${i <= step ? 'bg-world' : 'bg-line'}`} />)}</div>
      <h2 className="display mb-3 text-2xl">{STEPS[step]}</h2>
      {step === 0 && (
        <>
          <Field label="Nombre del mundo"><input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="Ej. Las Islas Cenicientas" /></Field>
          <span className="label">Atmósfera visual</span>
          <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4">
            {SETTINGS.map((t) => (
              <button key={t.id} className={`relative h-28 w-24 shrink-0 overflow-hidden rounded-2xl border ${t.id === settingId ? 'border-world/70' : 'border-line'}`} onClick={() => { setSettingId(t.id); setTone(t.tone); }} aria-label={t.worldName}>
                <WorldArt settingId={t.id} className="h-full w-full" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                <span className="display absolute inset-x-1.5 bottom-1.5 text-sm leading-tight">{t.worldName}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {step === 1 && (
        <>
          <p className="narr narr-i mb-4 text-mute">{premise}</p>
          <label className="label">Magia · {level(magic, 'escasa', 'discreta', 'omnipresente')}</label>
          <input type="range" min={0} max={10} value={magic} onChange={(e) => setMagic(Number(e.target.value))} className="mb-5 w-full accent-[rgb(var(--world))]" aria-label="Nivel de magia" />
          <label className="label">Tecnología · {level(tech, 'rudimentaria', 'intermedia', 'avanzada')}</label>
          <input type="range" min={0} max={10} value={tech} onChange={(e) => setTech(Number(e.target.value))} className="w-full accent-[rgb(var(--world))]" aria-label="Nivel de tecnología" />
        </>
      )}
      {step === 2 && <Field label="¿Qué amenaza o enfrenta a este mundo?"><AutoTextarea className="min-h-28" value={conflict} onChange={setConflict} placeholder="El conflicto que ningún bando puede ignorar…" /></Field>}
      {step === 3 && factions.map((f, i) => <Field key={i} label={`Facción ${i + 1}`}><input className="input" value={f} onChange={(e) => setFactions(factions.map((x, k) => (k === i ? e.target.value : x)))} /></Field>)}
      {step === 4 && TONES.map((k) => (
        <div key={k} className="mb-1 flex items-center gap-2">
          <span className="w-32 text-sm">{TONE_LABEL[k]}</span>
          <input type="range" min={0} max={10} value={tone[k] ?? 0} className="flex-1 accent-[rgb(var(--world))]" onChange={(e) => setTone({ ...tone, [k]: Number(e.target.value) })} aria-label={TONE_LABEL[k]} />
        </div>
      ))}
      <div className="mt-6">
        {step === STEPS.length - 1 && <CoverGenerator coverKey={`cover:${coverId}`} value={coverKey} input={{ title: name, premise: `${premise} ${conflict}`, settingId, tone }} onChange={setCoverKey} onOpenSettings={onOpenSettings} />}
        {step < STEPS.length - 1 ? <button className="btn-primary w-full" disabled={!canNext} onClick={() => setStep(step + 1)}>Siguiente</button> : <button className="btn-primary w-full" onClick={save}>Guardar mundo</button>}
      </div>
    </Screen>
  );
}
