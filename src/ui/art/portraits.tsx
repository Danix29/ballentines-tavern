import type { ReactNode } from 'react';

export const ARCHETYPES = [
  { id: 'errante', name: 'El Errante', hint: 'Capa de viaje y un pasado a cuestas' },
  { id: 'erudito', name: 'La Erudita', hint: 'Libros, lámpara y demasiadas preguntas' },
  { id: 'guardian', name: 'El Centinela', hint: 'Yelmo abollado y juramentos rotos' },
  { id: 'sombra', name: 'La Sombra', hint: 'Capucha, silencio y una sonrisa' },
] as const;
export type ArchetypeId = (typeof ARCHETYPES)[number]['id'] | 'tabernero';

function Bust({ children, tint = '217 160 66' }: { children: ReactNode; tint?: string }) {
  return (
    <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
      <defs>
        <radialGradient id="pg" cx="0.5" cy="0.38" r="0.7"><stop offset="0" stopColor={`rgb(${tint})`} stopOpacity="0.45" /><stop offset="1" stopColor={`rgb(${tint})`} stopOpacity="0" /></radialGradient>
        <linearGradient id="pf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#14141a" /><stop offset="1" stopColor="#050507" /></linearGradient>
      </defs>
      <rect width="200" height="200" fill="#050507" />
      <rect width="200" height="200" fill="url(#pg)" />
      {children}
      <rect width="200" height="200" fill="none" stroke={`rgb(${tint})`} strokeOpacity="0.25" />
    </svg>
  );
}
const rim = (t: string) => ({ stroke: `rgb(${t})`, strokeOpacity: 0.55, strokeWidth: 1.2 });

export function Portrait({ id, tint = '217 160 66' }: { id: ArchetypeId; tint?: string }) {
  const r = rim(tint);
  switch (id) {
    case 'errante':
      return <Bust tint={tint}><path d="M20 200c4-46 34-62 80-62s76 16 80 62Z" fill="url(#pf)" {...r} /><path d="M58 98c0-34 20-52 42-52s42 18 42 52c0 24-10 36-42 40-32-4-42-16-42-40Z" fill="url(#pf)" {...r} /><path d="M78 100c6 8 14 10 22 10s16-2 22-10" stroke="#000" strokeWidth="14" fill="none" opacity="0.6" /><circle cx="86" cy="98" r="2" fill={`rgb(${tint})`} /><circle cx="114" cy="98" r="2" fill={`rgb(${tint})`} /></Bust>;
    case 'erudito':
      return <Bust tint={tint}><path d="M24 200c5-42 32-58 76-58s71 16 76 58Z" fill="url(#pf)" {...r} /><ellipse cx="100" cy="96" rx="32" ry="40" fill="#1a1a22" {...r} /><path d="M66 78c8-30 60-30 68 0-14-10-54-10-68 0Z" fill="#05050a" {...r} /><circle cx="88" cy="96" r="8" fill="none" {...r} /><circle cx="112" cy="96" r="8" fill="none" {...r} /><path d="M96 96h8" {...r} /><path d="M150 150v30M142 150h16" stroke={`rgb(${tint})`} strokeWidth="2" /><circle cx="150" cy="140" r="10" fill={`rgb(${tint})`} opacity="0.55" /></Bust>;
    case 'guardian':
      return <Bust tint={tint}><path d="M16 200c4-40 30-56 84-56s80 16 84 56Z" fill="url(#pf)" {...r} /><path d="M62 108V84c0-26 16-42 38-42s38 16 38 42v24c0 22-14 34-38 34s-38-12-38-34Z" fill="#17171d" {...r} /><path d="M70 92h60M100 62v70" stroke="#000" strokeWidth="9" opacity="0.7" /><path d="M70 92h60" {...r} /><path d="M100 42v-14l10 8" {...r} fill="none" /></Bust>;
    case 'sombra':
      return <Bust tint={tint}><path d="M14 200c6-50 36-66 86-66s80 16 86 66Z" fill="url(#pf)" {...r} /><path d="M54 120c-8-44 14-84 46-84s54 40 46 84c-10 14-26 20-46 20s-36-6-46-20Z" fill="#0b0b10" {...r} /><path d="M72 110c8-14 48-14 56 0-10 12-46 12-56 0Z" fill="#000" /><path d="M88 108h.1M112 108h.1" stroke={`rgb(${tint})`} strokeWidth="3" strokeLinecap="round" /><path d="M86 126c8 5 20 5 28 0" {...r} fill="none" /></Bust>;
    case 'tabernero':
      return <Bust tint="167 139 250"><path d="M18 200c6-44 34-60 82-60s76 16 82 60Z" fill="url(#pf)" {...rim('167 139 250')} /><ellipse cx="100" cy="92" rx="34" ry="40" fill="#1c1a24" {...rim('167 139 250')} /><path d="M68 104c4 30 20 44 32 44s28-14 32-44c-10 10-20 14-32 14s-22-4-32-14Z" fill="#0a0910" {...rim('167 139 250')} /><path d="M74 78c6-16 46-16 52 0" {...rim('167 139 250')} fill="none" /><circle cx="88" cy="90" r="2.4" fill="#e8d9ff" /><circle cx="112" cy="90" r="2.4" fill="#e8d9ff" /><rect x="150" y="136" width="14" height="38" rx="2" fill="#241f36" stroke="#e8d9ff" strokeOpacity="0.4" /><path d="M157 122c4 6 5 9 0 13-5-4-4-7 0-13Z" fill="#f3e3a8" /><circle cx="157" cy="130" r="26" fill="#f3e3a8" opacity="0.1" /></Bust>;
  }
}
