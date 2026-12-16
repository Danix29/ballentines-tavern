# Guía de auditoría para Antigravity Neon

Puntos críticos priorizados (P0 = más probable de causar fallos reales). Cada punto indica **dónde mirar** y **qué sospecho**. Pega el *Reporte Técnico* de la app (Ajustes → 5 toques en la versión → Diagnóstico) junto con tus hallazgos.

## P0 — Concurrencia y consistencia del turno
1. **Expiración del lock vs. duración real del turno** — `supabase/schema.sql` (`claim_ai_turn`, TTL 45 s) y `core/turnLock.ts`. El timeout de Gemini es 40 s y después se persisten narración, resúmenes y estado (puede superar 45 s con resumen). No hay *heartbeat*/renovación: si el lock expira a mitad, otro cliente puede reclamar y duplicar la narración (el RLS `msgs_ins` exige `is_lock_holder`, lo que mitiga pero hace fallar el insert del original). Propón renovación periódica (`renew_ai_turn`) o TTL dinámico.
2. **Reconexión de Realtime sin resincronización** — `features/session/remoteBackend.ts` (`subscribe`). Si el canal se cae, los eventos perdidos no se recuperan hasta reabrir la sala. Propón `refetch` al volver a `SUBSCRIBED`.
3. **Carrera `request_ai_turn` / auto-director** — `features/session/useAutoDirector.ts`. Varias acciones seguidas en directo pueden generar turnos consecutivos; no hay *debounce* ni cola. Valorar agrupar acciones (ventana de ~2 s).
4. **Modo asíncrono**: `release_ai_turn(success)` incrementa `round_no`; las acciones de la ronda se leen del snapshot local del cliente que dirige (puede estar desfasado respecto a Postgres). Idealmente leer `round_actions` en el servidor dentro del turno.

## P0 — Rendimiento WebGL/Three.js en WebView Android
- `features/dice3d/engine.ts`: `createDieShape` + materiales se reconstruyen en **cada tirada** (`clearDice` + `spawn`). Medir GC y tiempo de arranque de tirada en gama baja; proponer pool/reutilización de geometrías.
- Texturas de números: caché global `textureCache` (nunca se libera; pocas decenas de 128×128). Revisar si crece con varios sets de color.
- `setPixelRatio(min(dpr, 2))` y `powerPreference: 'low-power'`; el limitador de FPS (60/30) usa `requestAnimationFrame` con salto de frames: comprobar jank con `setFpsCap(30)`.
- El paso de física usa `world.step(1/60, dt, 3)`: con FPS bajo hay *sub-stepping* limitado; verificar tunneling en d4/d20 a 30 FPS.

## P0 — Ciclo de vida del canvas 3D y fugas
- `DiceStage.tsx`: `useEffect` crea `DiceBoard` y en el cleanup llama `board.dispose()` (cancela rAF, `ResizeObserver.disconnect`, libera geometrías/materiales, `renderer.dispose()` + `forceContextLoss()`). Verificar con Chrome DevTools (*Memory → Detached*, `renderer.info.memory`) abriendo/cerrando `RollOverlay` 50 veces.
- `webglcontextlost` solo hace `preventDefault`; **no hay restauración** del contexto. Probar background/foreground en Android y proponer re-creación del tablero.
- Listener de acelerómetro (`shake.ts`): se retira en el cleanup; comprobar que no queda un `Motion.addListener` huérfano si el efecto se re-ejecuta antes de resolver la promesa (hay bandera `alive`).

## P1 — Seguridad (RLS y claves locales)
- **RLS de susurros**: política `msgs_sel` (`visibility='public' OR author_id=auth.uid() OR recipient_id=auth.uid()`). Probar con dos usuarios que un tercero no recibe el susurro ni por Realtime ni por `select`.
- `msgs_ins` permite `role='narrator'` privado si `recipient_id = auth.uid()` — un jugador podría falsificar "Director" en un mensaje **solo visible para sí mismo** (inocuo) pero revisar que no se pueda `recipient_id` ajeno.
- `round_actions` es legible por toda la sala (las acciones de la ronda no son secretas hasta resolver). Decidir si debe ocultarse.
- `character_secrets`: solo dueño. Confirmar que ningún cliente ajeno puede inferirlos (el Director no los usa todavía).
- `players_upd`: el `WITH CHECK` impide cambiar `role`; revisar que no haya recursión de políticas.
- **API Keys de Gemini** en `localStorage` en claro (WebView). Riesgo: dispositivos con root/backup ADB. Propón Android Keystore (plugin secure-storage) y `allowBackup=false`.
- `redact()` del logger oculta `AIza…` y JWT; comprobar que ningún `log.*` pase objetos con claves (el Reporte Técnico no incluye valores).

