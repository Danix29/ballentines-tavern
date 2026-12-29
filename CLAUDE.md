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

## Mapa añadido en 0.2.0
- `src/features/ota/manifest.ts` — lectura del manifiesto con `CapacitorHttp` (nativo) y respaldo API de GitHub; `updater.ts` deduplica y cachea 20 s.
- `src/core/patience.ts`, `core/gemini/errors.ts`, `core/models.ts` (`modelCascade`) — cascada de modelos y espera de 30 s; `features/session/turnService.ts` los orquesta.
- `src/core/rules/engine.ts` — sistemas `d20-ligero`, `pbta-2d6` y `narrativo`. `core/rules/formula.ts` — fórmulas compuestas/explosivas/simbólicas.
- `src/features/dice3d/focus.ts` (puro: orientación y encuadre), `effects.ts` (aro, brasas, cámara), `engine.ts` (`focus()`), `FxOverlay.tsx`.
- `src/core/derive.ts` — estado derivado de los mensajes (reputación, reloj, línea evolutiva, votaciones, ayudas).
- `src/features/actions/` — hoja "Más acciones" (modales perezosos). `features/session/panels.tsx` + `panels2.tsx` — panel de campaña.
- `src/services/storage/crypto.ts` — copias cifradas AES-GCM; `services/notify.ts`, `services/speech.ts`.

## Mapa de dados 3D (0.9.2)
- `features/dice3d/framing.ts` y `stats.ts` (puros): encuadre multi-dado y resumen estadístico.
- `materials.ts` / `trayRecipes.ts`: una receta por set y por mesa; `paint.ts` cachea lienzos y `resources.ts` libera las texturas GPU de cada tablero.

## Mapa añadido en 0.9.5
- `dice3d/tray.ts` (puro) y `shelf.ts`: bandejita 3D dibujada por `DiceBoard` con viewport/scissor. Un solo `WebGLRenderer`.

## Mapa añadido en 0.9.6
- `services/tts/wordSync.ts` (puro): tokenización, cronograma por palabra y búsqueda binaria. `follow.ts`: estado de la palabra activa y relojes (audio, estimador, `onboundary`). `ui/FollowText.tsx` resalta solo el bloque narrado cambiando una clase en el DOM.
- `core/projectionScale.ts`: escala de letra de Proyectar. Anchos por dispositivo: clases `.page`, `.page-form` y `.cards-grid` de `index.css` (móvil < 768, tablet 768-1199, escritorio >= 1200).

## Mapa añadido en 1.2.0
- `features/actions/registry.tsx`: catálogo de herramientas de «Más»; cada una es una entrada con su pantalla perezosa.
- `features/session/`: `SessionScreen` se apoya en `SessionHeader`, `SessionFooter`, `SessionLayers` y `useSessionEffects`; las RPC de sala viven en `remoteRooms.ts`.
- `core/demo.ts`: partida de muestra con guion (`config.demo`), sin IA. `tests/flujo.test.ts` la recorre de principio a fin.
- `services/storage/`: `snapshots.ts` (copias automáticas), `campaignFile.ts` (una campaña por archivo, siempre como copia), `usage.ts` (espacio). `features/settings/settingsFile.ts` nunca exporta claves.
- `services/ambient.ts`: mezcla por capas y capa de tensión (`core/tension.ts`). `services/sfx.ts`: efectos; viajan en `meta.sfx`.
- `docs/MEJORAS_GRANDES.md`: lista de 100 mejoras; las pendientes llevan su motivo.

## Mapa añadido en 1.3.0
- `core/gemini/partial.ts`: narración de un JSON a medias; `client.ts` (`streamedResult`) pide la respuesta por partes y vuelve a la entera si falla antes de empezar. El borrador vive en `features/session/draft.ts` y lo pinta `WritingNotice.tsx`.
- `core/voices.ts` (puro): reparte el relato por hablante y asigna voz estable; `services/tts/index.ts` lee tramo a tramo.
- `core/stories/publish.ts` + `stories/PublishModal.tsx`: propuesta prerrellenada en GitHub, sin sesión ni envío automático. `services/pwa.ts` (`consumeLaunch`): archivos abiertos con la PWA de escritorio.

