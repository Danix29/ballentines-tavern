# Contrato de estado con Gemini

Fuente de verdad: `src/core/schemas/gemini.ts` (Zod). El prompt de sistema (`core/gemini/prompts.ts`) describe la forma al modelo y se pide `responseMimeType: application/json`.

## Respuesta de turno (`GeminiTurn`)

```jsonc
{
  "narration": "string (obligatoria, castellano)",
  "rollRequest": { "trait": "temple|ingenio|labia|sigilo|empatia", "difficulty": "facil|normal|dificil",
                   "advantage": "none|advantage|disadvantage", "reason": "string ≤200", "character": "nombre" } | null,
  "clockChanges": [{ "name": "string", "delta": -10..10, "create": { "kind": "peligro|progreso", "segments": 3..12 } | null }],
  "bondChanges": [{ "character": "string", "npc": "string", "trust": int|null, "affection": int|null, "fear": int|null }],
  "compassShift": { "character": "string", "x": -30..30, "y": -30..30 } | null,
  "stressChanges": [{ "character": "string", "delta": -10..10 }],
  "newEntities": [{ "kind": "npc|lugar|objeto|faccion|hilo", "name": "string", "summary": "string" }],
  "suggestedActions": ["≤4 strings"],
  "endChapter": false
}
```
Omitidos → `[]`/`null`/`false`. Los nombres se emparejan sin distinguir mayúsculas. Los valores se saturan: vínculos y estrés 0–10, brújula −100..100, relojes 0..segmentos.

## Resumen de capítulo (`SummaryResult`)
`{ "summary": string, "newEntities": [...] }` — generado con el modelo rápido.

## Política de recuperación de errores
| Situación | Acción |
|---|---|
| `429` / `RESOURCE_EXHAUSTED` | La clave entra en enfriamiento 60 s y se rota a la siguiente clave local. |
| Todas las claves agotadas | `QuotaExhaustedError` → `release_ai_turn(false)` y failover a otro jugador. |
| `401/403` (clave inválida) | Clave en enfriamiento 10 min y rotación. |
| JSON malformado / no cumple Zod | **1 reintento silencioso** de reparación (modelo rápido, temperatura 0.1, con el error de Zod). |
| Reparación fallida | Se degrada a narración plana (el texto se muestra sin mutaciones de estado) y se registra en el log. |
| Timeout (40 s) / red | Se libera el lock; otro jugador puede reclamar. |
| Resumen fallido | Se omite y se reintenta en el siguiente turno; nunca bloquea la narración. |
| `rollRequest` pendiente | La UI muestra "Tirar"; el resultado vuelve como mensaje `roll` y el Director narra según el grado. |

## Grados de tirada (d20 ligero)
`total = d20 (ventaja: mayor de 2; desventaja: menor de 2) + rasgo`. 1 natural = Pifia; 20 natural = Crítico; si no: ≥15 Éxito, 10–14 Éxito con coste, <10 Fallo. Dificultad fácil −3 / difícil +3 sobre los umbrales.
