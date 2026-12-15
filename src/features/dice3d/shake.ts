import { Motion } from '@capacitor/motion';

/** Detecta "agitar el móvil" con el acelerómetro. Devuelve función de limpieza. */
export async function onShake(cb: (intensity: number) => void, threshold = 20): Promise<() => void> {
  let last = 0;
  try {
    const handle = await Motion.addListener('accel', (e) => {
      const a = e.acceleration;
      const mag = Math.sqrt((a.x ?? 0) ** 2 + (a.y ?? 0) ** 2 + (a.z ?? 0) ** 2);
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
