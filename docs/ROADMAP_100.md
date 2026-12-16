# ROADMAP — 100 funcionalidades

Estados: `IMPLEMENTADO` (funcional en Fase 1), `BASE_LISTA` (tipos/datos/UI parcial para completar), `PENDIENTE`.
Generado con `node scripts/gen-roadmap.mjs`. Un test verifica que hay exactamente 100 filas.

## A. Creación de personajes y mundos

| # | Funcionalidad | Estado | Notas |
|---|---|---|---|
| 1 | Asistente por tarjetas (6 pasos) | `IMPLEMENTADO` | features/creator/CharacterCreator |
| 2 | Trasfondo por 3 dilemas morales | `IMPLEMENTADO` | core/templates DILEMMAS |
| 3 | Mapa inicial de relaciones (aliado, rival, deuda) | `IMPLEMENTADO` |  |
| 4 | Virtudes y defectos con ventaja/desventaja | `IMPLEMENTADO` | heurística por palabra clave en RulesEngine |
| 5 | 6 plantillas de ambientación | `IMPLEMENTADO` |  |
| 6 | Creador guiado de mundo (tono, conflicto, 3 facciones) | `IMPLEMENTADO` | CampaignCreator |
| 7 | Deslizadores de tono narrativo | `IMPLEMENTADO` |  |
| 8 | Asistente por voz que rellena la ficha | `BASE_LISTA` | dictado en Composer; falta rellenado con Gemini |
| 9 | Tarjeta coleccionable exportable como imagen | `PENDIENTE` |  |
| 10 | Importar/exportar personajes y mundos en JSON | `BASE_LISTA` | la copia de seguridad completa sí; falta por elemento |

## B. Desarrollo de personajes

| # | Funcionalidad | Estado | Notas |
|---|---|---|---|
| 11 | Brújula moral de dos ejes | `IMPLEMENTADO` | evoluciona vía compassShift |
| 12 | Estrés y estado emocional | `IMPLEMENTADO` | medidor + etiqueta de crisis/lucidez |
| 13 | Cicatrices y traumas | `BASE_LISTA` | campo scars sin mecánica |
| 14 | Red de vínculos (confianza, afecto, temor) | `IMPLEMENTADO` |  |
| 15 | Secretos ocultos a la mesa | `BASE_LISTA` | tabla character_secrets + RLS; el Director aún no los usa |
| 16 | Progresión por hitos | `BASE_LISTA` | campo milestones |
| 17 | Diario en primera persona por capítulo | `PENDIENTE` |  |
| 18 | Reputación y rumores por facción | `PENDIENTE` |  |
| 19 | Títulos y apodos dinámicos | `IMPLEMENTADO` | se desbloquean al sacar un crítico o cerrar un capítulo; se ven en Crónicas |
| 20 | Línea evolutiva del personaje | `PENDIENTE` |  |

## C. Mecánicas narrativas

| # | Funcionalidad | Estado | Notas |
|---|---|---|---|
| 21 | Relojes de progreso y peligro | `IMPLEMENTADO` |  |
| 22 | Flashback jugable a cambio de estrés | `PENDIENTE` |  |
| 23 | Éxito con coste | `IMPLEMENTADO` | grado de motor + narración del Director |
| 24 | Negociación con barra de persuasión | `PENDIENTE` |  |
| 25 | Tablero de investigación | `PENDIENTE` |  |
| 26 | Minijuegos táctiles | `PENDIENTE` |  |
| 27 | Escenas de hoguera con preguntas guiadas | `PENDIENTE` |  |
| 28 | Hilos sueltos y promesas | `BASE_LISTA` | tipo de entidad "hilo" + instrucción en el prompt |
| 29 | Downtime entre capítulos | `PENDIENTE` |  |
| 30 | Puntos de Determinación/Destino | `IMPLEMENTADO` | Puntos de Destino: se ganan con el acertijo diario y se gastan para tener Ventaja en una tirada |

## D. Motor Gemini e imágenes

