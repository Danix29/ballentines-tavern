/** Viñeta de pifia, aro y brasas del crítico (en 2D, CSS puro) y etiqueta editorial. El crítico 3D dibuja su aro en WebGL. */
export function FxOverlay({ kind, label, quick }: { kind: 'crit' | 'fumble' | null; label: string; quick: boolean }) {
  if (!kind) return null;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden={!label}>
      {kind === 'fumble' && <div className="fx-vignette-fumble absolute inset-0" />}
      {kind === 'crit' && quick && (
        <>
          <div className="fx-crit-ring absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full" />
          {Array.from({ length: 14 }, (_, i) => <span key={i} className="fx-crit-ember" style={{ left: `${10 + ((i * 37) % 80)}%`, animationDelay: `${(i % 5) * 0.12}s` }} />)}
        </>
      )}
      {label && <p className={`display absolute inset-x-0 top-6 text-center text-4xl ${kind === 'crit' ? 'text-world' : 'text-danger'} ${kind === 'fumble' ? 'shake' : 'pop'}`}>{label}</p>}
    </div>
  );
}
