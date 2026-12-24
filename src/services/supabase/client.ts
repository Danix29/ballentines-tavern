import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { supabaseAnonKey, supabaseConfigured, supabaseUrl } from './config';

export { supabaseConfigured };

let client: SupabaseClient | null = null;
/** Cliente perezoso: la app funciona en modo solitario sin Supabase configurado. */
export function getSupabase(): SupabaseClient {
  if (!supabaseConfigured) throw new Error('Supabase no está configurado (.env). Consulta docs/SUPABASE_SETUP.md');
  client ??= createClient(supabaseUrl as string, supabaseAnonKey as string, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'bt.auth' },
    realtime: { params: { eventsPerSecond: 10 } },
  });
  return client;
}
