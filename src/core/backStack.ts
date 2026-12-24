/** Pila de "volver": el último que se abrió es el primero que se cierra (botón Atrás de Android y tecla Escape). */
export interface BackEntry {
  run: () => void;
  /** También responde a Escape (diálogos y paneles); las pantallas solo al botón Atrás. */
  escape: boolean;
}

export function createBackStack() {
  const entries: BackEntry[] = [];
  return {
    push(entry: BackEntry): () => void {
      entries.push(entry);
      return () => {
        const i = entries.indexOf(entry);
        if (i >= 0) entries.splice(i, 1);
      };
    },
    /** Devuelve false si no había nada que cerrar. */
    back(source: 'button' | 'escape'): boolean {
      const top = entries[entries.length - 1];
      if (!top || (source === 'escape' && !top.escape)) return false;
      top.run();
      return true;
    },
    size: () => entries.length,
  };
}