## P1 — Tamaño y seguridad del bundle OTA
- Build actual: chunk principal ≈ 560 kB, `DiceStage` (Three+cannon) ≈ 630 kB cargado bajo demanda, SDK de Gemini perezoso. Revisar `npm run build` y proponer `manualChunks`/`codeSplitting` (Vite 8/Rolldown).
- **Integridad, no autenticidad**: `version.json` y `dist.zip` salen del mismo repo; el SHA-256 protege contra corrupción, no contra un repositorio comprometido. Propón firma del bundle (Capgo soporta cifrado/firma) o fijar la clave del *release signer*.
- El manifiesto solo admite URLs `github.com/<owner>/<repo>/releases/download/` (`ota/version.ts`); revisar que el `repo` no sea manipulable desde `.env`.
- Rollback: depende de `appReadyTimeout` (10 s) del plugin y de `confirmBoot()` tras montar `App`. Probar un bundle que lance excepción antes del primer render.

## P1 — Cuotas 429 y modo asíncrono
- `core/gemini/director.ts`: enfriamiento fijo de 60 s por clave; no se lee `Retry-After`. En cuotas diarias agotadas la clave reintenta cada minuto inútilmente.
- Si todos fallan, la sala queda `awaiting_ai` y depende de "Reintentar" manual. Valorar *backoff* exponencial y aviso a la mesa.
- Modelos por defecto (`gemini-2.5-flash`, `…-flash-lite`, `…-flash-image`) editables en Ajustes porque los nombres cambian.

## P2 — Otros
- `features/session/SessionScreen.tsx` concentra mucha orquestación (≈250 líneas): candidata a extraerse en hooks (`useRollFlow`, `usePassPlay`).
- Dictado por voz usa `SpeechRecognition` del WebView (no disponible en muchos Android): plugin nativo pendiente.
- Sin pruebas E2E ni tests de componentes React; la cobertura está en `core/` y geometría/física de dados.
- Funcionalidades marcadas `BASE_LISTA`/`PENDIENTE` en `ROADMAP_100.md`.

## Puntos críticos añadidos en 0.2.0
1. **OTA con `CapacitorHttp`** — `features/ota/manifest.ts`. En Android el WebView corre en `https://localhost`: `fetch` a GitHub Releases fallaba por CORS tras la redirección. Ahora `CapacitorHttp.get` (pila nativa) y, si falla, la API pública de GitHub (hash desde `digest` del asset). Revisar: (a) la política de redirecciones de `CapacitorHttp`; (b) que el hash de la API solo valide integridad, no autenticidad (mismo repo); (c) deduplicación (`inflight` + caché 20 s) bajo reanudaciones rápidas de la app.
2. **Cámara y animaciones 3D de los dados** — `dice3d/focus.ts` (puro, con tests), `effects.ts`, `engine.ts` (`focus()`/`playEffect()`). Revisar: coste por frame de `stepFocus` (recorre materiales con `traverse`), el pool de partículas (70 puntos, `AdditiveBlending`) y que `dispose()` cancele rAF, resuelva la promesa de foco pendiente y libere aro/partículas. Cuidado con 30 FPS y `camera.fov` restaurado en `ResultFx.stop()`.
3. **Consumo de memoria de las vistas nuevas** — tablero, mapa y minijuegos usan SVG/rAF propios; el panel carga `panels2` perezosamente. `react-dom/server` (tarjeta PNG) y Three.js van en chunks aparte. El chunk principal sigue en ~760 kB: candidato a dividir `@supabase/supabase-js`. Medir con `renderer.info.memory` y el perfil de heap al abrir/cerrar el panel 50 veces.
4. **Seguridad del cifrado de copias** — `services/storage/crypto.ts`: PBKDF2-SHA256 con 310 000 iteraciones + AES-GCM 256, sal e IV aleatorios por copia, autenticación del cifrado (la manipulación falla). Riesgos: contraseñas débiles (mínimo 6 caracteres), sin derivación Argon2, la contraseña vive en memoria del WebView mientras se escribe. Las claves de Gemini siguen en `localStorage` en claro y **no** entran en las copias.
5. **Concurrencia multijugador** — (a) el lock dura 90 s y el turno se limita a 80 s (`TURN_BUDGET_MS`) con cascada de modelos y 4 reintentos; no hay renovación del lock. (b) `release_ai_turn(p_end_chapter)` cierra capítulos de forma atómica. (c) La cola de mensajes sin red (`outbox`) reenvía con el mismo `id`: comprobar que un reintento tras un éxito silencioso no duplica (la PK lo impide). (d) Estado derivado de `meta` (reputación, reloj, votos) es eventualmente consistente. (e) Dividir al grupo usa `rooms.config`, que solo puede escribir el anfitrión (RLS `rooms_upd`).
6. **Privacidad de ficha** — `publicView/packSecret` (`session/remoteMap.ts`): los campos ocultos van en `character_secrets.secret` como JSON; verificar con dos usuarios que un tercero no los recibe por `select` ni por Realtime.

## Cómo reproducir
```
npm ci && npm run typecheck && npm run lint && npm test && npm run build
npm run android:sync && npm run android:open   # Android Studio (JDK 21)
```
