import { useEffect, useMemo, useState } from 'react';
import { SETTINGS, type SettingTemplate } from '@/core/templates';
import { TONES, type Tone } from '@/core/schemas/state';
import { applyWorldAccent } from '@/core/world';
import { useMyWorlds } from '@/store/myWorlds';
import { useToast } from '@/services/notify';
import { WorldArt } from '@/ui/art/worlds';
import { IconArrow, IconD20, IconPlus, IconShare, IconTrash } from '@/ui/icons';
import { Modal } from '@/ui/kit';
import { pickTextFile, saveAndShare } from '@/services/storage/files';

export interface WorldPick {
  settingId: string;
  premise?: string;
  conflict?: string;
  factions?: string[];
  tone?: Tone;
  title?: string;
  coverKey?: string;
}
interface Entry { id: string; settingId: string; name: string; tagline: string; accent: string; premise: string; conflict: string; factions: string[]; tone: Tone; custom: boolean; coverKey?: string }

const TONE_NAMES: Record<(typeof TONES)[number], string> = { crudo: 'crudo', melancolico: 'melancólico', epico: 'épico', distendido: 'distendido', intriga: 'intriga', terror: 'terror psicológico' };
const fromTemplate = (t: SettingTemplate): Entry => ({ id: t.id, settingId: t.id, name: t.worldName, tagline: t.tagline, accent: t.accent, premise: t.premise, conflict: t.conflict, factions: t.factions, tone: t.tone, custom: false });

