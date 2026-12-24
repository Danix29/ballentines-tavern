import { createElement, lazy, useState, type ComponentType } from 'react';

export type LoadedScreen<P> = ComponentType<P> & { preload: () => Promise<void> };

/**
 * Pantalla en su propio fichero. Si ya está descargada se pinta a la primera: `lazy` siempre pasa antes por
 * «Cargando…», y React mantiene ese aviso 300 ms como mínimo una vez que se ve.
 */
export function screen<P extends object>(load: () => Promise<ComponentType<P>>): LoadedScreen<P> {
  let ready: ComponentType<P> | null = null;
  let pending: Promise<ComponentType<P>> | null = null;
  const fetchOnce = () =>
    (pending ??= load().then((c) => (ready = c)).catch((e: unknown) => {
      pending = null; // sin red: el próximo intento vuelve a descargar
      throw e;
    }));
  const Waiting = lazy(() => fetchOnce().then((c) => ({ default: c }))) as unknown as ComponentType<P>;
  // Se decide al montar: cambiar después de componente perdería el estado de la pantalla.
  const Screen = (props: P) => {
    const [C] = useState<ComponentType<P>>(() => ready ?? Waiting);
    return createElement(C, props);
  };
  return Object.assign(Screen, { preload: () => fetchOnce().then(() => undefined) });
}
