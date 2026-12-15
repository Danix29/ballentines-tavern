# CLAUDE.md — Ballentine's Tavern

App Android (Capacitor + React/TS) de rol narrativo en **castellano**, Director IA con Gemini (BYOK), multijugador Supabase, OTA vía GitHub Releases públicas. Proyecto de uso privado entre amigos.

## Comandos
| Comando | Qué hace |
|---|---|
| `npm run dev` | Vite en navegador |
| `npm run typecheck` / `lint` / `test` | Verificaciones (Vitest en `tests/`) |
| `npm run build` | `tsc` + Vite → `dist/` |
| `npm run android:sync` | build + `cap sync android` |
| `npm run android:open` | abre Android Studio (necesita JDK 21; el JBR de Android Studio sirve) |
| `node scripts/make-ota.mjs --repo owner/repo` | genera `ota-out/dist.zip` + `version.json` |
| `node scripts/gen-roadmap.mjs` | regenera `docs/ROADMAP_100.md` (hay un test que exige 100 filas) |

## Mapa de archivos clave
- `src/core/schemas/state.ts` y `schemas/gemini.ts` — modelo de datos y contrato JSON (Zod).
- `src/core/rules/d20.ts` — grados de tirada; `rules/engine.ts` — `RulesEngine` extensible.
- `src/core/gemini/director.ts` — rotación de claves 429 + reparación JSON; `prompts.ts` — prompt del Director.
- `src/core/memory/memory.ts` — memoria 3 capas. `core/applyTurn.ts` — mutaciones de estado. `core/turnLock.ts` — lock + rotación justa.
- `src/features/session/` — `backend.ts` (interfaz), `localBackend.ts`, `remoteBackend.ts`, `director.ts` (turno completo), `turnService.ts` (lock), `SessionScreen.tsx`, `useAutoDirector.ts`.
- `src/features/dice3d/` — `geometry.ts` (dados), `engine.ts` (`DiceBoard`: Three+cannon), `RollOverlay.tsx`, `FreeRoller.tsx`.
- `src/features/ota/` — `version.ts` (puro), `updater.ts` (Capgo), `OtaPanel.tsx`.
- `supabase/schema.sql` — tablas, RLS, RPC (`claim_ai_turn`, `release_ai_turn`, `request_ai_turn`, `advance_async_round`, `create_room`, `join_room`).
- `docs/` — ARCHITECTURE, ANTIGRAVITY_AUDIT_GUIDE, STATE_CONTRACT, ROADMAP_100, SUPABASE_SETUP.

## Reglas del proyecto
- Interfaz, prompts y docs en castellano; código y comentarios técnicos breves. Archivos < 300 líneas.
- Las **API Keys de Gemini nunca** salen del dispositivo ni se registran (el logger las redacta). No añadir `.env` al repo.
- Lógica nueva en `core/` pura y con test; la UI solo orquesta. Gemini siempre vía `generateStructured` (Zod + reparación).
- Cambios en `schema.sql` deben ser idempotentes (`if not exists`, `create or replace`, políticas se recrean).
- Cambios nativos (plugins/permisos/capacitor.config) requieren APK nuevo; el resto va por OTA. La versión de `package.json` debe coincidir con el tag `ota-v<versión>`.
- Three.js: todo recurso nuevo debe liberarse en `DiceBoard.dispose()`.
- Commits: Conventional Commits en español.

## Estado
Fase 1 completa (ver `docs/ROADMAP_100.md`). Pendiente de verificar en dispositivo real: agitado por acelerómetro, instalación OTA y rollback, compilación APK local (requiere JDK 21).
