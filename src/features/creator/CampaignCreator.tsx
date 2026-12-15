import { useState } from 'react';
import { CampaignConfig, TONES, type Tone } from '@/core/schemas/state';
import { SETTINGS } from '@/core/templates';
import { useSettings } from '@/store/settings';
import { flag } from '@/core/flags';
import { Field, Screen } from '@/ui/kit';

export type PlayMode = 'solo' | 'passplay' | 'directo' | 'asincrono';
const MODES: { id: PlayMode; label: string; hint: string; online?: boolean }[] = [
  { id: 'solo', label: 'Solitario', hint: 'Tú y el Director, offline-first' },
  { id: 'passplay', label: 'Pass & Play', hint: 'Varios amigos en un mismo móvil' },
  { id: 'directo', label: 'Online · En Directo', hint: 'Tiempo real con tiradas sincronizadas', online: true },
  { id: 'asincrono', label: 'Online · Asíncrono', hint: 'A ratos durante el día', online: true },
];
const TONE_LABEL: Record<(typeof TONES)[number], string> = { crudo: 'Crudo', melancolico: 'Melancólico', epico: 'Épico', distendido: 'Distendido', intriga: 'Intriga', terror: 'Terror psicológico' };

export function CampaignCreator({ onDone, onCancel, onlineAvailable }: { onDone: (cfg: CampaignConfig, mode: PlayMode) => void; onCancel: () => void; onlineAvailable: boolean }) {
  const s = useSettings();
  const [tplId, setTplId] = useState(SETTINGS[1]?.id ?? '');
  const tpl = SETTINGS.find((t) => t.id === tplId) ?? SETTINGS[0]!;
  const [title, setTitle] = useState('');
  const [premise, setPremise] = useState(tpl.premise);
  const [conflict, setConflict] = useState(tpl.conflict);
  const [factions, setFactions] = useState(tpl.factions);
  const [tone, setTone] = useState<Tone>(tpl.tone);
  const [length, setLength] = useState<'breve' | 'media' | 'extensa'>('media');
  const [mode, setMode] = useState<PlayMode>('solo');

  const pick = (id: string) => {
    const t = SETTINGS.find((x) => x.id === id);
    if (!t) return;
    setTplId(id); setPremise(t.premise); setConflict(t.conflict); setFactions(t.factions); setTone(t.tone);
  };

  const create = () =>
    onDone(
      CampaignConfig.parse({ title: title.trim() || `${tpl.name} · ${new Date().toLocaleDateString('es-ES')}`, settingId: tplId, premise, conflict, factions: factions.filter(Boolean), tone, length, narrationModel: s.narrationModel, fastModel: s.fastModel }),
      mode,
    );

  return (
    <Screen title="Nueva campaña" onBack={onCancel}>
      <span className="label">Ambientación</span>
      <div className="mb-4 grid grid-cols-2 gap-2">
        {SETTINGS.map((t) => (
          <button key={t.id} className={`btn text-left ${t.id === tplId ? '!border-accent' : ''}`} onClick={() => pick(t.id)}>
            <span className="text-lg">{t.emoji}</span> {t.name}
          </button>
        ))}
      </div>
      <Field label="Título"><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder={tpl.name} /></Field>
      <Field label="Premisa"><textarea className="input min-h-20" value={premise} onChange={(e) => setPremise(e.target.value)} maxLength={400} /></Field>
      <Field label="Conflicto central"><textarea className="input min-h-16" value={conflict} onChange={(e) => setConflict(e.target.value)} maxLength={300} /></Field>
      {[0, 1, 2].map((i) => (
        <Field key={i} label={`Facción ${i + 1}`}>
          <input className="input" value={factions[i] ?? ''} onChange={(e) => { const f = [...factions]; f[i] = e.target.value; setFactions(f); }} maxLength={60} />
        </Field>
      ))}
      <span className="label">Tono narrativo</span>
      {TONES.map((k) => (
        <div key={k} className="mb-1 flex items-center gap-2">
          <span className="w-32 text-sm">{TONE_LABEL[k]}</span>
          <input type="range" min={0} max={10} value={tone[k] ?? 0} className="flex-1 accent-[rgb(var(--c-accent))]" onChange={(e) => setTone({ ...tone, [k]: Number(e.target.value) })} aria-label={TONE_LABEL[k]} />
        </div>
      ))}
      <span className="label mt-3">Longitud de la narración</span>
      <div className="mb-4 flex gap-2">
        {(['breve', 'media', 'extensa'] as const).map((l) => (
          <button key={l} className={`chip flex-1 py-2 text-center ${length === l ? 'chip-on' : ''}`} onClick={() => setLength(l)}>{l}</button>
        ))}
      </div>
      <span className="label">Modo de juego</span>
      {MODES.filter((m) => (m.id === 'passplay' ? flag('passPlay') : m.id === 'directo' ? flag('liveMode') : m.id === 'asincrono' ? flag('asyncMode') : true)).map((m) => (
        <button key={m.id} disabled={m.online && !onlineAvailable} className={`btn mb-2 block w-full text-left ${mode === m.id ? '!border-accent' : ''}`} onClick={() => setMode(m.id)}>
          <b>{m.label}</b> <span className="block text-xs text-mute">{m.online && !onlineAvailable ? 'Requiere configurar Supabase (ver docs/SUPABASE_SETUP.md)' : m.hint}</span>
        </button>
      ))}
      <button className="btn-primary mt-3 w-full" onClick={create}>Crear campaña</button>
    </Screen>
  );
}
