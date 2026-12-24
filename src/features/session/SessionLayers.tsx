import { Suspense, lazy } from 'react';
import type { RollOutcome } from '@/core/rules/d20';
import type { RollPlan } from '@/features/dice3d/RollOverlay';
import type { SessionProjectionProps } from '@/features/presentation/SessionProjection';
import { ErrorBoundary } from '@/ui/ErrorBoundary';

const RollOverlay = lazy(() => import('@/features/dice3d/RollOverlay').then((m) => ({ default: m.RollOverlay })));
const SessionProjection = lazy(() => import('@/features/presentation/SessionProjection'));

export const ProjectionLayer = (props: SessionProjectionProps) => (
  <Suspense fallback={null}><ErrorBoundary label="proyección" compact><SessionProjection {...props} /></ErrorBoundary></Suspense>
);
export const RollLayer = ({ plan, onClose }: { plan: RollPlan; onClose: (o: RollOutcome | null) => void }) => (
  <Suspense fallback={null}><ErrorBoundary compact label="tirada"><RollOverlay plan={plan} onClose={onClose} /></ErrorBoundary></Suspense>
);
