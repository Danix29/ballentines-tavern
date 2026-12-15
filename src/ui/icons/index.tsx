import type { ReactNode, SVGProps } from 'react';

export type IconProps = Omit<SVGProps<SVGSVGElement>, 'children'> & { size?: number };

/** Trazo fino uniforme (1.5), monocromático (currentColor). Todo el set es propio: sin iconos genéricos de terceros. */
function make(name: string, body: ReactNode) {
  const C = ({ size = 20, ...rest }: IconProps) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...rest}>
      {body}
    </svg>
  );
  C.displayName = `Icon${name}`;
  return C;
}

// --- Símbolos con alma de la app ---
export const IconFlame = make('Flame', <path d="M12 3c.6 3.2 4.5 5 4.5 9.3A4.5 4.5 0 0 1 12 17a4.5 4.5 0 0 1-4.5-4.7c0-1.8.9-3 2-4 .2 1.3.9 2 1.7 2.2C11 8.5 11.2 5.8 12 3Zm0 14v3.5M9.5 20.5h5" />);
export const IconD20 = make('D20', <><path d="M12 2.5 20 7v10l-8 4.5L4 17V7l8-4.5Z" /><path d="M12 2.5 4 17h16L12 2.5ZM4 7l8 4 8-4M12 11v10.5" /></>);
export const IconCompass = make('Compass', <><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" /><path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21" /></>);
export const IconKey = make('Key', <><circle cx="8" cy="12" r="3.5" /><path d="M11.5 12H21M17.5 12v3M20.5 12v2" /></>);
export const IconSeal = make('Seal', <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="5.5" /><path d="M9.5 14.5c.8-3.3 1.2-4.5 2.5-5.5 1.3 1 1.7 2.2 2.5 5.5" /></>);

/** Reloj de tensión segmentado (peligro / progreso). */
export function IconClock({ segments = 6, filled = 0, size = 24, ...rest }: IconProps & { segments?: number; filled?: number }) {
  const r = 9;
  const paths = Array.from({ length: segments }, (_, i) => {
    const a0 = (i / segments) * Math.PI * 2 - Math.PI / 2 + 0.05;
    const a1 = ((i + 1) / segments) * Math.PI * 2 - Math.PI / 2 - 0.05;
    const p = (a: number) => `${(12 + Math.cos(a) * r).toFixed(2)} ${(12 + Math.sin(a) * r).toFixed(2)}`;
    return <path key={i} d={`M12 12 L${p(a0)} A${r} ${r} 0 0 1 ${p(a1)} Z`} fill={i < filled ? 'currentColor' : 'none'} fillOpacity={0.5} />;
  });
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.2} strokeLinejoin="round" aria-hidden="true" {...rest}>
      {paths}
    </svg>
  );
}

/** Separador ornamental fino entre escenas. */
export function Divider({ className = '' }: { className?: string }) {
  return (
    <svg className={`mx-auto block text-mute ${className}`} width="180" height="14" viewBox="0 0 180 14" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" aria-hidden="true">
      <path d="M2 7h66M112 7h66" opacity="0.5" />
      <path d="M90 1.5 95 7l-5 5.5L85 7l5-5.5Z" />
      <circle cx="76" cy="7" r="1.4" />
      <circle cx="104" cy="7" r="1.4" />
    </svg>
  );
}

