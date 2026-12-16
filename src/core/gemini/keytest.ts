import { classifyError, type Generate } from './client';
import type { KeyRing } from './keys';

export type KeyTestResult = { ok: true; message: string } | { ok: false; kind: 'quota' | 'auth' | 'notfound' | 'network' | 'other'; message: string };

/** Petición mínima para confirmar que una clave funciona antes de jugar. Actualiza el estado de la clave. */
export async function testKey(ring: KeyRing, id: string, generate: Generate, model: string): Promise<KeyTestResult> {
  const key = ring.list().find((k) => k.id === id);
  if (!key) return { ok: false, kind: 'other', message: 'La clave ya no existe.' };
  try {
    await generate(key.key, { model, prompt: 'Responde solo con la palabra OK.', maxOutputTokens: 16, temperature: 0 });
    ring.clearInvalid(id);
    ring.clearCooldown(id);
    return { ok: true, message: 'La clave funciona.' };
  } catch (e) {
    const kind = classifyError(e);
    if (kind === 'quota') {
      ring.markExhausted(id);
      return { ok: false, kind, message: 'La clave es válida, pero ha alcanzado su límite. Queda en pausa un minuto.' };
    }
    if (kind === 'auth') {
      ring.markInvalid(id);
      return { ok: false, kind, message: 'Gemini ha rechazado la clave. Revisa que esté bien copiada.' };
    }
    if (kind === 'notfound') return { ok: false, kind, message: `La clave parece válida, pero el modelo «${model}» no está disponible. Cámbialo en Ajustes.` };
    if (kind === 'network') return { ok: false, kind, message: 'No se pudo conectar. Comprueba tu red e inténtalo de nuevo.' };
    return { ok: false, kind: 'other', message: 'No se pudo comprobar la clave.' };
  }
}