| # | Funcionalidad | Estado | Notas |
|---|---|---|---|
| 31 | Modelo por tarea (rápido/avanzado) | `IMPLEMENTADO` | por defecto gemini-4-hydrogen y gemini-3.5-flash-lite; presets + modelo personalizado; migración automática de gemini-2.5 |
| 32 | Memoria jerárquica en 3 capas | `IMPLEMENTADO` | core/memory |
| 33 | Extracción automática de entidades | `IMPLEMENTADO` | en resúmenes y por turno |
| 34 | Contratos JSON Zod + reparación | `IMPLEMENTADO` |  |
| 35 | Rebobinar / ramificar escena | `PENDIENTE` |  |
| 36 | Susurro al Director (OOC) | `IMPLEMENTADO` |  |
| 37 | Control de longitud de narración | `IMPLEMENTADO` | densidad literaria pendiente |
| 38 | Gestor de múltiples API Keys con rotación | `IMPLEMENTADO` | etiquetas, estado con cuenta atrás, probar clave, prioridad, asignación por uso (texto/imágenes) |
| 39 | Monitor de tokens y ventana de contexto | `BASE_LISTA` | contador acumulado; falta ventana activa |
| 40 | Retratos/escenas bajo demanda con caché | `IMPLEMENTADO` | desactivado por defecto; retratos de arquetipo locales incluidos |

## E. Dados 3D

| # | Funcionalidad | Estado | Notas |
|---|---|---|---|
| 41 | Física d4–d100 con cara superior | `IMPLEMENTADO` | validado en headless (tests/physics) |
| 42 | Ventaja/desventaja 2d20 destacando el ganador | `IMPLEMENTADO` |  |
| 43 | Lanzamiento por acelerómetro o arrastre | `IMPLEMENTADO` | agitado sin probar en dispositivo real |
| 44 | Sets visuales de dados | `IMPLEMENTADO` | 6 sets: 3 básicos y 3 que se desbloquean jugando |
| 45 | Bandejas configurables | `IMPLEMENTADO` | 4 bandejas |
| 46 | Modificadores desde la ficha y fórmulas | `IMPLEMENTADO` |  |
| 47 | Háptica sincronizada | `IMPLEMENTADO` |  |
| 48 | Efectos en crítico y pifia | `IMPLEMENTADO` |  |
| 49 | Historial auditable de tiradas | `IMPLEMENTADO` |  |
| 50 | Conmutador a tirada rápida 2D | `IMPLEMENTADO` |  |

## F. Multijugador Supabase

| # | Funcionalidad | Estado | Notas |
|---|---|---|---|
| 51 | Acceso anónimo + vincular correo | `IMPLEMENTADO` |  |
| 52 | Salas por código o QR | `BASE_LISTA` | código + QR de invitación; falta escáner |
| 53 | Modo En Directo | `IMPLEMENTADO` | las tiradas ajenas llegan como resultado, sin repetición 3D |
| 54 | Modo Asíncrono | `IMPLEMENTADO` |  |
| 55 | Rotación de claves + Turn Lock + failover | `IMPLEMENTADO` | claim/release_ai_turn |
| 56 | Chat IC y mesa OOC | `IMPLEMENTADO` |  |
| 57 | Susurros privados con RLS | `IMPLEMENTADO` |  |
| 58 | Acciones combinadas (ayudar a un compañero) | `PENDIENTE` |  |
| 59 | Dividir al grupo | `PENDIENTE` |  |
| 60 | Votaciones y espectador | `BASE_LISTA` | espectador de solo lectura; votaciones pendientes |

## G. Temas y experiencia móvil

