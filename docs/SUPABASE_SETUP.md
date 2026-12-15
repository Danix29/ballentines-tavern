# Configuración de Supabase (paso a paso)

1. Crea un proyecto gratuito en <https://supabase.com> (región UE si juegas desde España).
2. **SQL**: *SQL Editor → New query*, pega **todo** `supabase/schema.sql` y pulsa **Run**. Es idempotente: puedes volver a ejecutarlo tras una actualización.
3. **Auth** (*Authentication → Providers*):
   - Activa **Anonymous sign-ins** (en *Authentication → Sign In / Providers*, sección "Anonymous").
   - Activa **Email** (si no quieres confirmar correo en pruebas, desactiva "Confirm email").
4. **Realtime**: el script ya añade las tablas a la publicación `supabase_realtime`. Compruébalo en *Database → Replication* (deben aparecer `rooms`, `room_players`, `campaign_messages`, `round_actions`, `characters`, `world_entities`, `story_clocks`, `dice_rolls`, `scene_assets`).
5. **Claves**: *Project Settings → API*: copia **Project URL** y la clave **anon public**.
6. Crea `.env` (copia de `.env.example`):
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   VITE_OTA_REPO=tu_usuario/ballentines-tavern
   ```
   La *anon key* es pública por diseño (la protege RLS). **Nunca** pongas la `service_role` ni una API Key de Gemini.
7. Para builds en GitHub Actions: *Repo → Settings → Secrets and variables → Actions → Variables*: crea `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
8. Reconstruye: `npm run android:sync` (o espera al siguiente OTA).

## Comprobaciones rápidas
- App → Ajustes → *Cuenta*: "Vincular cuenta" convierte la sesión anónima en cuenta conservando el `user id`.
- Crea una sala online y únete desde otro móvil con el código de 5 letras.
- Un susurro privado **no** debe verse desde otro jugador (RLS `msgs_sel`).

## Notas de seguridad
- RLS activado en todas las tablas; los secretos de personaje están en `character_secrets` (solo su dueño).
- Las RPC son `SECURITY DEFINER` con `search_path` fijo y comprueban pertenencia a la sala.
- Los usuarios anónimos se limpian solos si los purgas desde *Authentication → Users* (los datos en cascada se borran).
- Los retratos compartidos (`scene_assets.data_url`) se limitan a ~400 KB por fila.
