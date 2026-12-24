import { friendlyMessage } from '@/core/gemini/errors';
import { useEffect, useRef, useState } from 'react';
import { reuseCharacter, uniqueByName } from '@/core/reuse';
import { db } from '@/services/storage/db';
import { generateImage, portraitPrompt, requireImages } from '@/features/media/portrait';
import { TRAITS, TRAIT_LABEL, type Character, type TraitKey } from '@/core/schemas/state';
import { buildCharacter, emptyDraft, traitsValid, validateDraft, type CharacterDraft } from '@/core/characterBuilder';
import { DILEMMAS, QUIRKS, TRAIT_VALUES } from '@/core/templates';
import { ARCHETYPES, Portrait, type ArchetypeId } from '@/ui/art/portraits';
import { PREGENS, buildPregen } from '@/core/pregens';
import { AutoTextarea, Field, Screen } from '@/ui/kit';
import { CharacterSketch } from '@/core/schemas/gemini';
import { generateStructured } from '@/core/gemini/director';
import { directorDeps } from '@/features/session/turnService';
import { listenOnce, speechSupported } from '@/services/speech';
import { pickTextFile } from '@/services/storage/files';
import { useSettings } from '@/store/settings';
import { IconMic } from '@/ui/icons';

const STEPS = ['Quién eres', 'Rasgos', 'Dilemas', 'Virtud y defecto', 'Vínculos', 'Secreto'] as const;

