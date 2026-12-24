import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { sameItems } from '@/core/perf';

/** Función con identidad fija que siempre ejecuta la última versión: permite memorizar a los hijos. */
export function useStable<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const ref = useRef(fn);
  useLayoutEffect(() => {
    ref.current = fn;
  });
  return useCallback((...args: A) => ref.current(...args), []);
}

/** Conserva la referencia anterior de una lista si su contenido no ha cambiado. */
export function useSameList<T>(list: readonly T[]): readonly T[] {
  const [kept, setKept] = useState(list);
  if (kept !== list && !sameItems(kept, list)) {
    setKept(list);
    return list;
  }
  return kept;
}
