import { useRef, useState } from 'react';
import { CoverGenerator } from '@/features/media/CoverGenerator';
import { CampaignConfig, TONES, type Tone } from '@/core/schemas/state';
import { SETTINGS } from '@/core/templates';
import { flag } from '@/core/flags';
import { useMyWorlds } from '@/store/myWorlds';
import { useSettings } from '@/store/settings';
import { WorldArt } from '@/ui/art/worlds';
import { Field, Screen } from '@/ui/kit';
import type { WorldPick } from '@/features/home/WorldsTab';
import { RULE_ENGINES, type SystemId } from '@/core/rules/engine';
import { pickTextFile, saveAndShare } from '@/services/storage/files';

export type PlayMode = 'solo' | 'passplay' | 'hibrido' | 'directo' | 'asincrono';
const MODES: { id: PlayMode; label: string; hint: string; online?: boolean }[] = [
  { id: 'solo', label: 'Solitario', hint: 'Tú y el Director, sin conexión' },
  { id: 'passplay', label: 'Pass & Play', hint: 'Varios amigos en un mismo móvil' },
  { id: 'hibrido', label: 'Online · Híbrido', hint: 'Tiempo real con quien esté conectado; los demás se ponen al día después', online: true },
  { id: 'directo', label: 'Online · En Directo', hint: 'El Director responde a cada acción al momento', online: true },
  { id: 'asincrono', label: 'Online · Esperar a todos', hint: 'La ronda se resuelve cuando responden todos', online: true },
];
const TONE_LABEL: Record<(typeof TONES)[number], string> = { crudo: 'Crudo', melancolico: 'Melancólico', epico: 'Épico', distendido: 'Distendido', intriga: 'Intriga', terror: 'Terror psicológico' };

