import { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { createBackStack } from '@/core/backStack';
import { log } from '@/core/logger';

export const backStack = createBackStack();

/** Mientras `active`, Atrás (y Escape si `escape`) ejecuta `run`. */
export function useBack(run: () => void, active = true, escape = true): void {
  const latest = useRef(run);
  latest.current = run;
  useEffect(() => {
    if (!active) return;
    return backStack.push({ run: () => latest.current(), escape });
  }, [active, escape]);
}

/** Conecta Escape y el botón Atrás de Android. Sin nada que cerrar, Atrás saca la app a segundo plano. */
export function initBackNavigation(): void {
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !e.defaultPrevented && backStack.back('escape')) e.preventDefault();
  });
  if (!Capacitor.isNativePlatform()) return;
  void import('@capacitor/app')
    .then(({ App }) => App.addListener('backButton', () => void (backStack.back('button') || App.minimizeApp())))
    .catch((e: Error) => log.warn('back', e.message));
}
