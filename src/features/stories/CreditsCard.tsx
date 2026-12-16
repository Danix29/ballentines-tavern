import type { StoryCredits } from '@/core/schemas/story';

const Link = ({ href, children }: { href?: string; children: string }) =>
  href?.startsWith('https://') ? <a className="chip" href={href} target="_blank" rel="noopener noreferrer">{children}</a> : null;

export function CreditsCard({ credits }: { credits: StoryCredits }) {
  return (
    <div className="card !border-world/50">
      <p className="label">Créditos de la historia</p>
      <p className="display text-2xl leading-tight">{credits.author}</p>
      <p className="mt-1 text-sm">Licencia: {credits.license}</p>
      <p className="text-sm text-mute">Fuente: {credits.sourceName}</p>
      {credits.attributionNote && <p className="narr mt-2 !text-sm">{credits.attributionNote}</p>}
      {credits.thanks && <p className="narr narr-i mt-1 !text-sm text-mute">{credits.thanks}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href={credits.sourceUrl}>Ver fuente</Link>
        <Link href={credits.downloadUrl}>Descarga original</Link>
      </div>
    </div>
  );
}
