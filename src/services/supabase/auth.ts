import { getSupabase } from './client';
import { log } from '@/core/logger';

export interface Me {
  id: string;
  nickname: string;
  isAnonymous: boolean;
  email?: string;
}

/** Entrada sin fricción: sesión anónima + apodo. Reutiliza la sesión si ya existe. */
export async function ensureSession(nickname: string): Promise<Me> {
  const sb = getSupabase();
  let { data: { session } } = await sb.auth.getSession();
  if (!session) {
    const { data, error } = await sb.auth.signInAnonymously();
    if (error) throw new Error(`No se pudo entrar: ${error.message}. ¿Activaste Anonymous Auth?`);
    session = data.session;
  }
  const user = session?.user;
  if (!user) throw new Error('Sesión no disponible');
  const nick = nickname.trim() || 'Viajero';
  const { error } = await sb.from('profiles').upsert({ id: user.id, nickname: nick });
  if (error) log.warn('auth', 'No se pudo guardar el perfil', error.message);
  return { id: user.id, nickname: nick, isAnonymous: user.is_anonymous ?? false, email: user.email ?? undefined };
}

/** Estado de la sesión actual sin crearla (null si no hay). */
export async function currentMe(nickname: string): Promise<Me | null> {
  const { data: { session } } = await getSupabase().auth.getSession();
  const user = session?.user;
  return user ? { id: user.id, nickname, isAnonymous: user.is_anonymous ?? false, email: user.email ?? undefined } : null;
}

/** Vincula correo+contraseña a la cuenta anónima conservando el mismo user id. */
export async function linkAccount(email: string, password: string): Promise<void> {
  const sb = getSupabase();
  const { data: { session } } = await sb.auth.getSession();
  if (!session) {
    const { error: anonError } = await sb.auth.signInAnonymously();
    if (anonError) throw new Error(anonError.message);
  }
  const { error } = await getSupabase().auth.updateUser({ email, password });
  if (error) throw new Error(error.message);
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  const { error } = await getSupabase().auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
}

export async function signOut(): Promise<void> {
  await getSupabase().auth.signOut();
}