// --- Interfaz ---
export const IconMenu = make('Menu', <path d="M4 7h16M4 12h16M4 17h16" />);
export const IconBack = make('Back', <path d="M19 12H5m6-6-6 6 6 6" />);
export const IconArrow = make('Arrow', <path d="M5 12h14m-6-6 6 6-6 6" />);
export const IconPlus = make('Plus', <path d="M12 5v14M5 12h14" />);
export const IconClose = make('Close', <path d="M6 6l12 12M18 6 6 18" />);
export const IconCheck = make('Check', <path d="m5 12.5 4.5 4.5L19 7.5" />);
export const IconMic = make('Mic', <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></>);
export const IconStop = make('Stop', <rect x="6.5" y="6.5" width="11" height="11" rx="2" />);
export const IconSend = make('Send', <path d="M4 12 20 4l-4.5 16-3.5-6.5L4 12Zm8 1.5L20 4" />);
export const IconGear = make('Gear', <><circle cx="12" cy="12" r="3" /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" /></>);
export const IconPlay = make('Play', <path d="M8 5.5v13l10-6.5-10-6.5Z" />);
export const IconPause = make('Pause', <path d="M8.5 5.5v13M15.5 5.5v13" />);
export const IconPrev = make('Prev', <path d="M18 6v12l-8-6 8-6ZM6 6v12" />);
export const IconNext = make('Next', <path d="M6 6v12l8-6-8-6ZM18 6v12" />);
export const IconBook = make('Book', <><path d="M5 4.5h10a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3v-12Z" /><path d="M5 16.5a3 3 0 0 1 3-3h10" /></>);
export const IconScroll = make('Scroll', <><path d="M8 4h10v13a3 3 0 0 1-3 3H6a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3h2Z" /><path d="M12 9h3.5M12 12.5h3.5" /></>);
export const IconUsers = make('Users', <><circle cx="9" cy="9" r="3" /><path d="M3.5 19c.5-3 2.7-4.5 5.5-4.5s5 1.5 5.5 4.5" /><circle cx="17" cy="9.5" r="2.3" /><path d="M16.5 14.6c2.3.2 3.7 1.5 4 3.9" /></>);
export const IconMap = make('Map', <path d="M3.5 6.5 9 4.5l6 2 5.5-2v13l-5.5 2-6-2-5.5 2v-13ZM9 4.5v13M15 6.5v13" />);
export const IconCandle = make('Candle', <><rect x="9" y="11" width="6" height="9.5" rx="1" /><path d="M12 3c1.5 2 2.2 3 0 5-2.2-2-1.5-3 0-5Z" /></>);
export const IconShare = make('Share', <><circle cx="6" cy="12" r="2.2" /><circle cx="17.5" cy="6" r="2.2" /><circle cx="17.5" cy="18" r="2.2" /><path d="m8 11 7.5-4M8 13l7.5 4" /></>);
export const IconInfo = make('Info', <><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5M12 7.7v.1" /></>);
export const IconBug = make('Bug', <><rect x="8" y="7.5" width="8" height="11" rx="4" /><path d="M9.5 7.5a2.5 2.5 0 0 1 5 0M4 12h4M16 12h4M5 18l3-2M19 18l-3-2M5 6l3 2M19 6l-3 2" /></>);
export const IconLock = make('Lock', <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>);
export const IconTrash = make('Trash', <path d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7M10.5 11v5M13.5 11v5" />);
export const IconUp = make('Up', <path d="m6 14 6-6 6 6" />);
export const IconDown = make('Down', <path d="m6 10 6 6 6-6" />);
export const IconImage = make('Image', <><rect x="3.5" y="5" width="17" height="14" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="m4 17 5-4.5 3.5 3 3-2.5 4.5 4" /></>);
export const IconSpeaker = make('Speaker', <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4ZM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />);
export const IconBookmark = make('Bookmark', <path d="M7 4h10v16l-5-3.5L7 20V4Z" />);
export const IconSheet = make('Sheet', <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.6-4 3.3-6 7-6s6.4 2 7 6" /></>);
export const IconWhisper = make('Whisper', <path d="M4 5.5h16v10H12l-4.5 3.5v-3.5H4v-10ZM8 9.5h8M8 12h5" />);
export const IconPalette = make('Palette', <><path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.5 0 2-1 1.4-2.1-.6-1.2.1-2.4 1.5-2.4H17a3.5 3.5 0 0 0 3.5-3.5A8.5 8.5 0 0 0 12 3.5Z" /><path d="M8 11h.1M11 8h.1M15 8.5h.1" /></>);
export const IconBell = make('Bell', <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15L6 16.5ZM10 20.5h4" />);
export const IconTimer = make('Timer', <><circle cx="12" cy="13.5" r="7" /><path d="M12 13.5V9.5M9.5 3.5h5" /></>);
export const IconRefresh = make('Refresh', <path d="M19.5 8A8 8 0 0 0 5 9.5M4.5 4.5v5h5M4.5 16A8 8 0 0 0 19 14.5M19.5 19.5v-5h-5" />);
export const IconEye = make('Eye', <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="2.7" /></>);
export const IconPower = make('Power', <path d="M12 3.5v8M7 6.5a7.5 7.5 0 1 0 10 0" />);
export const IconEdit = make('Edit', <path d="M5 19.5 6 15l9.5-9.5a2 2 0 0 1 2.8 2.8L8.8 17.8 5 19.5ZM14 7l3 3" />);
export const IconArchive = make('Archive', <><rect x="3.5" y="4.5" width="17" height="4" rx="1" /><path d="M5 8.5v10h14v-10M10 12.5h4" /></>);
export const IconSparkle = make('Sparkle', <path d="M12 3.5c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7Z" />);
export const IconCards = make('Cards', <><rect x="4" y="4.5" width="16" height="6.5" rx="2" /><rect x="4" y="13" width="16" height="6.5" rx="2" /></>);