export function CharacterCreator({ ownerId, onDone, onCancel, onOpenSettings }: { ownerId: string; onDone: (c: Character) => void; onCancel: () => void; onOpenSettings?: () => void }) {
  const [step, setStep] = useState(0);
  const [d, setD] = useState<CharacterDraft>(emptyDraft());
  const [errors, setErrors] = useState<string[]>([]);
  const [arch, setArch] = useState<string>('errante');
  const fastModel = useSettings((x) => x.fastModel);
  const [desc, setDesc] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMsg, setAiMsg] = useState('');
  const draftId = useRef(crypto.randomUUID()).current;
  const [portrait, setPortrait] = useState<string>();
  const [painting, setPainting] = useState(false);
  const [paintMsg, setPaintMsg] = useState('');

  const paint = async () => {
    if (!requireImages(onOpenSettings)) return;
    setPainting(true);
    setPaintMsg('');
    try {
      const look = ARCHETYPES.find((a) => a.id === arch);
      setPortrait(await generateImage(`portrait:${draftId}`, portraitPrompt({ name: d.name, concept: d.concept || `${look?.name}: ${look?.hint}`, backstory: desc }), { force: true, maxSide: 512, quality: 0.8 }));
    } catch (e) {
      setPaintMsg(friendlyMessage(e));
    } finally {
      setPainting(false);
    }
  };

  const fillFromAI = async () => {
    setAiBusy(true);
    setAiMsg('');
    try {
      const r = await generateStructured(directorDeps(), CharacterSketch, { model: fastModel, system: 'Eres un ayudante de creación de personajes de rol. Escribes en castellano y respondes solo JSON.', prompt: `Extrae de esta descripción un personaje de rol. No inventes lo que no se diga (deja cadenas vacías).\nJSON: {"name": string, "concept": string (todo lo relevante, sin límite), "ally": string, "rival": string, "debt": string, "secret": string}\n\nDESCRIPCIÓN:\n${desc}`, temperature: 0.4 }, fastModel);
      if (!r.data) throw new Error('No pude interpretar la descripción. Prueba con más detalle.');
      patch({ name: r.data.name || d.name, concept: r.data.concept || d.concept, ally: r.data.ally || d.ally, rival: r.data.rival || d.rival, debt: r.data.debt || d.debt, secret: r.data.secret || d.secret });
      setAiMsg('Ficha rellenada: revisa y corrige lo que quieras.');
    } catch (e) {
      setAiMsg((e as Error).message);
    } finally {
      setAiBusy(false);
    }
  };
  const [saved, setSaved] = useState<Character[]>([]);
  useEffect(() => {
    void db.myCharacters.toArray().then((all) => setSaved(uniqueByName(all))).catch(() => setSaved([]));
  }, []);
  const importJson = () => void Promise.all([pickTextFile(), import('@/features/share/json')]).then(([t, m]) => onDone(m.importCharacter(t, ownerId))).catch((e: Error) => setErrors([e.message]));
  const patch = (p: Partial<CharacterDraft>) => setD((prev) => ({ ...prev, ...p }));

  const canNext = [d.name.trim().length >= 2, traitsValid(d.traits), d.dilemmaChoices.filter((c) => c !== undefined).length === DILEMMAS.length, !!d.virtue && !!d.flaw, true, true][step] ?? false;

  const finish = () => {
    const errs = validateDraft(d);
    setErrors(errs);
    if (errs.length === 0) onDone({ ...buildCharacter(d, ownerId), id: draftId, portraitKey: `arq:${arch}` });
  };

  return (
    <Screen title={`Nuevo personaje · ${step + 1}/${STEPS.length}`} onBack={step === 0 ? onCancel : () => setStep(step - 1)}>
      <div className="mb-4 flex gap-1" aria-hidden>
        {STEPS.map((s, i) => (
          <div key={s} className={`h-1 flex-1 rounded-full ${i <= step ? 'bg-world' : 'bg-line'}`} />
        ))}
      </div>
      <h2 className="mb-3 text-lg font-semibold">{STEPS[step]}</h2>

      {step === 0 && (
        <>
          <Field label="Nombre">
            <input className="input" value={d.name} onChange={(e) => patch({ name: e.target.value })} maxLength={40} placeholder="Ej. Elara Venn" autoFocus />
          </Field>
          <div className="card mb-4">
            <span className="label">Descríbelo hablando o escribiendo</span>
            <AutoTextarea value={desc} onChange={setDesc} placeholder="Una pastelera retirada que fue espía en la guerra y teme que la encuentren…" />
            <div className="mt-2 flex gap-2">
              {speechSupported() && <button className="btn flex items-center gap-1.5 !py-2 text-xs" onClick={() => void listenOnce().then((t) => t && setDesc((x) => `${x} ${t}`.trim())).catch((e: Error) => setAiMsg(e.message))}><IconMic size={15} />Dictar</button>}
              <button className="btn-primary flex-1 !py-2 text-xs" disabled={aiBusy || desc.trim().length < 10} onClick={() => void fillFromAI()}>{aiBusy ? 'Pensando…' : 'Rellenar la ficha con IA'}</button>
            </div>
            {aiMsg && <p className="mt-2 text-xs text-mute">{aiMsg}</p>}
            <button className="mt-3 text-[11px] uppercase tracking-[0.14em] text-mute underline underline-offset-4" onClick={importJson}>Importar personaje (JSON)</button>
          </div>
          {saved.length > 0 && <span className="label">Tus personajes</span>}
          {saved.length > 0 && <div className="mb-4 flex flex-wrap gap-2">{saved.map((c) => <button key={c.id} type="button" className="chip" onClick={() => onDone(reuseCharacter(c, ownerId, crypto.randomUUID()))}>{c.name}</button>)}</div>}
          <span className="label">O juega ya con un personaje listo</span>
          <div className="no-scrollbar -mx-4 mb-4 flex gap-3 overflow-x-auto px-4">
            {PREGENS.map((p) => (
              <button key={p.id} type="button" className="w-28 shrink-0 text-left" onClick={() => onDone(buildPregen(p.id, ownerId))}>
                <span className="block h-28 w-28 overflow-hidden rounded-xl border border-line"><Portrait id={p.id as ArchetypeId} /></span>
                <span className="mt-1 block truncate text-sm">{p.name}</span>
                <span className="block text-[11px] leading-tight text-mute">{p.role}</span>
              </button>
            ))}
          </div>
          <span className="label">Rostro</span>
          <div className="mb-4 grid grid-cols-4 gap-2">
            {ARCHETYPES.map((a) => (
              <button key={a.id} className={`overflow-hidden rounded-xl border ${arch === a.id ? 'border-world/70' : 'border-line'}`} onClick={() => setArch(a.id)} aria-label={a.name} title={a.hint}>
                <Portrait id={a.id} />
              </button>
            ))}
          </div>
          <div className="mb-4 text-center">
            {portrait && <img src={portrait} alt="Retrato generado" decoding="async" className="mx-auto mb-2 h-40 w-40 rounded-2xl object-cover" />}
            <button type="button" className="btn w-full !py-2 text-xs" disabled={painting} onClick={() => void paint()}>{painting ? 'Generando…' : portrait ? 'Regenerar retrato con IA' : 'Generar retrato con IA'}</button>
            {paintMsg && <p className="mt-1 text-xs text-danger">{paintMsg}</p>}
          </div>
          <Field label="Quién es: concepto, carácter, pasado…">
            <AutoTextarea value={d.concept} onChange={(v) => patch({ concept: v })} placeholder="Escribe todo lo que quieras. Ej. Ex-médica de guerra que huye de su pasado…" />
          </Field>
        </>
      )}

      {step === 1 && (
        <>
          <p className="mb-3 text-sm text-mute">Asigna cada valor ({TRAIT_VALUES.map((v) => (v > 0 ? `+${v}` : v)).join(', ')}) a un rasgo. Cada valor se usa una vez.</p>
          {TRAITS.map((k) => (
            <TraitRow key={k} k={k} value={d.traits[k]} used={Object.entries(d.traits).filter(([kk]) => kk !== k).map(([, v]) => v as number)} onChange={(v) => patch({ traits: { ...d.traits, [k]: v } })} />
          ))}
        </>
      )}

      {step === 2 &&
        DILEMMAS.map((dl, i) => (
          <div key={dl.id} className="card mb-3">
            <p className="mb-2 text-sm">{dl.question}</p>
            {dl.options.map((o, oi) => (
              <button key={o.text} className={`btn mb-2 block w-full text-left ${d.dilemmaChoices[i] === oi ? '!border-accent' : ''}`} onClick={() => { const c = [...d.dilemmaChoices]; c[i] = oi as 0 | 1; patch({ dilemmaChoices: c }); }}>
                {o.text}
              </button>
            ))}
          </div>
        ))}

      {step === 3 && (
        <>
          {(['virtud', 'defecto'] as const).map((kind) => (
            <div key={kind} className="mb-4">
              <span className="label">{kind === 'virtud' ? 'Virtud (ventaja)' : 'Defecto (desventaja)'}</span>
              {QUIRKS.filter((qk) => qk.kind === kind).map((qk) => {
                const sel = (kind === 'virtud' ? d.virtue : d.flaw)?.id === qk.id;
                return (
                  <button key={qk.id} className={`btn mb-2 block w-full text-left ${sel ? '!border-accent' : ''}`} onClick={() => patch(kind === 'virtud' ? { virtue: qk } : { flaw: qk })}>
                    <b className="font-medium">{qk.name}</b> <span className="text-mute">({TRAIT_LABEL[qk.trait as TraitKey]})</span>
                    <span className="block text-xs text-mute">{qk.description}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </>
      )}

      {step === 4 && (
        <>
          <Field label="Un aliado"><input className="input" value={d.ally} onChange={(e) => patch({ ally: e.target.value })} maxLength={40} /></Field>
          <Field label="Un rival"><input className="input" value={d.rival} onChange={(e) => patch({ rival: e.target.value })} maxLength={40} /></Field>
          <Field label="Alguien a quien debes algo"><input className="input" value={d.debt} onChange={(e) => patch({ debt: e.target.value })} maxLength={40} /></Field>
        </>
      )}

      {step === 5 && (
        <Field label="Un secreto que nadie en la mesa conoce (solo lo ve tu Director privado)">
          <AutoTextarea value={d.secret} onChange={(v) => patch({ secret: v })} maxHeight={420} />
        </Field>
      )}

      {errors.map((e) => <p key={e} className="mb-1 text-sm text-danger">{e}</p>)}
      <div className="mt-4 flex gap-2">
        {step < STEPS.length - 1 ? (
          <button className="btn-primary flex-1" disabled={!canNext} onClick={() => setStep(step + 1)}>Siguiente</button>
        ) : (
          <button className="btn-primary flex-1" onClick={finish}>Crear personaje</button>
        )}
      </div>
    </Screen>
  );
}

function TraitRow({ k, value, used, onChange }: { k: TraitKey; value?: number; used: number[]; onChange: (v: number) => void }) {
  return (
    <div className="mb-2 flex items-center gap-2">
      <span className="w-24 text-sm">{TRAIT_LABEL[k]}</span>
      <div className="flex flex-1 gap-1">
        {TRAIT_VALUES.map((v) => (
          <button key={v} disabled={used.includes(v)} className={`chip flex-1 py-2 text-center disabled:opacity-25 ${value === v ? 'chip-on' : ''}`} onClick={() => onChange(v)}>
            {v > 0 ? `+${v}` : v}
          </button>
        ))}
      </div>
    </div>
  );
}