## Mapa añadido en 1.3.1
- `core/gemini/rest.ts`: Gemini por REST y SSE, sin SDK. `core/sessionIndex.ts`: lo que la partida consulta de sus mensajes, en una pasada.
- `src/screens.ts` + `ui/screen.ts`: toda pantalla perezosa nueva va aquí con `screen()`, no con `lazy()`. `core/toneNeutral.ts` y `core/day.ts` existen para no arrastrar Zod ni los acertijos al arranque.
- `services/storage/sizes.ts` y `scenes.ts`: recuentos por índice. Medidas en `docs/RENDIMIENTO.md`.

## Mapa añadido en 1.4.0
- `core/memory/memory.ts`: `nextSummary` decide qué resumir a partir de `meta.covers` (tramo que cuenta cada resumen); `pickSummaries` limita lo que viaja al prompt. Todo resumen nuevo debe llevar `covers`.
- `core/schemas/gemini.ts` (`salvageTurn`): arregla en local un turno con errores menores antes de pedir reparación. `core/names.ts`: comparar nombres siempre con `sameName`/`matchCharacter`.
- `KeyRing.pauseModel`: la cuota se agota por clave **y modelo**. `markExhausted` queda para la prueba de clave y el TTS.
- `runDirectorTurn` lee el estado con `latest()` tras la respuesta: nunca guardar a partir del `snap` inicial.

## Mapa añadido en 1.5.0
- `core/signature.ts` (bytes canónicos y contextos; lo importan también los scripts: sin alias ni dependencias), `core/verify.ts` (ML-DSA-44, siempre con `import()`), `core/publicKeys.ts` (generado).
- OTA: sin firma válida no se instala. El CI firma con el secreto `OTA_SIGNING_SEED`. Las semillas (`*.seed`) nunca entran en el repo.
- Catálogo oficial: tras cualquier cambio en `ballentines-stories`, el último paso es `node scripts/sign-catalog.mjs`. Límites en `docs/ARCHITECTURE.md`.

## Mapa añadido en 0.9.3
- `core/tone.ts` (perfil de 5 ejes, preguntas, prompt) y `core/factions.ts`: puros. `features/creator/` monta Nueva campaña en tarjetas.
- `ui/AutoTextarea.tsx` es el único `<textarea>` de la app (hay test); `ui/Disclosure.tsx` para apartados plegables.

## Reglas añadidas
- Todo campo nuevo de `CampaignConfig`/`Character` necesita valor por defecto y migración en `core/models.ts` (`normalizeConfig`): las campañas guardadas no lo traen.
- Los `useEffect` nunca devuelven valores que no sean funciones (hay un test que lo vigila).
- Estado que deba sincronizarse sin tocar el SQL viaja en `campaign_messages.meta` (ver `MessageMeta`).
- Módulos pesados o secundarios se importan con `lazy()`/`import()`.

## Estado
0.2.0: `docs/ROADMAP_100.md` al 100 % (con las limitaciones anotadas en cada fila). Sin verificar en dispositivo real: agitado, lectura de QR, dictado nativo y notificaciones; la cámara/animaciones 3D se probaron en navegador y con tests de geometría.

## Firma estable del APK (opcional, recomendada)
Sin ella cada APK de GitHub se firma con otra clave y Android obliga a desinstalar (se pierden los datos locales). Una sola vez, en local:

```
keytool -genkeypair -keystore debug.keystore -storepass android -alias androiddebugkey -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US"
```

Después copia su base64 al secreto del repositorio `ANDROID_DEBUG_KEYSTORE_B64` (Settings > Secrets and variables > Actions; en PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("debug.keystore"))`). **Nunca commitees el `.keystore`** (ya está en `.gitignore`). Los APK posteriores se podrán instalar encima del anterior.

## Mapa añadido en 0.9.4
- `features/stories/sources.ts`: fuente oficial precargada (`officialCatalogOff` la desactiva). `library.ts` guarda la última copia de cada fuente para abrir sin conexión.
