# Arquitectura — Ballentine's Tavern

App Android (Capacitor) con UI React/TypeScript. Todo en castellano. Backend multijugador en Supabase; la IA (Gemini) se ejecuta **en el móvil de un jugador con su propia API Key** (BYOK).

## Capas

```
src/core/       lógica pura y testeable (sin React)
  rules/        d20 ligero, RulesEngine extensible, parser de fórmulas
  schemas/      Zod: estado de juego y contrato JSON de Gemini
  gemini/       cliente, anillo de claves, director (rotación 429 + reparación JSON), prompts
  memory/       memoria jerárquica (recientes + resúmenes + Lorebook)
  applyTurn.ts  aplica mutaciones de estado de un turno (pura)
  turnLock.ts   runWithTurnLock + rotación justa
src/services/   I/O: supabase (auth/cliente), storage (Dexie, prefs, backup, archivos), haptics, audio
src/features/   creator · session · dice3d · multiplayer · themes · ota · media · diagnostics · settings
src/store/      Zustand: settings, session (snapshot), runtime (métricas)
supabase/       schema.sql (tablas, RLS, RPC, Realtime)
```

## Backend abstracto

La UI no sabe si la partida es local o remota: `SessionBackend` (`features/session/backend.ts`) tiene dos implementaciones.
`LocalBackend` (Dexie/IndexedDB, solitario y Pass & Play) y `RemoteBackend` (Supabase + Realtime). Los cambios llegan como `ChangeEvent` al store de sesión.

## Flujo de un turno de Gemini

```mermaid
sequenceDiagram
  participant J as Jugador
  participant DB as Supabase
  participant C as Cliente elegido (con API Key)
  participant G as Gemini
  J->>DB: INSERT mensaje IC + request_ai_turn()
  DB-->>C: Realtime: rooms.turn_state = awaiting_ai
  Note over C: espera claimDelayMs (rotación justa)
  C->>DB: claim_ai_turn(ttl 45s)
  alt lock concedido
    C->>G: prompt (3 capas de memoria + estado) → JSON
    G-->>C: respuesta (429 → rota a la clave secundaria)
    C->>C: Zod + reparación; applyTurn()
    C->>DB: INSERT narrador, UPSERT relojes/vínculos/lore
    C->>DB: release_ai_turn(success) → idle, seq+1
  else busy / no awaiting
    C-->>C: no hace nada (otro cliente ya lo hace)
  end
  DB-->>J: Realtime: nuevo mensaje del Director
```

**Memoria en 3 capas** (`core/memory`): últimos N mensajes (`recentTurns`) + resúmenes de capítulo (generados con el modelo rápido cuando hay ≥10 mensajes fuera de la ventana, o al cerrar capítulo) + Lorebook compacto (entidades activas priorizadas por mención, ≤1800 caracteres).

## BYOK y Turn Lock

- Las API Keys viven solo en `localStorage` del dispositivo (`bt.gemini.keys`). Nunca se envían a Supabase; el logger las redacta.
- `claim_ai_turn` (SQL, `SELECT … FOR UPDATE` sobre `rooms`) serializa reclamaciones: solo uno obtiene el lock (TTL 45 s, renovable por expiración).
- **Failover**: si el cliente falla (cuota 429 en todas sus claves, sin claves, red), llama `release_ai_turn(false)`: libera el lock, añade su id a `failed_players` y deja `awaiting_ai`. Los demás clientes con clave recalculan su retardo excluyendo a los fallidos y uno reclama el turno. Si fallan todos, la UI muestra "Reintentar" (`request_ai_turn` limpia los fallos).
- **Rotación justa**: `claimDelayMs(myIndex, jugadoresConClave, turn_seq, fallidos)` — el jugador `seq % n` intenta a 0 s, el siguiente a 2.5 s, etc.
- RLS: el narrador público solo puede insertarlo quien sostiene el lock vigente (`is_lock_holder`).

### Modo En Directo
Cada acción IC dispara `request_ai_turn`. Presencia "escribiendo…" vía `room_players.typing_until`. Las tiradas se guardan en `dice_rolls` (Realtime) y como mensaje `roll` visible a toda la mesa.

### Modo Asíncrono
Cada jugador hace `upsert` en `round_actions` (`unique(room, ronda, usuario)`). `advance_async_round` comprueba que todos los jugadores activos han respondido (o el anfitrión fuerza) y pone `awaiting_ai`; al liberar con éxito `round_no` avanza. La barra de ronda muestra ✔/⏳ por jugador.

### Susurros privados
`campaign_messages.visibility='private'`: visibles solo para `author_id` o `recipient_id` (RLS). El susurro se resuelve **en el móvil del propio jugador** (sin lock, sin leer el susurro en otros clientes) y la respuesta privada del Director se inserta con `recipient_id = jugador`. Los susurros no mutan el estado compartido.

### Pass & Play
`LocalBackend` con varios personajes; pantalla de privacidad entre turnos; el Director responde cuando han actuado todos.

## Dados 3D (`features/dice3d`)
Three.js renderiza, `cannon-es` simula. `geometry.ts` construye cada dado (d4–d20; d10 como trapezoedro) agrupando triángulos coplanares en caras, asigna valores con caras opuestas sumando n+1 y lee la cara superior por orientación (d4: cara contra el suelo). `engine.ts` (`DiceBoard`) limita FPS (60/30), detecta reposo, dispara háptica y libera todo en `dispose()`. La física se valida en headless (`tests/physics.test.ts`). Three/cannon van en un chunk aparte (carga perezosa).

## Flujo OTA
```mermaid
flowchart LR
  T[tag ota-vX.Y.Z] --> W[ota-release.yml: typecheck+test+build]
  W --> Z[make-ota.mjs: dist.zip + version.json con SHA-256]
  Z --> R[(GitHub Release público)]
  A[App: checkForUpdate] -->|GET version.json| R
  A --> D[CapacitorUpdater.download + checksum]
  D --> S[set → recarga]
  S --> N{notifyAppReady en 10 s?}
  N -- sí --> OK[bundle confirmado]
  N -- no --> RB[rollback automático al bundle anterior]
```
Canales: `stable` = `releases/latest/download/version.json`; `beta` = release `ota-beta-latest` (versión con guion, p. ej. `0.2.0-beta.1`). La versión de `package.json` debe coincidir con el tag. El manifiesto solo admite URLs `https://github.com/<owner>/<repo>/releases/download/…`.
Los cambios **nativos** (plugins, permisos, `capacitor.config.ts`) exigen un APK nuevo; solo el bundle web va por OTA.
