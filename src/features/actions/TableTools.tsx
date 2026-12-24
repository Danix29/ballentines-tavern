import { useState } from 'react';
import { TABLE_NAMES, pickRow, rollTable, tableRows } from '@/core/oracle';
import { describeNpc, makeNpc } from '@/core/npc';
import { searchMessages } from '@/core/search';
import { rollSummary } from '@/core/tableStats';
import { NO_SAFETY, parseTopics, xCardMessage } from '@/core/safety';
import { copyText } from '@/services/clipboard';
import { kv } from '@/services/storage/prefs';
import { AutoTextarea } from '@/ui/AutoTextarea';
import { Field, Modal } from '@/ui/kit';
import { ShareRow } from './ShareRow';
import type { ActionCtx } from './types';

export function SearchModal({ ctx }: { ctx: ActionCtx }) {
  const [q, setQ] = useState('');
  const hits = searchMessages(ctx.snap.messages, q, ctx.me.id);
  return (
    <Modal title="Buscar en el relato" onClose={ctx.close}>
      <input className="input mb-3" type="search" value={q} autoFocus onChange={(e) => setQ(e.target.value)} placeholder="Nombre, lugar, objeto…" aria-label="Buscar en el relato" />
      {q.trim() && !hits.length && <p className="text-sm text-mute">Sin coincidencias.</p>}
      {hits.map((h) => (
        <button key={h.id} className="card mb-2 block w-full text-left" onClick={() => ctx.goTo?.(h.id)}>
          <span className="label">{h.author}</span>
          <span className="narr !text-[15px]">{h.snippet}</span>
        </button>
      ))}
    </Modal>
  );
}

export function OracleModal({ ctx }: { ctx: ActionCtx }) {
  const [last, setLast] = useState<{ table: string; text: string } | null>(null);
  const [secret, setSecret] = useState('');
  const [own, setOwn] = useState(() => kv.getItem('bt.table.own') ?? '');
  const [sent, setSent] = useState('');
  return (
    <Modal title="Tablas aleatorias" onClose={ctx.close}>
      <div className="mb-3 flex flex-wrap gap-2">
        {TABLE_NAMES.map((t) => <button key={t} className={`chip ${last?.table === t ? 'chip-on' : ''}`} onClick={() => { setLast({ table: t, text: rollTable(t) }); setSent(''); }}>{t}</button>)}
      </div>
      <details className="mb-3 rounded-2xl border border-line p-3">
        <summary className="label !mb-0 cursor-pointer">Tu tabla (una opción por línea)</summary>
        <AutoTextarea className="mt-2 min-h-24" maxHeight={220} value={own} onChange={(v) => { setOwn(v); kv.setItem('bt.table.own', v); }} placeholder={'Lluvia\nNiebla\nSol de justicia'} aria-label="Opciones de tu tabla" />
        <button className="btn mt-2 w-full" disabled={!tableRows(own).length} onClick={() => { setLast({ table: 'Tu tabla', text: pickRow(tableRows(own)) }); setSent(''); }}>Tirar en tu tabla</button>
      </details>
      <button className="btn mb-3 w-full" onClick={() => { const n = makeNpc(); setLast({ table: 'PNJ', text: describeNpc(n) }); setSecret(n.secret); setSent(''); }}>Generar PNJ con personalidad</button>
      {last?.table === 'PNJ' && secret && <p className="mb-2 text-xs text-mute">Secreto (solo para ti, no se envía): {secret}.</p>}
      {last && (
        <div className="card" role="status">
          <p className="label">{last.table}</p>
          <p className="narr">{last.text}</p>
          <div className="mt-3 flex gap-2">
            <button className="btn flex-1" onClick={() => void copyText(last.text)}>Copiar</button>
            <button className="btn-primary flex-1" disabled={!!sent} onClick={() => void ctx.post(`${last.table}: ${last.text}`, null, 'ooc').then(() => setSent('Enviado a la mesa.')).catch((e: Error) => setSent(e.message))}>Enviar a la mesa</button>
          </div>
          {sent && <p className="mt-2 text-xs text-mute">{sent}</p>}
        </div>
      )}
    </Modal>
  );
}

export function StatsModal({ ctx }: { ctx: ActionCtx }) {
  const rows = rollSummary(ctx.snap.messages);
  return (
    <Modal title="Estadísticas de tiradas" onClose={ctx.close}>
      {!rows.length && <p className="narr narr-i text-mute">Todavía no se ha tirado ningún dado en esta campaña.</p>}
      {rows.map((r) => (
        <div key={r.name} className="card mb-2">
          <p className="display text-xl">{r.name}</p>
          <p className="text-sm">{r.rolls} {r.rolls === 1 ? 'tirada' : 'tiradas'} · media {r.average} · mejor {r.best}</p>
          <p className="text-xs text-mute">{r.successes} éxitos · {r.crits} críticos · {r.fumbles} pifias</p>
        </div>
      ))}
    </Modal>
  );
}

export function NotesModal({ ctx }: { ctx: ActionCtx }) {
  const key = `bt.notes.${ctx.snap.campaignId}`;
  const [text, setText] = useState(() => kv.getItem(key) ?? '');
  return (
    <Modal title="Notas de mesa" onClose={ctx.close}>
      <p className="mb-2 text-xs text-mute">Privadas mientras no las compartas; el Director nunca las lee. Se guardan solas.</p>
      <AutoTextarea className="min-h-40" maxHeight={360} value={text} onChange={(v) => { setText(v); kv.setItem(key, v); }} placeholder="Secretos, nombres que no quieres olvidar, ideas…" aria-label="Notas de mesa" />
      <ShareRow ctx={ctx} name="notas" data={text} onLoad={(d) => { const v = String(d); setText(v); kv.setItem(key, v); }} />
    </Modal>
  );
}

export function SafetyModal({ ctx }: { ctx: ActionCtx }) {
  const safety = ctx.snap.config.safety ?? NO_SAFETY;
  const [lines, setLines] = useState(safety.lines.join(', '));
  const [veils, setVeils] = useState(safety.veils.join(', '));
  const [msg, setMsg] = useState('');
  const save = () => {
    ctx.patchConfig({ safety: { lines: parseTopics(lines), veils: parseTopics(veils) } });
    setMsg(ctx.canConfig ? 'Guardado. El Director lo respetará desde el próximo turno.' : 'No se ha guardado: pídeselo al anfitrión. La Tarjeta X sí puedes usarla.');
  };
  const xCard = async () => {
    try {
      // Sin firma en pantalla; kind 'msg' para que el Director la lea.
      await ctx.backend.postMessage(xCardMessage(ctx.snap.campaignId, ctx.me.id, ctx.snap.config.chapter));
      ctx.trigger();
      ctx.close();
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  return (
    <Modal title="Seguridad de mesa" onClose={ctx.close}>
      <button className="btn-danger mb-1 w-full py-4 text-base" onClick={() => void xCard()}>Tarjeta X: cortar la escena</button>
      <p className="mb-4 text-xs text-mute">Sin explicaciones: el Director cambia de rumbo.</p>
      <Field label="Líneas: nunca aparecen (separadas por comas)"><input className="input" value={lines} onChange={(e) => setLines(e.target.value)} placeholder="arañas, tortura" /></Field>
      <Field label="Velos: ocurren fuera de plano"><input className="input" value={veils} onChange={(e) => setVeils(e.target.value)} placeholder="muertes, romance" /></Field>
      <button className="btn-primary w-full" onClick={save}>Guardar</button>
      {msg && <p className="mt-2 text-xs text-mute" role="status">{msg}</p>}
    </Modal>
  );
}