| # | Funcionalidad | Estado | Notas |
|---|---|---|---|
| 61 | AMOLED Puro por defecto | `IMPLEMENTADO` | #000000 |
| 62 | Colección de 6 temas | `IMPLEMENTADO` |  |
| 63 | Editor de tema personalizado | `BASE_LISTA` | acento y contraste; faltan bordes |
| 64 | Lectura inmersiva a pantalla completa | `BASE_LISTA` | Modo Novela (página editorial continua) y Modo Tarjetas; falta pantalla completa a un toque |
| 65 | Tipografía ajustable | `BASE_LISTA` | tamaño e interlineado; falta ancho de columna |
| 66 | Fuente para dislexia y alto contraste | `BASE_LISTA` | sin empaquetar OpenDyslexic (usa fuente del sistema) |
| 67 | Ergonomía a una mano | `BASE_LISTA` | compositor y dados abajo |
| 68 | Gestos laterales | `PENDIENTE` |  |
| 69 | Diseño adaptativo | `BASE_LISTA` | ancho máximo; sin layouts específicos de tablet |
| 70 | Pantalla encendida y ahorro de energía | `IMPLEMENTADO` |  |

## H. Inmersión audiovisual

| # | Funcionalidad | Estado | Notas |
|---|---|---|---|
| 71 | Paisajes sonoros | `IMPLEMENTADO` | reproductor ambiental sintetizado: lluvia, chimenea, bosque nocturno y tensión |
| 72 | Efectos de sonido sutiles | `IMPLEMENTADO` | sintetizados, desactivables |
| 73 | Lectura en voz alta | `IMPLEMENTADO` | speechSynthesis con tono distinto en diálogos |
| 74 | Dictado por voz | `BASE_LISTA` | depende de SpeechRecognition del WebView |
| 75 | Galería de retratos y escenas | `BASE_LISTA` | caché y generación; sin pantalla de galería |
| 76 | Mapa narrativo de nodos | `PENDIENTE` |  |
| 77 | Línea temporal visual | `PENDIENTE` |  |
| 78 | Reloj interno del mundo | `PENDIENTE` |  |
| 79 | Momentos memorables | `IMPLEMENTADO` | marcador en la partida y archivo en Crónicas |
| 80 | Exportador de crónica | `PENDIENTE` |  |

## I. Persistencia y comunidad

| # | Funcionalidad | Estado | Notas |
|---|---|---|---|
| 81 | Modo offline para leer y editar | `IMPLEMENTADO` | campañas locales en IndexedDB |
| 82 | Sincronización al recuperar conexión | `PENDIENTE` |  |
| 83 | Copias de seguridad exportables | `IMPLEMENTADO` |  |
| 84 | Pass & Play con pantalla de privacidad | `IMPLEMENTADO` |  |
| 85 | Compartir plantillas de campaña | `BASE_LISTA` | vía copia JSON; sin flujo dedicado |
| 86 | Motor de reglas extensible | `BASE_LISTA` | interfaz RulesEngine |
| 87 | Notificaciones de turno | `PENDIENTE` |  |
| 88 | Salón de la Fama | `PENDIENTE` |  |
| 89 | Estadísticas del jugador | `IMPLEMENTADO` | críticos, pifias, capítulos y tendencia moral en Crónicas; rango de taberna |
| 90 | Gestor de caché y limpiador | `IMPLEMENTADO` |  |

## J. OTA, GitHub y auditoría

| # | Funcionalidad | Estado | Notas |
|---|---|---|---|
| 91 | Comprobador OTA contra GitHub Releases | `IMPLEMENTADO` |  |
| 92 | Descarga e instalación en caliente | `IMPLEMENTADO` | sin probar en dispositivo real |
| 93 | Selector de canal stable/beta | `IMPLEMENTADO` |  |
| 94 | Rollback automático | `IMPLEMENTADO` | appReadyTimeout del plugin + notifyAppReady |
| 95 | Modal de novedades | `IMPLEMENTADO` |  |
| 96 | Consola de diagnóstico (5 toques) | `IMPLEMENTADO` |  |
| 97 | Feature flags remotos | `IMPLEMENTADO` | public/flags.json en main |
| 98 | Suite Vitest | `IMPLEMENTADO` |  |
| 99 | Workflows GitHub Actions | `IMPLEMENTADO` | ci, ota-release, android-apk |
| 100 | Exportador de reporte técnico | `IMPLEMENTADO` |  |

**Resumen:** 60 IMPLEMENTADO · 19 BASE_LISTA · 21 PENDIENTE (total 100).
