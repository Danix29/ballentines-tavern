import { DICE_SETS, TRAYS } from '@/features/dice3d/sets';
import { SET_RULES, isSetUnlocked } from '@/core/unlocks';
import { useSettings } from '@/store/settings';
import { useProfile } from '@/store/profile';
import { ArtOr } from '@/ui/art/ArtOr';
import { D20Preview } from '@/ui/art/dice';
import { IconArrow, IconD20 } from '@/ui/icons';
import { Eyebrow } from '@/ui/kit';

export function DiceTab({ onLauncher }: { onLauncher: () => void }) {
  const p = useProfile();
  const tint = useSettings((s) => s.diceTint ?? '');
  const setSettings = useSettings((s) => s.set);
  return (
    <div className="page">
      <button className="btn-primary mt-2 flex w-full items-center justify-center gap-2 py-3.5 text-[15px]" onClick={onLauncher}>
        <IconD20 size={20} /> Lanzador 3D libre <IconArrow size={18} />
      </button>
      <p className="mt-2 text-center text-[11px] uppercase tracking-[0.16em] text-mute">d4 · d6 · d8 · d10 · d12 · d20 · d100 · ventaja y desventaja</p>

      <Eyebrow className="mt-8">Vitrina de dados</Eyebrow>
      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3">
        {DICE_SETS.map((s) => {
          const unlocked = isSetUnlocked(s.id, p);
          const equipped = p.equippedSet === s.id;
          return (
            <div key={s.id} className={`rounded-2xl border p-3 text-center ${equipped ? 'border-world/60' : 'border-line'}`} style={{ background: 'radial-gradient(circle at 50% 30%, rgba(255,255,255,0.05), transparent 65%), #09090b' }}>
              <div className={`flex justify-center py-2 ${unlocked ? '' : 'opacity-35'}`}><ArtOr src={s.art} className="h-24 w-24"><D20Preview id={s.id} /></ArtOr></div>
              <p className="display text-lg leading-tight">{s.name}</p>
              {unlocked ? (
                <button className={`mt-2 w-full rounded-xl border py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] ${equipped ? 'border-world/50 bg-world/15 text-fg' : 'border-line text-mute'}`} disabled={equipped} onClick={() => p.equip(s.id)}>
                  {equipped ? 'Equipado' : 'Equipar'}
                </button>
              ) : (
                <p className="mt-2 rounded-xl border border-dashed border-line py-1.5 text-[11px] uppercase tracking-[0.12em] text-mute">{SET_RULES[s.id].need}</p>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-mute">Los dados especiales se ganan jugando: no hay pagos ni créditos.</p>

      <Eyebrow className="mt-8">Color propio</Eyebrow>
      <div className="mt-3 flex items-center gap-3">
        <input type="color" className="h-11 w-16 rounded-xl border border-line bg-bg" value={tint || '#7a2e2e'} onChange={(e) => setSettings({ diceTint: e.target.value })} aria-label="Color de los dados" />
        <p className="flex-1 text-xs text-mute">{tint ? 'Se aplica al set equipado; conserva su relieve y su brillo.' : 'Elige un color para teñir el set equipado.'}</p>
        {tint && <button className="chip" onClick={() => setSettings({ diceTint: '' })}>Original</button>}
      </div>

      <Eyebrow className="mt-8">Bandeja</Eyebrow>
      <div className="mt-3 flex flex-wrap gap-2">
        {TRAYS.map((t) => (
          <button key={t.id} className={`chip ${t.art ? 'w-[calc(50%-0.25rem)] !p-1.5 text-center' : ''} ${p.tray === t.id ? 'chip-on' : ''}`} onClick={() => p.setTray(t.id)}>
            <ArtOr src={t.art} className="mb-1 aspect-video w-full rounded-lg">{null}</ArtOr>
            {t.name}
          </button>
        ))}
      </div>
    </div>
  );
}
