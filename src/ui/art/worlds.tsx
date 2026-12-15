import { useId, type ReactNode } from 'react';

/** Ilustraciones locales de los 6 mundos: SVG multicapa (cielo, volumen, siluetas, bruma y grano). Coste de cuota: cero. */
const stars = (n: number, seed: number, maxY: number) =>
  Array.from({ length: n }, (_, i) => {
    const r = (k: number) => ((Math.sin((i + seed) * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
    return <circle key={i} cx={r(1) * 400} cy={r(2) * maxY} r={0.4 + r(3) * 1.1} fill="#fff" opacity={0.25 + r(4) * 0.6} />;
  });

function Frame({ children, sky, glow, glowAt = [200, 170] }: { children: ReactNode; sky: [string, string, string]; glow: string; glowAt?: [number, number] }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 400 560" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={sky[0]} /><stop offset="0.55" stopColor={sky[1]} /><stop offset="1" stopColor={sky[2]} /></linearGradient>
        <radialGradient id={`${id}g`} cx={glowAt[0] / 400} cy={glowAt[1] / 560} r="0.55"><stop offset="0" stopColor={glow} stopOpacity="0.55" /><stop offset="1" stopColor={glow} stopOpacity="0" /></radialGradient>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={glow} stopOpacity="0" /><stop offset="1" stopColor={glow} stopOpacity="0.22" /></linearGradient>
        <filter id={`${id}n`} x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" /><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.09 0" /></filter>
      </defs>
      <rect width="400" height="560" fill={`url(#${id}s)`} />
      <rect width="400" height="560" fill={`url(#${id}g)`} />
      {children}
      <rect y="330" width="400" height="230" fill={`url(#${id}m)`} />
      <rect width="400" height="560" filter={`url(#${id}n)`} />
    </svg>
  );
}

const Ground = ({ d, fill, o = 1 }: { d: string; fill: string; o?: number }) => <path d={d} fill={fill} opacity={o} />;

function Orvandel() {
  return (
    <Frame sky={['#05061a', '#0d1038', '#171a52']} glow="#6e7bf0" glowAt={[270, 140]}>
      {stars(70, 1, 300)}
      <circle cx="270" cy="140" r="46" fill="#c9cffa" opacity="0.92" /><circle cx="285" cy="128" r="44" fill="#0d1038" opacity="0.55" />
      <Ground d="M0 400 L60 360 L120 385 L190 330 L260 380 L330 345 L400 390 V560 H0Z" fill="#0a0c2a" />
      <Ground d="M120 400 V300 l10-18 10 18 v-40 l8-20 8 20 v40 l12-26 12 26 v110 Z M165 240 V215 l6-14 6 14" fill="#04050f" />
      <Ground d="M0 470 C80 430 150 480 230 450 S360 440 400 465 V560 H0Z" fill="#05061a" />
      <path d="M40 470 L44 410 M44 430 L26 410 M44 420 L62 400 M360 470 L356 420 M356 440 L340 425" stroke="#02030a" strokeWidth="3" strokeLinecap="round" />
    </Frame>
  );
}
function Posada() {
  return (
    <Frame sky={['#120a06', '#2a160c', '#4a2812']} glow="#e08c42" glowAt={[200, 380]}>
      {stars(30, 2, 200)}
      <Ground d="M0 430 C90 395 170 420 250 405 S370 400 400 420 V560 H0Z" fill="#1a0e07" />
      <Ground d="M95 440 V340 L200 280 L305 340 V440Z" fill="#0a0503" />
      <Ground d="M95 340 L200 280 L305 340 L290 345 L200 296 L110 345Z" fill="#2a160c" />
      <rect x="140" y="370" width="34" height="38" fill="#f0a24f" /><rect x="230" y="370" width="34" height="38" fill="#e08c42" />
      <path d="M187 410 h26 v30 h-26Z" fill="#c6762f" />
      <path d="M255 300 v-34 h16 v40" fill="#0a0503" />
      <path d="M263 262 c-4-12 8-14 4-28 8 6 14 16 6 28Z" fill="#ffffff" opacity="0.12" />
      <path d="M318 360 h40 M338 360 v-26" stroke="#0a0503" strokeWidth="3" /><path d="M326 366 h24 v18 h-24Z" fill="#0a0503" />
      <path d="M335 330 l8-5 6 4-6 5Z" fill="#05030a" />
      <Ground d="M0 470 C100 450 200 480 300 462 S380 458 400 470 V560 H0Z" fill="#070402" />
    </Frame>
  );
}
function Neon() {
  const buildings = [[0, 280, 50], [46, 210, 44], [86, 300, 40], [122, 170, 52], [170, 250, 46], [212, 190, 40], [248, 290, 50], [294, 140, 46], [336, 240, 64]];
  return (
    <Frame sky={['#020610', '#06162a', '#0a2a40']} glow="#38c8dc" glowAt={[200, 300]}>
      {buildings.map(([x, y, w], i) => (
        <g key={i}>
          <rect x={x} y={y} width={w} height={560 - (y ?? 0)} fill={i % 2 ? '#04101c' : '#071a2a'} />
          {Array.from({ length: 9 }, (_, k) => <rect key={k} x={(x ?? 0) + 6 + (k % 3) * 13} y={(y ?? 0) + 14 + Math.floor(k / 3) * 22} width="6" height="8" fill={(i + k) % 3 ? '#38c8dc' : '#f0507a'} opacity={(i * k) % 4 ? 0.7 : 0.15} />)}
        </g>
      ))}
      <rect x="122" y="168" width="52" height="3" fill="#38c8dc" /><rect x="294" y="138" width="46" height="3" fill="#f0507a" />
      {Array.from({ length: 40 }, (_, i) => <line key={i} x1={(i * 47) % 400} y1={(i * 71) % 520} x2={((i * 47) % 400) - 5} y2={((i * 71) % 520) + 24} stroke="#9fe8f4" strokeWidth="0.6" opacity="0.35" />)}
      <rect y="470" width="400" height="90" fill="#02060d" opacity="0.8" />
      <path d="M0 490 H400" stroke="#38c8dc" strokeWidth="1" opacity="0.4" />
    </Frame>
  );
}
function Bruma() {
  return (
    <Frame sky={['#0a0612', '#1a1030', '#2a1c4a']} glow="#a78bfa" glowAt={[110, 250]}>
      {stars(25, 4, 180)}
      <Ground d="M290 470 V170 h20 V140 l10-20 10 20 v30 h20 V470Z" fill="#0b0716" />
      <circle cx="320" cy="205" r="14" fill="#2a1c4a" stroke="#a78bfa" strokeWidth="1.2" opacity="0.8" />
      <path d="M0 440 Q60 400 120 440 T240 440 T360 440 T480 440 V560 H0Z" fill="#0b0716" />
      <path d="M108 440 V240 M108 240 h-14 M94 240 v-20 h28 v20Z" stroke="#05030a" strokeWidth="4" fill="#05030a" />
      <rect x="96" y="214" width="24" height="28" fill="#f3e3a8" opacity="0.9" /><circle cx="108" cy="228" r="60" fill="#f3e3a8" opacity="0.12" />
      <Ground d="M0 480 C100 460 200 490 300 470 S380 470 400 480 V560 H0Z" fill="#05030a" />
      <ellipse cx="200" cy="450" rx="260" ry="30" fill="#a78bfa" opacity="0.1" /><ellipse cx="120" cy="400" rx="200" ry="22" fill="#a78bfa" opacity="0.08" />
    </Frame>
  );
}
function Espira() {
  return (
    <Frame sky={['#020a0a', '#052018', '#0d3a2c']} glow="#5ec8a0" glowAt={[200, 220]}>
      {stars(90, 5, 420)}
      <circle cx="80" cy="120" r="34" fill="#0b3b2e" /><ellipse cx="80" cy="120" rx="60" ry="9" fill="none" stroke="#5ec8a0" strokeWidth="1.4" opacity="0.7" transform="rotate(-18 80 120)" />
      <Ground d="M200 70 L214 250 L240 470 H160 L186 250Z" fill="#02100c" />
      <path d="M200 70 V30 M190 110 h20 M184 190 h32" stroke="#5ec8a0" strokeWidth="1.2" opacity="0.8" />
      <circle cx="200" cy="40" r="4" fill="#9ff0d0" /><circle cx="200" cy="40" r="16" fill="#5ec8a0" opacity="0.25" />
      <Ground d="M0 480 C90 450 150 470 200 455 S330 440 400 470 V560 H0Z" fill="#010806" />
    </Frame>
  );
}
function Yermo() {
  return (
    <Frame sky={['#100506', '#2a0d0f', '#5a1a18']} glow="#d65a50" glowAt={[250, 330]}>
      <circle cx="250" cy="330" r="64" fill="#e8776a" opacity="0.85" /><circle cx="250" cy="330" r="64" fill="#2a0d0f" opacity="0.25" />
      <rect y="380" width="400" height="180" fill="#2a1210" />
      <Ground d="M0 400 H400 V420 H0Z" fill="#c9a89a" o={0.28} />
      <Ground d="M0 470 C80 440 160 478 240 452 S360 450 400 468 V560 H0Z" fill="#100405" />
      <path d="M70 450 V360 l12-24 12 24 v40 l14-18 v68Z M70 380 h-20 l-8 24" fill="#07090a" />
      <path d="M300 460 L316 392 L332 460 M308 428 h16" stroke="#07090a" strokeWidth="3.5" fill="none" />
      <path d="M0 520 C100 500 200 530 400 505 V560 H0Z" fill="#070203" />
    </Frame>
  );
}

const SCENES: Record<string, () => ReactNode> = {
  'fantasia-oscura': Orvandel, 'taberna-medieval': Posada, cyberpunk: Neon, 'misterio-victoriano': Bruma, 'sci-fi': Espira, apocaliptico: Yermo,
};

export function WorldArt({ settingId, className = '' }: { settingId: string; className?: string }) {
  const Scene = SCENES[settingId] ?? Posada;
  return <div className={`overflow-hidden ${className}`}>{Scene()}</div>;
}
