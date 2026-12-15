import { useEffect, useState, type ReactNode } from 'react';
import { CHANGELOG } from '@/core/changelog';
import { rankFor } from '@/core/rank';
import { THEMES } from '@/features/themes/themes';
import { DiagnosticsPanel } from '@/features/diagnostics/DiagnosticsPanel';
import { OtaPanel } from '@/features/ota/OtaPanel';
import { AccountSection } from '@/features/settings/AccountSection';
import { currentMe, type Me } from '@/services/supabase/auth';
import { supabaseConfigured } from '@/services/supabase/client';
import { exportBackup } from '@/services/storage/backup';
import { saveAndShare } from '@/services/storage/files';
import { useProfile } from '@/store/profile';
import { useSession } from '@/store/session';
import { useSettings } from '@/store/settings';
import { IconArrow, IconBack, IconBug, IconInfo, IconShare, IconSparkle } from '@/ui/icons';
import { Embers } from '@/ui/Embers';
import { Modal, Segments } from '@/ui/kit';
import { AmbientPlayer } from './AmbientPlayer';

type Sheet = null | 'novedades' | 'diagnostico' | 'compartir' | 'tema' | 'cuenta' | 'acerca';

function Row({ label, value, onClick }: { label: string; value?: string; onClick: () => void }) {
  return (
    <button className="flex w-full items-center justify-between border-b border-line px-4 py-4 text-left last:border-b-0" onClick={onClick}>
      <span className="text-[15px]">{label}</span>
      <span className="flex items-center gap-2 text-sm text-mute">{value && <span className="display text-lg text-fg">{value}</span>}<IconArrow size={16} /></span>
    </button>
  );
}
function Tile({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button className="card flex aspect-square flex-col items-center justify-center gap-3 !p-2 text-mute active:text-fg" onClick={onClick}>
      {icon}<span className="text-[11px] uppercase tracking-[0.14em]">{label}</span>
    </button>
  );
}

export function AccountScreen({ onBack, onConfig }: { onBack: () => void; onConfig: () => void }) {
  const s = useSettings();
  const profile = useProfile();
  const room = useSession((x) => x.snap?.room);
  const [me, setMe] = useState<Me | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [taps, setTaps] = useState(0);
  const [msg, setMsg] = useState('');
  const rank = rankFor(profile.xp);
  useEffect(() => {
    if (supabaseConfigured) void currentMe(s.nickname).then(setMe).catch(() => setMe(null));
  }, [s.nickname]);

  const themeName = [...THEMES, { id: 'custom', name: 'Personalizado' }].find((t) => t.id === s.theme)?.name ?? '';
  const tapVersion = () => {
    const n = taps + 1;
    setTaps(n);
    if (n >= 5) { s.set({ diagnostics: true }); setSheet('diagnostico'); setTaps(0); }
  };

  return (
    <div className="relative flex h-full flex-col">
      <Embers count={10} />
      <header className="relative z-10 flex items-center gap-1 px-3 py-3">
        <button className="flex h-10 items-center gap-2 rounded-full px-2 text-mute" onClick={onBack}><IconBack size={20} /><span className="text-[11px] uppercase tracking-[0.16em]">Cuenta</span></button>
      </header>
      <main className="relative z-10 flex-1 space-y-5 overflow-y-auto px-4 pb-10">
        <section>
          <h1 className="display text-5xl leading-none">{s.nickname || 'Viajero'}</h1>
          <p className="mt-2 text-sm text-mute">{me?.email ?? 'Invitado · Vincular cuenta'}</p>
        </section>

        <section className="card">
          <p className="label">Rango {rank.rank} de 10</p>
          <p className="display text-3xl">{rank.name}</p>
          <p className="mb-3 mt-1 text-sm text-mute">{rank.need === null ? 'Has alcanzado el rango máximo' : `${rank.into} de ${rank.need} puntos hacia el siguiente rango`}</p>
          <Segments value={rank.rank} total={10} />
        </section>

        <section className="grid grid-cols-3 gap-3">
          <Tile icon={<IconSparkle size={26} />} label="Novedades" onClick={() => setSheet('novedades')} />
          <Tile icon={<IconBug size={26} />} label="Diagnóstico" onClick={() => setSheet('diagnostico')} />
          <Tile icon={<IconShare size={26} />} label="Compartir" onClick={() => setSheet('compartir')} />
        </section>

        <AmbientPlayer />

        <section className="card !p-0">
          <Row label="Tema visual" value={themeName} onClick={() => setSheet('tema')} />
          <Row label="Configuración" onClick={onConfig} />
          <Row label="Cuenta" onClick={() => setSheet('cuenta')} />
          <Row label="Acerca de" onClick={() => setSheet('acerca')} />
        </section>
        <button className="w-full py-2 text-center text-[11px] uppercase tracking-[0.16em] text-mute" onClick={tapVersion}>Versión {__APP_VERSION__}{taps > 0 ? ` · ${5 - taps}` : ''}</button>
      </main>

      {sheet === 'novedades' && (
        <Modal title="Novedades" onClose={() => setSheet(null)}>
          {CHANGELOG.map((c) => (
            <div key={c.version} className="mb-4"><p className="label">Versión {c.version}</p><ul className="narr list-disc pl-5">{c.notes.map((n) => <li key={n}>{n}</li>)}</ul></div>
          ))}
          <OtaPanel />
        </Modal>
      )}
      {sheet === 'diagnostico' && <DiagnosticsPanel onClose={() => setSheet(null)} />}
      {sheet === 'compartir' && (
        <Modal title="Compartir" onClose={() => setSheet(null)}>
          {room && <p className="narr mb-4">Invita a tu mesa con el código <span className="display text-2xl tracking-widest">{room.code}</span>.</p>}
          <button className="btn-primary w-full" onClick={() => void exportBackup().then((j) => saveAndShare(`tavern-backup-${new Date().toISOString().slice(0, 10)}.json`, j)).then(() => setMsg('Copia lista para compartir.')).catch((e: Error) => setMsg(e.message))}>Exportar copia de seguridad</button>
          {msg && <p className="mt-3 text-sm text-mute">{msg}</p>}
        </Modal>
      )}
      {sheet === 'tema' && (
        <Modal title="Tema visual" onClose={() => setSheet(null)}>
          <div className="grid grid-cols-2 gap-2">
            {[...THEMES, { id: 'custom' as const, name: 'Personalizado' }].map((t) => <button key={t.id} className={`chip py-3 text-left ${s.theme === t.id ? 'chip-on' : ''}`} onClick={() => s.set({ theme: t.id })}>{t.name}</button>)}
          </div>
        </Modal>
      )}
      {sheet === 'cuenta' && <Modal title="Cuenta" onClose={() => setSheet(null)}><AccountSection /></Modal>}
      {sheet === 'acerca' && (
        <Modal title="Acerca de" onClose={() => setSheet(null)}>
          <p className="narr"><span className="mb-2 flex items-center gap-2 text-world"><IconInfo size={18} /></span>Ballentine&apos;s Tavern es un juego de rol narrativo en castellano para jugar entre amigos. El Director es una IA que funciona con tu propia clave de Gemini, guardada solo en este dispositivo.</p>
        </Modal>
      )}
    </div>
  );
}
