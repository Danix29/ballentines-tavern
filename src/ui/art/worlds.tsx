import { useEffect, useState } from 'react';
import { cachedImage } from '@/features/media/portrait';

export const WORLD_ART_IDS = ['fantasia-oscura', 'taberna-medieval', 'cyberpunk', 'misterio-victoriano', 'sci-fi', 'apocaliptico', 'archipielago-bruma', 'imperio-ceniza', 'dunas-obsidiana', 'feria-espejos', 'frontera-hierro', 'abismo-abisal'] as const;
/** Rutas relativas: `vite.config.ts` usa base './' (WebView de Capacitor y bundles OTA). */
export const worldArtUrl = (settingId?: string): string => `./art/worlds/${WORLD_ART_IDS.includes(settingId as never) ? settingId : 'default'}.webp`;

/** Portada de un mundo: la generada (si existe en caché) o la ilustración local de la ambientación. */
export function WorldArt({ settingId, coverKey, className = '' }: { settingId: string; coverKey?: string; className?: string }) {
  const [custom, setCustom] = useState<string>();
  useEffect(() => {
    let alive = true;
    setCustom(undefined);
    if (coverKey) void cachedImage(coverKey).then((v) => alive && setCustom(v));
    return () => {
      alive = false;
    };
  }, [coverKey]);
  return (
    <div className={`overflow-hidden bg-black ${className}`}>
      <img src={custom ?? worldArtUrl(settingId)} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover object-top" onError={(e) => { if (!e.currentTarget.src.endsWith('/default.webp')) e.currentTarget.src = './art/worlds/default.webp'; }} />
    </div>
  );
}
