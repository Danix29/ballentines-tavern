import { useRef, useState } from 'react';
import { cleanFactions, keepIfEdited } from '@/core/factions';
import { CampaignConfig } from '@/core/schemas/state';
import { NEUTRAL_PROFILE, toneSummary, type ToneAnswers, type ToneProfile } from '@/core/tone';
import { CoverGenerator } from '@/features/media/CoverGenerator';
import type { WorldPick } from '@/features/home/WorldsTab';
import { pickTextFile, saveAndShare } from '@/services/storage/files';
import { useMyWorlds } from '@/store/myWorlds';
import { useSettings } from '@/store/settings';
import { WorldArt } from '@/ui/art/worlds';
import { AutoTextarea, Field, Screen } from '@/ui/kit';
import { FactionsEditor } from './FactionsEditor';
import { LaunchStep, type PlayMode, type TableOptions } from './LaunchStep';
import { StepCard } from './StepCard';
import { ToneSelector } from './ToneSelector';
import { worldChoices, worldDefaults, type WorldChoice } from './worldChoices';

export type { PlayMode } from './LaunchStep';
const TITLES = ['Mundo y premisa', 'Facciones', 'Tono narrativo', 'Mesa y arranque'] as const;

export function CampaignCreator({ onDone, onCancel, onlineAvailable, prefill, initialMode = 'solo', onOpenSettings }: { onOpenSettings?: () => void; onDone: (cfg: CampaignConfig, mode: PlayMode) => void; onCancel: () => void; onlineAvailable: boolean; prefill?: WorldPick; initialMode?: PlayMode }) {
  const s = useSettings();
  const addWorld = useMyWorlds((w) => w.add);
  const mine = useMyWorlds((w) => w.worlds);
  const choices = worldChoices(mine, prefill);
  const first = choices.find((c) => c.key === (prefill ? 'elegido' : 'taberna-medieval')) ?? choices[0]!;
  const [worldKey, setWorldKey] = useState(first.key);
  const world = choices.find((c) => c.key === worldKey) ?? first;
  const [title, setTitle] = useState(prefill?.title ?? '');
  const [premise, setPremise] = useState(first.premise);
  const [conflict, setConflict] = useState(first.conflict);
  const [factions, setFactions] = useState(() => prefill?.factions ?? worldDefaults(first).factions);
  const [tone, setTone] = useState(first.tone);
  const [profile, setProfile] = useState<ToneProfile>(NEUTRAL_PROFILE);
  const [answers, setAnswers] = useState<ToneAnswers>({});
  const [table, setTable] = useState<TableOptions>({ length: 'media', system: 'd20-ligero', styleId: '', mode: initialMode, saveWorld: false });
  const [open, setOpen] = useState(0);
  const [reached, setReached] = useState(0);
  const [msg, setMsg] = useState('');
  const coverId = useRef(crypto.randomUUID()).current;
  const [coverKey, setCoverKey] = useState(first.coverKey);
  const name = title.trim() || world.name || 'Mi mundo';

  const pick = (next: WorldChoice) => {
    const before = worldDefaults(world);
    const after = worldDefaults(next);
    setWorldKey(next.key);
    setPremise(keepIfEdited(premise, before.premise, after.premise));
    setConflict(keepIfEdited(conflict, before.conflict, after.conflict));
    setFactions(keepIfEdited(factions, before.factions, after.factions));
    setTone(next.tone);
    setCoverKey(keepIfEdited(coverKey, world.coverKey, next.coverKey));
  };
  const advance = () => {
    setReached((r) => Math.max(r, open + 1));
    setOpen(open + 1);
  };
  const config = () => CampaignConfig.parse({ title: name, settingId: world.settingId, premise, conflict, factions: cleanFactions(factions), tone, toneProfile: profile, length: table.length, narrationModel: s.narrationModel, fastModel: s.fastModel, ruleSystem: table.system, narratorStyle: s.narratorStyles.find((x) => x.id === table.styleId)?.prompt ?? '', coverKey });

  const share = () => void import('@/features/share/json').then((m) => saveAndShare(`${name.slice(0, 30)}.plantilla.json`, m.exportTemplate(config()))).then(() => setMsg('Plantilla lista para compartir.')).catch((e: Error) => setMsg(e.message));
  const importTpl = () => void Promise.all([pickTextFile(), import('@/features/share/json')]).then(([text, m]) => {
    const c = m.importTemplate(text);
    setWorldKey(choices.some((x) => x.key === c.settingId) ? c.settingId : worldKey);
    setTitle(c.title); setPremise(c.premise); setConflict(c.conflict); setFactions(c.factions); setTone(c.tone);
    setProfile(c.toneProfile); setAnswers({});
    setTable((t) => ({ ...t, length: c.length, system: c.ruleSystem }));
    setReached(3); setOpen(3);
    setMsg('Plantilla importada.');
  }).catch((e: Error) => setMsg(e.message));
  const start = () => {
    if (table.saveWorld) addWorld({ name, settingId: world.settingId, premise, conflict, factions: cleanFactions(factions), tone, coverKey });
    onDone(config(), table.mode);
  };

  const summaries = [`${name} · ${premise}`, cleanFactions(factions).join(', ') || 'Sin facciones', toneSummary(profile), 'Longitud, reglas y modo de juego'];
  const next = <button type="button" className="btn-primary mt-4 w-full" disabled={open === 0 && !premise.trim()} onClick={advance}>Continuar</button>;
  const body = [
    <>
      <div className="no-scrollbar -mx-4 mb-4 flex gap-3 overflow-x-auto px-4">
        {choices.map((c) => (
          <button key={c.key} type="button" className={`relative h-28 w-24 shrink-0 overflow-hidden rounded-2xl border ${c.key === worldKey ? 'border-world' : 'border-line'}`} onClick={() => pick(c)} aria-label={c.name || 'Mundo propio'} aria-pressed={c.key === worldKey}>
            <WorldArt settingId={c.settingId} coverKey={c.coverKey} className="h-full w-full" />
            <span className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
            <span className="display absolute inset-x-1.5 bottom-1.5 text-sm leading-tight">{c.name || 'Mundo propio'}</span>
          </button>
        ))}
      </div>
      <Field label="Título"><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder={world.name || 'Mi mundo'} /></Field>
      <Field label="Premisa o gancho inicial"><AutoTextarea className="min-h-20" value={premise} onChange={setPremise} maxLength={400} placeholder="Dónde empieza todo…" /></Field>
      <Field label="Conflicto central"><AutoTextarea value={conflict} onChange={setConflict} maxLength={300} placeholder="Qué está en juego…" /></Field>
      {next}
      <button type="button" className="mt-3 w-full text-center text-xs text-mute underline underline-offset-4" onClick={importTpl}>Importar plantilla</button>
    </>,
    <>
      <FactionsEditor factions={factions} recommended={worldDefaults(world).factions} onChange={setFactions} />
      {next}
    </>,
    <>
      <ToneSelector profile={profile} answers={answers} onChange={(p, a) => { setProfile(p); setAnswers(a); }} />
      {next}
    </>,
    <>
      <LaunchStep value={table} onlineAvailable={onlineAvailable} onChange={(patch) => setTable((t) => ({ ...t, ...patch }))} />
      <CoverGenerator coverKey={`cover:${coverId}`} value={coverKey} input={{ title: name, premise, settingId: world.settingId, tone }} onChange={setCoverKey} onOpenSettings={onOpenSettings} />
      <button type="button" className="btn mb-3 w-full !py-2 text-xs" onClick={share}>Compartir plantilla</button>
      <button type="button" className="btn-primary w-full py-3.5" onClick={start}>Comenzar campaña</button>
    </>,
  ];

  return (
    <Screen title="Nueva campaña" onBack={onCancel}>
      {TITLES.slice(0, reached + 1).map((label, i) => (
        <StepCard key={label} step={i + 1} title={label} open={open === i} summary={summaries[i]} onOpen={() => setOpen(i)}>{body[i]}</StepCard>
      ))}
      {msg && <p className="mb-3 text-xs text-mute">{msg}</p>}
    </Screen>
  );
}
