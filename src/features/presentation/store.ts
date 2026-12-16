import { create } from 'zustand';
import type { DecisionMode } from '@/core/presentation';

/** Vive fuera de las pantallas: la proyección sobrevive al cambio de partida local a sala online. */
export const usePresentation = create<{ open: boolean; mode: DecisionMode }>(() => ({ open: false, mode: 'conjunta' }));
export const openProjection = (): void => usePresentation.setState({ open: true });
export const closeProjection = (): void => usePresentation.setState({ open: false });
