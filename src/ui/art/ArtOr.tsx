import { useState, type ReactNode } from 'react';

/** Ilustración WebP fundida sobre negro; sin ella (o si falla) se muestra el renderizado de respaldo. */
export function ArtOr({ src, className = '', children }: { src?: string; className?: string; children: ReactNode }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <>{children}</>;
  return <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} className={`object-cover [mask-image:radial-gradient(closest-side,#000_70%,transparent)] ${className}`} />;
}