export function CampaignCreator({ onDone, onCancel, onlineAvailable, prefill, initialMode = 'solo', onOpenSettings }: { onOpenSettings?: () => void; onDone: (cfg: CampaignConfig, mode: PlayMode) => void; onCancel: () => void; onlineAvailable: boolean; prefill?: WorldPick; initialMode?: PlayMode }) {
  const s = useSettings();
  const addWorld = useMyWorlds((w) => w.add);
  const first = SETTINGS.find((t) => t.id === prefill?.settingId) ?? (SETTINGS[1] ?? SETTINGS[0])!;
  const [tplId, setTplId] = useState(first.id);
  const tpl = SETTINGS.find((t) => t.id === tplId) ?? first;
  const [title, setTitle] = useState(prefill?.title ?? '');
  const [premise, setPremise] = useState(prefill?.premise ?? first.premise);
  const [conflict, setConflict] = useState(prefill?.conflict ?? first.conflict);
  const [factions, setFactions] = useState(prefill?.factions ?? first.factions);
  const [tone, setTone] = useState<Tone>(prefill?.tone ?? first.tone);
  const [length, setLength] = useState<'breve' | 'media' | 'extensa'>('media');
  const [mode, setMode] = useState<PlayMode>(initialMode);
  const [saveWorld, setSaveWorld] = useState(false);
  const [system, setSystem] = useState<SystemId>('d20-ligero');
  const [styleId, setStyleId] = useState('');
  const [msg, setMsg] = useState('');
  const coverId = useRef(crypto.randomUUID()).current;
  const [coverKey, setCoverKey] = useState(prefill?.coverKey);
  const styles = s.narratorStyles;

  const pick = (id: string) => {
    const t = SETTINGS.find((x) => x.id === id);
    if (!t) return;
    setTplId(id); setPremise(t.premise); setConflict(t.conflict); setFactions(t.factions); setTone(t.tone);
  };

  const draftConfig = () => CampaignConfig.parse({ title: title.trim() || tpl.worldName, settingId: tplId, premise, conflict, factions: factions.filter(Boolean), tone, length, narrationModel: s.narrationModel, fastModel: s.fastModel, ruleSystem: system, narratorStyle: styles.find((x) => x.id === styleId)?.prompt ?? '', coverKey });
  const share = () => void import('@/features/share/json').then((m) => saveAndShare(`${(title || tpl.worldName).slice(0, 30)}.plantilla.json`, m.exportTemplate(draftConfig()))).then(() => setMsg('Plantilla lista para compartir.')).catch((e: Error) => setMsg(e.message));
  const importTpl = () => void Promise.all([pickTextFile(), import('@/features/share/json')]).then(([text, m]) => {
    const c = m.importTemplate(text);
    setTplId(SETTINGS.some((t) => t.id === c.settingId) ? c.settingId : tplId);
    setTitle(c.title); setPremise(c.premise); setConflict(c.conflict); setFactions(c.factions); setTone(c.tone); setLength(c.length); setSystem(c.ruleSystem);
    setMsg('Plantilla importada.');
  }).catch((e: Error) => setMsg(e.message));

  const create = () => {
    const name = title.trim() || tpl.worldName;
    if (saveWorld) addWorld({ name, settingId: tplId, premise, conflict, factions: factions.filter(Boolean), tone, coverKey });
    onDone(CampaignConfig.parse({ title: name, settingId: tplId, premise, conflict, factions: factions.filter(Boolean), tone, length, narrationModel: s.narrationModel, fastModel: s.fastModel, ruleSystem: system, narratorStyle: styles.find((x) => x.id === styleId)?.prompt ?? '', coverKey }), mode);
  };

  return (
    <Screen title="Nueva campaña" onBack={onCancel}>
      <span className="label">Mundo</span>
      <div className="no-scrollbar -mx-4 mb-5 flex gap-3 overflow-x-auto px-4">
        {SETTINGS.map((t) => (
          <button key={t.id} className={`relative h-28 w-24 shrink-0 overflow-hidden rounded-2xl border ${t.id === tplId ? 'border-world/70' : 'border-line'}`} onClick={() => pick(t.id)} aria-label={t.worldName}>
            <WorldArt settingId={t.id} className="h-full w-full" />
            <span className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
            <span className="display absolute inset-x-1.5 bottom-1.5 text-sm leading-tight">{t.worldName}</span>
          </button>
        ))}
      </div>
      <CoverGenerator coverKey={`cover:${coverId}`} value={coverKey} input={{ title: title || tpl.worldName, premise, settingId: tplId, tone }} onChange={setCoverKey} onOpenSettings={onOpenSettings} />
      <Field label="Título"><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder={tpl.worldName} /></Field>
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
          <input type="range" min={0} max={10} value={tone[k] ?? 0} className="flex-1 accent-[rgb(var(--world))]" onChange={(e) => setTone({ ...tone, [k]: Number(e.target.value) })} aria-label={TONE_LABEL[k]} />
        </div>
      ))}
      <span className="label mt-4">Longitud de la narración</span>
      <div className="mb-5 flex gap-2">
        {(['breve', 'media', 'extensa'] as const).map((l) => <button key={l} className={`chip flex-1 py-2 text-center ${length === l ? 'chip-on' : ''}`} onClick={() => setLength(l)}>{l}</button>)}
      </div>
      <span className="label">Sistema de reglas</span>
      {Object.values(RULE_ENGINES).map((e) => (
        <button key={e.id} className={`card mb-2 block w-full text-left ${system === e.id ? '!border-world/60' : ''}`} onClick={() => setSystem(e.id)}><span className="block text-[15px]">{e.label}</span><span className="text-xs text-mute">{e.summary}</span></button>
      ))}
      <span className="label mt-4">Estilo del narrador</span>
      <div className="mb-5 flex flex-wrap gap-2"><button className={`chip ${styleId === '' ? 'chip-on' : ''}`} onClick={() => setStyleId('')}>Por defecto</button>{styles.map((x) => <button key={x.id} className={`chip ${styleId === x.id ? 'chip-on' : ''}`} onClick={() => setStyleId(x.id)}>{x.name}</button>)}</div>
      <span className="label">Modo de juego</span>
      {MODES.filter((m) => (m.id === 'passplay' ? flag('passPlay') : m.id === 'directo' || m.id === 'hibrido' ? flag('liveMode') : m.id === 'asincrono' ? flag('asyncMode') : true)).map((m) => (
        <button key={m.id} disabled={m.online && !onlineAvailable} className={`card mb-2 block w-full text-left disabled:opacity-40 ${mode === m.id ? '!border-world/60' : ''}`} onClick={() => setMode(m.id)}>
          <span className="block text-[15px]">{m.label}</span>
          <span className="text-xs text-mute">{m.online && !onlineAvailable ? 'Requiere configurar Supabase' : m.hint}</span>
        </button>
      ))}
      <label className="mb-4 mt-4 flex items-center gap-2 text-sm text-mute"><input type="checkbox" checked={saveWorld} onChange={(e) => setSaveWorld(e.target.checked)} /> Guardar este mundo en «Mis mundos»</label>
      <div className="mb-3 flex gap-2"><button className="btn flex-1 !py-2 text-xs" onClick={importTpl}>Importar plantilla</button><button className="btn flex-1 !py-2 text-xs" onClick={share}>Compartir plantilla</button></div>
      {msg && <p className="mb-3 text-xs text-mute">{msg}</p>}
      <button className="btn-primary w-full py-3.5" onClick={create}>Crear campaña</button>
    </Screen>
  );
}
