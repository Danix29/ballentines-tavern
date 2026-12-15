import { DICE_SETS, type DiceSetId } from '@/features/dice3d/sets';

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/** Vista previa del d20 de cada set para la vitrina (SVG, sin WebGL). */
export function D20Preview({ id, size = 96 }: { id: DiceSetId; size?: number }) {
  const set = DICE_SETS.find((s) => s.id === id) ?? (DICE_SETS[0] as (typeof DICE_SETS)[number]);
  const body = hex(set.body);
  const lit = hex(Math.min(0xffffff, set.body + 0x242424));
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <linearGradient id={`d-${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={lit} /><stop offset="1" stopColor={body} /></linearGradient>
      </defs>
      <path d="M50 6 88 28v44L50 94 12 72V28L50 6Z" fill={`url(#d-${id})`} stroke={set.number} strokeOpacity="0.5" strokeWidth="1.2" />
      <path d="M50 6 12 72h76L50 6ZM12 28l38 20 38-20M50 48v46" fill="none" stroke={set.number} strokeOpacity="0.28" strokeWidth="1" />
      <text x="50" y="62" textAnchor="middle" fontSize="20" fontWeight="600" fill={set.number} fontFamily="Georgia, serif">20</text>
    </svg>
  );
}
