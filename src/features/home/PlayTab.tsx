import { useEffect, useState } from 'react';
import { SETTINGS } from '@/core/templates';
import type { Character } from '@/core/schemas/state';
import { DEFAULT_ACCENT, applyWorldAccent } from '@/core/world';
import { glowBackground } from '@/core/glow';
import { log } from '@/core/logger';
import { useToast } from '@/services/notify';
import { suggestAmbient } from '@/services/ambient';
import { db, type CampaignRow } from '@/services/storage/db';
import { countScenes } from '@/services/storage/scenes';
import { keyRing } from '@/store/runtime';
import { IconArchive, IconArrow, IconPlus } from '@/ui/icons';
import { Eyebrow } from '@/ui/kit';
import { CharacterPortrait } from './CharacterPortrait';

interface Active {
  row: CampaignRow;
  character?: Character;
  /** Sin valor mientras se cuenta. */
  turn?: number;
}

export function PlayTab({ onNew, onDemo, onOpenLocal, onReady }: { /** Ya se ve la campaña en curso. */ onReady?: () => void; onNew: () => void; onDemo: () => void; onOpenLocal: (id: string) => void }) {
  const [rows, setRows] = useState<CampaignRow[] | null>(null);
  const [active, setActive] = useState<Active | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    void db.campaigns.orderBy('updatedAt').reverse().toArray()
      .then((all) => setRows(all.filter((r) => !r.archived)))
      .catch((e: Error) => { log.error('db', e.message); setRows([]); useToast.getState().show('No se pudieron leer tus campañas guardadas.'); });
  }, [version]);

  useEffect(() => {
    const row = rows?.[0];
    if (!row) {
      setActive(null);
      applyWorldAccent(undefined);
      return;
    }
    const world = SETTINGS.find((s) => s.id === row.config.settingId);
    applyWorldAccent(world?.accent);
    if (world) suggestAmbient(world.ambient);
    let gone = false;
    void (async () => {
      const [ch, turn] = await Promise.all([db.characters.where('campaignId').equals(row.id).first(), countScenes(row.id).catch(() => undefined)]);
      if (gone) return;
      setActive({ row, character: ch as Character | undefined, turn });
      onReady?.();
    })();
    return () => { gone = true; applyWorldAccent(undefined); };
  }, [rows, onReady]);

  const archive = async (c: CampaignRow) => {
    await db.campaigns.update(c.id, { archived: true });
    setVersion((v) => v + 1);
    useToast.getState().show(`«${c.config.title}» archivada.`, { label: 'Deshacer', run: () => void db.campaigns.update(c.id, { archived: false }).then(() => setVersion((v) => v + 1)) });
  };

  const tpl = SETTINGS.find((s) => s.id === active?.row.config.settingId);
  const others = (rows ?? []).slice(1);

  return (
    <div className="page">
      {active ? (
        <section className="pt-6 text-center">
          <div className="relative">
            <div className="pointer-events-none absolute -inset-x-4 -bottom-16 -top-2" style={{ background: glowBackground(tpl?.accent ?? DEFAULT_ACCENT, active.character) }} aria-hidden="true" />
            <div className="relative"><CharacterPortrait character={active.character} tint={tpl?.accent} /></div>
          </div>
          <h2 className="display mt-8 text-[34px] leading-tight">{active.row.config.title}</h2>
          <Eyebrow className="mt-2">Capítulo {active.row.config.chapter}{active.turn !== undefined && ` · Turno ${Math.max(1, active.turn)}`}</Eyebrow>
          <button className="btn-primary mt-6 flex w-full items-center justify-center gap-2 py-3.5 text-[15px]" onClick={() => onOpenLocal(active.row.id)}>
            Continúa tu historia <IconArrow size={18} />
          </button>
        </section>
      ) : rows ? (
        <section className="pt-10 text-center">
          <h2 className="display text-4xl">La taberna espera</h2>
          <p className="narr narr-i mt-3 text-mute">Aún no hay ninguna historia en marcha. Elige un mundo y empieza la primera.</p>
        </section>
      ) : null}

      <button className="card mt-8 flex w-full items-center gap-3 text-left" onClick={onNew}>
        <span className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-world"><IconPlus size={18} /></span>
        <span className="flex-1 whitespace-nowrap text-[15px]">Nueva campaña</span>
        <span className="whitespace-nowrap text-[10px] uppercase tracking-[0.14em] text-mute">Solitario · Online</span>
      </button>

      {rows && !rows.some((r) => r.config.demo) && (rows.length === 0 || !keyRing.hasAny()) && (
        <button className="btn mt-3 w-full" onClick={onDemo}>Aprender jugando: partida de muestra sin clave</button>
      )}

      <div className="mt-8">
        <Eyebrow>Otras campañas</Eyebrow>
        {others.length === 0 ? (
          <p className="narr narr-i mt-3 text-mute">No hay otras campañas.</p>
        ) : (
          <div className="cards-grid mt-3">{others.map((c) => (
            <div key={c.id} className="card flex items-center gap-3 !py-3">
              <button className="flex-1 text-left" onClick={() => onOpenLocal(c.id)}>
                <span className="display block text-xl">{c.config.title}</span>
                <span className="text-[11px] uppercase tracking-[0.16em] text-mute">Capítulo {c.config.chapter} · {c.mode === 'solo' ? 'Solitario' : 'Pass & Play'}</span>
              </button>
              <button className="p-2 text-mute" aria-label="Archivar campaña" onClick={() => void archive(c)}>
                <IconArchive size={18} />
              </button>
            </div>
          ))}</div>
        )}
      </div>
    </div>
  );
}
