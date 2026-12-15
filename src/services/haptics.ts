import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { useSettings } from '@/store/settings';

export type HapticKind = 'bounce' | 'crit' | 'fumble' | 'tap';

/** Vibración sincronizada: rebote ligero, crítico (éxito) y pifia (error). Silenciosa si está desactivada. */
export async function haptic(kind: HapticKind): Promise<void> {
  if (!useSettings.getState().haptics) return;
  try {
    if (kind === 'bounce') await Haptics.impact({ style: ImpactStyle.Light });
    else if (kind === 'tap') await Haptics.impact({ style: ImpactStyle.Medium });
    else await Haptics.notification({ type: kind === 'crit' ? NotificationType.Success : NotificationType.Error });
  } catch {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(kind === 'bounce' ? 8 : kind === 'crit' ? [30, 40, 60] : [120, 60, 120]);
  }
}
