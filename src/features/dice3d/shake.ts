import { Motion } from '@capacitor/motion';

/** Detecta "agitar el móvil" con el acelerómetro. Devuelve función de limpieza. */
export async function onShake(cb: (intensity: number) => void, threshold = 15): Promise<() => void> {
  let last = 0;
  try {
    const handle = await Motion.addListener('accel', (e) => {
      const lin = e.acceleration;
      const linMag = lin ? Math.sqrt((lin.x ?? 0) ** 2 + (lin.y ?? 0) ** 2 + (lin.z ?? 0) ** 2) : 0;
      let mag = linMag;
      if (linMag === 0 && e.accelerationIncludingGravity) {
        // Sin acelerómetro lineal: filtro paso-alto quitando la gravedad (9.81 m/s²).
        const g = e.accelerationIncludingGravity;
        mag = Math.abs(Math.sqrt((g.x ?? 0) ** 2 + (g.y ?? 0) ** 2 + (g.z ?? 0) ** 2) - 9.81);
      }
      const now = Date.now();
      if (mag > threshold && now - last > 1200) {
        last = now;
        cb(Math.min(1, (mag - threshold) / 25 + 0.4));
      }
    });
    return () => void handle.remove();
  } catch {
    return () => {};
  }
}