export function WorldsTab({ onStart, onCreate }: { onStart: (p: WorldPick) => void; onCreate: () => void }) {
  const mine = useMyWorlds((s) => s.worlds);
  const removeMine = useMyWorlds((s) => s.remove);
  const removeWorld = (id: string) => {
    const gone = mine.find((w) => w.id === id);
    removeMine(id);
    if (gone) useToast.getState().show(`«${gone.name}» eliminado.`, { label: 'Deshacer', run: () => useMyWorlds.getState().restore(gone) });
  };
  const [mode, setMode] = useState<'main' | 'mine'>('main');
  const [sel, setSel] = useState(1);
  const [about, setAbout] = useState(false);
  const [msg, setMsg] = useState('');
  const importWorld = () => void Promise.all([pickTextFile(), import('@/features/share/json')]).then(([t, m]) => { const list = m.importWorlds(t); list.reverse().forEach((w) => useMyWorlds.getState().add(w)); setMsg(list.length > 1 ? `${list.length} mundos importados.` : 'Mundo importado.'); }).catch((e: Error) => setMsg(e.message));
  const exportPack = () => void import('@/features/share/json').then((m) => saveAndShare('mis-mundos.mundos.json', m.exportWorldPack(mine.map(({ id: _id, coverKey: _cover, ...w }) => w)))).then(() => setMsg('Pack listo para compartir.')).catch((e: Error) => setMsg(e.message));
  const surprise = () => void import('@/core/worldGen').then(({ generateWorld }) => {
    const base = SETTINGS[Math.floor(Math.random() * SETTINGS.length)]!;
    const w = generateWorld({ settingId: base.id, tone: base.tone });
    useMyWorlds.getState().add(w);
    setMode('mine');
    setSel(0);
    setMsg(`«${w.name}» acaba de nacer.`);
  }).catch((e: Error) => setMsg(e.message));
  const exportWorld = (id: string) => { const w = mine.find((x) => x.id === id); if (!w) return; const { id: _id, ...rest } = w; void import('@/features/share/json').then((m) => saveAndShare(`${w.name}.mundo.json`, m.exportWorld(rest))).then(() => setMsg('Mundo listo para compartir.')).catch((e: Error) => setMsg(e.message)); };

  const entries = useMemo<Entry[]>(() => {
    if (mode === 'main') return SETTINGS.map(fromTemplate);
    return mine.map((w) => {
      const base = SETTINGS.find((s) => s.id === w.settingId) ?? (SETTINGS[0] as SettingTemplate);
      return { id: w.id, settingId: w.settingId, name: w.name, tagline: 'Mundo propio', accent: base.accent, premise: w.premise, conflict: w.conflict, factions: w.factions, tone: w.tone, custom: true, coverKey: w.coverKey };
    });
  }, [mode, mine]);

  const current = entries[Math.min(sel, entries.length - 1)];
  useEffect(() => {
    applyWorldAccent(current?.accent);
    return () => applyWorldAccent(undefined);
  }, [current?.accent]);
  useEffect(() => {
    setSel(mode === 'main' ? 1 : 0);
  }, [mode]);

  return (
    <div className="page">
      {current ? (
        <section className="relative -mx-4 overflow-hidden">
          <WorldArt settingId={current.settingId} coverKey={current.coverKey} className="drift h-[440px] w-full md:h-[380px] desk:h-[440px]" />
          <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-bg via-bg/80 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 px-5 pb-2 text-center">
            <h2 className="display text-[38px] leading-none">{current.name}</h2>
            <p className="narr narr-i mx-auto mt-2 line-clamp-2 max-w-xs text-mute">{current.premise}</p>
            <button className="mt-3 text-[11px] font-medium uppercase tracking-[0.16em] underline underline-offset-4" onClick={() => setAbout(true)}>Acerca de este mundo</button>
            <button className="btn-primary mt-4 flex w-full items-center justify-center gap-2 py-3.5 text-[15px]" onClick={() => onStart({ settingId: current.settingId, premise: current.premise, conflict: current.conflict, factions: current.factions, tone: current.tone, title: current.custom ? current.name : undefined, coverKey: current.coverKey })}>
              Empieza tu historia <IconArrow size={18} />
            </button>
          </div>
        </section>
      ) : (
        <section className="pt-10 text-center">
          <h2 className="display text-3xl">Aún no has creado mundos</h2>
          <p className="narr narr-i mt-2 text-mute">Un mundo propio guarda premisa, conflicto, facciones y tono para reutilizarlos.</p>
        </section>
      )}

      <div className="mt-6 grid grid-cols-2 rounded-2xl border border-line p-1" role="tablist">
        {(['main', 'mine'] as const).map((m) => (
          <button key={m} role="tab" aria-selected={mode === m} className={`rounded-xl py-2 text-[11px] font-medium uppercase tracking-[0.16em] ${mode === m ? 'bg-[#18181b] text-fg' : 'text-mute'}`} onClick={() => setMode(m)}>
            {m === 'main' ? 'Mundos principales' : 'Mis mundos'}
          </button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-2 desk:grid-cols-3">
        {entries.map((e, i) => (
          <div key={e.id} className={`relative overflow-hidden rounded-2xl border ${i === sel ? 'border-world/60' : 'border-line'}`}>
            <button className="block w-full text-left" onClick={() => setSel(i)} aria-label={`Elegir ${e.name}`} aria-pressed={i === sel}>
              <WorldArt settingId={e.settingId} coverKey={e.coverKey} className="h-36 w-full" />
              <div className="absolute inset-0 bg-gradient-to-t from-bg/90 via-transparent to-transparent" />
              <span className="display absolute left-3 top-1 text-5xl leading-none text-transparent" style={{ WebkitTextStroke: '1px rgba(255,255,255,0.55)' }}>{i + 1}</span>
              <span className="absolute inset-x-3 bottom-2 block">
                <span className="display block text-lg leading-tight">{e.name}</span>
                {i === sel && <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-world">Elegido</span>}
              </span>
            </button>
            {e.custom && (
              <div className="absolute right-2 top-2 flex gap-1">
                <button className="rounded-full bg-black/60 p-1.5 text-mute" aria-label="Compartir mundo" onClick={() => exportWorld(e.id)}><IconShare size={14} /></button>
                <button className="rounded-full bg-black/60 p-1.5 text-mute" aria-label="Eliminar mundo" onClick={() => removeWorld(e.id)}><IconTrash size={14} /></button>
              </div>
            )}
          </div>
        ))}
        {mode === 'mine' && (
          <>
            <button className="card flex h-36 flex-col items-center justify-center gap-2 text-mute" onClick={surprise}><IconD20 size={22} /><span className="text-[11px] uppercase tracking-[0.16em]">Mundo al azar</span></button>
            {mine.length > 1 && <button className="card flex h-36 flex-col items-center justify-center gap-2 text-mute" onClick={exportPack}><IconShare size={22} /><span className="text-[11px] uppercase tracking-[0.16em]">Compartir todos</span></button>}
            <button className="card flex h-36 flex-col items-center justify-center gap-2 text-mute" onClick={onCreate}><IconPlus size={22} /><span className="text-[11px] uppercase tracking-[0.16em]">Crear mundo</span></button>
            <button className="card flex h-36 flex-col items-center justify-center gap-2 text-mute" onClick={importWorld}><IconShare size={22} /><span className="text-[11px] uppercase tracking-[0.16em]">Importar JSON</span></button>
          </>
        )}
      </div>

      {msg && <p className="mt-3 text-center text-xs text-mute">{msg}</p>}
      {about && current && (
        <Modal title={current.name} onClose={() => setAbout(false)}>
          <p className="label">Conflicto central</p>
          <p className="narr mb-4">{current.conflict}</p>
          <p className="label">Facciones</p>
          <ul className="narr mb-4">{current.factions.map((f) => <li key={f}>{f}</li>)}</ul>
          {(SETTINGS.find((s) => s.id === current.settingId)?.hooks ?? []).length > 0 && !current.custom && (
            <>
              <p className="label">Ganchos de inicio</p>
              {SETTINGS.find((s) => s.id === current.settingId)!.hooks!.map((h) => (
                <button key={h} className="card mb-2 block w-full text-left" onClick={() => onStart({ settingId: current.settingId, premise: h, conflict: current.conflict, factions: current.factions, tone: current.tone })}><span className="narr !text-sm">{h}</span></button>
              ))}
            </>
          )}
          <p className="label">Tono</p>
          <p className="narr">{TONES.filter((t) => (current.tone[t] ?? 0) >= 5).map((t) => TONE_NAMES[t]).join(', ') || 'equilibrado'}</p>
        </Modal>
      )}
    </div>
  );
}
