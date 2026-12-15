import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(url && anon && !url.includes('TU-PROYECTO'));

let client: SupabaseClient | null = null;
/** Cliente perezoso: la app funciona en modo solitario sin Supabase configurado. */
export function getSupabase(): SupabaseClient {
  if (!supabaseConfigured) throw new Error('Supabase no está configurado (.env). Consulta docs/SUPABASE_SETUP.md');
  client ??= createClient(url as string, anon as string, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'bt.auth' },
    realtime: { params: { eventsPerSecond: 10 } },
  });
  return client;
}
