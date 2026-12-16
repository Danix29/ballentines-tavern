import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { useSettings } from '@/store/settings';

export type HapticKind = 'bounce' | 'crit' | 'fumble' | 'tap';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Patrones: rebote ligero; crítico triunfal (éxito + tres golpes crecientes); pifia grave y doble. Silencioso si está desactivado. */
export async function haptic(kind: HapticKind): Promise<void> {
  if (!useSettings.getState().haptics) return;
  try {
    if (kind === 'bounce') await Haptics.impact({ style: ImpactStyle.Light });
    else if (kind === 'tap') await Haptics.impact({ style: ImpactStyle.Medium });
    else if (kind === 'crit') {
      await Haptics.notification({ type: NotificationType.Success });
      for (const s of [ImpactStyle.Light, ImpactStyle.Medium, ImpactStyle.Heavy]) {
        await wait(90);
        await Haptics.impact({ style: s });
      }
    } else {
      await Haptics.impact({ style: ImpactStyle.Heavy });
      await wait(140);
      await Haptics.impact({ style: ImpactStyle.Heavy });
    }
  } catch {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(kind === 'bounce' ? 8 : kind === 'crit' ? [30, 50, 60, 50, 120] : [160, 90, 160]);
  }
}
