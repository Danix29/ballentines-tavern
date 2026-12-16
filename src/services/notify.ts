import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { create } from 'zustand';
import { useSettings } from '@/store/settings';

export interface ToastAction { label: string; run: () => void }
interface ToastState { message: string | null; action: ToastAction | null; show: (m: string, action?: ToastAction) => void; clear: () => void }
/** Aviso dentro de la app (siempre disponible, sin permisos), con acción rápida opcional. */
export const useToast = create<ToastState>((set) => ({ message: null, action: null, show: (message, action) => set({ message, action: action ?? null }), clear: () => set({ message: null, action: null }) }));

/** Pide permiso de avisos locales (solo al activar el ajuste, nunca al arrancar). */
export async function enableNotifications(): Promise<boolean> {
  try {
    if (Capacitor.isNativePlatform()) {
      const r = await LocalNotifications.requestPermissions();
      return r.display === 'granted';
    }
    if ('Notification' in window) return (await Notification.requestPermission()) === 'granted';
  } catch {
    /* sin soporte */
  }
  return false;
}

let nid = 1;
/** Aviso de turno: notificación local si la app está en segundo plano; si no, aviso dentro de la app. */
export async function notifyTurn(title: string, body: string): Promise<void> {
  if (!useSettings.getState().notifications) return;
  const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
  if (!hidden) return useToast.getState().show(`${title}: ${body}`);
  try {
    if (Capacitor.isNativePlatform()) await LocalNotifications.schedule({ notifications: [{ id: nid++, title, body, schedule: { at: new Date(Date.now() + 400) } }] });
    else if ('Notification' in window && Notification.permission === 'granted') new Notification(title, { body });
  } catch {
    useToast.getState().show(`${title}: ${body}`);
  }
}
