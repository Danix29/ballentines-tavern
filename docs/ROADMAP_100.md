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
| 8 | Asistente por voz que rellena la ficha | `IMPLEMENTADO` | dictado (plugin nativo de Android) + extracción con Gemini en el creador; sin probar en dispositivo real |
| 9 | Tarjeta coleccionable exportable como imagen | `IMPLEMENTADO` | PNG 800x1200 dibujado con Canvas (retrato, rasgos, virtudes, hitos); se comparte desde la ficha |
| 10 | Importar/exportar personajes y mundos en JSON | `IMPLEMENTADO` | validado con Zod; el secreto nunca se exporta; mundos y personajes por separado |

## B. Desarrollo de personajes

| # | Funcionalidad | Estado | Notas |
|---|---|---|---|
| 11 | Brújula moral de dos ejes | `IMPLEMENTADO` | evoluciona vía compassShift |
| 12 | Estrés y estado emocional | `IMPLEMENTADO` | medidor + etiqueta de crisis/lucidez |
| 13 | Cicatrices y traumas | `IMPLEMENTADO` | el Director las registra (scars) y se editan en la ficha; entran en el prompt |
| 14 | Red de vínculos (confianza, afecto, temor) | `IMPLEMENTADO` |  |
| 15 | Secretos ocultos a la mesa | `IMPLEMENTADO` | character_secrets + RLS; el Director los usa solo en solitario o en susurros de su dueño; privacidad granular de campos de ficha |
| 16 | Progresión por hitos | `IMPLEMENTADO` | el Director concede hitos (milestones) y se editan en la ficha |
| 17 | Diario en primera persona por capítulo | `IMPLEMENTADO` | se escribe solo al cerrar cada capítulo en el dispositivo de cada dueño; consulta en el panel y en Crónicas |
| 18 | Reputación y rumores por facción | `IMPLEMENTADO` | derivada de meta.events de los mensajes del Director (igual en todos los dispositivos); panel Mundo |
| 19 | Títulos y apodos dinámicos | `IMPLEMENTADO` | se desbloquean al sacar un crítico o cerrar un capítulo; se ven en Crónicas |
| 20 | Línea evolutiva del personaje | `IMPLEMENTADO` | resumen de cada capítulo + cicatrices, hitos y títulos desde el capítulo 1 |

## C. Mecánicas narrativas

| # | Funcionalidad | Estado | Notas |
|---|---|---|---|
| 21 | Relojes de progreso y peligro | `IMPLEMENTADO` |  |
| 22 | Flashback jugable a cambio de estrés | `IMPLEMENTADO` | cuesta 1 de estrés; el Director lo trata como preparación previa |
| 23 | Éxito con coste | `IMPLEMENTADO` | grado de motor + narración del Director |
| 24 | Negociación con barra de persuasión | `IMPLEMENTADO` | 4 argumentos con tirada del sistema de reglas activo, fatiga por repetir y cierre con acuerdo o ruptura |
| 25 | Tablero de investigación | `IMPLEMENTADO` | nodos arrastrables y conectables con puntero táctil; se guarda por campaña en el dispositivo |
| 26 | Minijuegos táctiles | `IMPLEMENTADO` | cerradura por timing, símbolos y respiración; siempre se pueden omitir y resolver con tirada |
| 27 | Escenas de hoguera con preguntas guiadas | `IMPLEMENTADO` | 16 preguntas, 3 por escena; el Director profundiza vínculos |
| 28 | Hilos sueltos y promesas | `IMPLEMENTADO` | entidades tipo hilo sincronizadas; se inyectan en el prompt, se resuelven y se anotan promesas |
| 29 | Downtime entre capítulos | `IMPLEMENTADO` | descansar, proyecto, seguir una pista (abre hilo) o cuidar un vínculo |
| 30 | Puntos de Determinación/Destino | `IMPLEMENTADO` | Puntos de Destino: se ganan con el acertijo diario y se gastan para tener Ventaja en una tirada |

## D. Motor Gemini e imágenes

| # | Funcionalidad | Estado | Notas |
|---|---|---|---|
| 31 | Modelo por tarea (rápido/avanzado) | `IMPLEMENTADO` | por defecto gemini-4-hydrogen y gemini-3.5-flash-lite; presets + modelo personalizado; migración automática de gemini-2.5 |
| 32 | Memoria jerárquica en 3 capas | `IMPLEMENTADO` | core/memory |
| 33 | Extracción automática de entidades | `IMPLEMENTADO` | en resúmenes y por turno |
| 34 | Contratos JSON Zod + reparación | `IMPLEMENTADO` |  |
| 35 | Rebobinar / ramificar escena | `IMPLEMENTADO` | solo partidas locales; la rama copia la campaña hasta la escena elegida (fichas, relojes y Lorebook en su estado actual) |
| 36 | Susurro al Director (OOC) | `IMPLEMENTADO` |  |
| 37 | Control de longitud de narración | `IMPLEMENTADO` | densidad literaria pendiente |
| 38 | Gestor de múltiples API Keys con rotación | `IMPLEMENTADO` | etiquetas, estado con cuenta atrás, probar clave, prioridad, asignación por uso (texto/imágenes) |
| 39 | Monitor de tokens y ventana de contexto | `IMPLEMENTADO` | pestaña Contexto: estimación de la ventana activa frente a 32 000 tokens y consumo de la sesión |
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
| 52 | Salas por código o QR | `IMPLEMENTADO` | QR en SVG local y escáner con BarcodeDetector (si el WebView lo soporta; si no, código escrito) |
| 53 | Modo En Directo | `IMPLEMENTADO` | las tiradas ajenas llegan como resultado, sin repetición 3D |
| 54 | Modo Asíncrono | `IMPLEMENTADO` |  |
| 55 | Rotación de claves + Turn Lock + failover | `IMPLEMENTADO` | claim/release_ai_turn |
| 56 | Chat IC y mesa OOC | `IMPLEMENTADO` |  |
| 57 | Susurros privados con RLS | `IMPLEMENTADO` |  |
| 58 | Acciones combinadas (ayudar a un compañero) | `IMPLEMENTADO` | gasta 1 Destino y da Ventaja a la siguiente tirada del aliado |
| 59 | Dividir al grupo | `IMPLEMENTADO` | grupos con lugar y pestañas de escena; el Director narra cada uno; solo el anfitrión divide en salas online |
| 60 | Votaciones y espectador | `IMPLEMENTADO` | votaciones en el chat con recuento (un voto por jugador); espectador de solo lectura |

## G. Temas y experiencia móvil

| # | Funcionalidad | Estado | Notas |
|---|---|---|---|
| 61 | AMOLED Puro por defecto | `IMPLEMENTADO` | #000000 |
| 62 | Colección de 6 temas | `IMPLEMENTADO` |  |
| 63 | Editor de tema personalizado | `IMPLEMENTADO` | acento, contraste del texto y estilo de bordes (ninguno, fino, marcado) |
| 64 | Lectura inmersiva a pantalla completa | `IMPLEMENTADO` | oculta la interfaz y pide pantalla completa; botón flotante para salir |
| 65 | Tipografía ajustable | `IMPLEMENTADO` | tamaño, interlineado y ancho de columna |
| 66 | Fuente para dislexia y alto contraste | `IMPLEMENTADO` | OpenDyslexic empaquetada (solo se descarga al usarla) y modo alto contraste |
| 67 | Ergonomía a una mano | `IMPLEMENTADO` | barra y compositor invertibles para zurdos; acciones sugeridas junto al pulgar |
| 68 | Gestos laterales | `IMPLEMENTADO` | deslizar a la izquierda abre la ficha, a la derecha los relojes; en el panel cambia de pestaña |
| 69 | Diseño adaptativo | `IMPLEMENTADO` | columnas anchas en tabletas y panel fijo lateral a partir de 1024 px |
| 70 | Pantalla encendida y ahorro de energía | `IMPLEMENTADO` |  |

## H. Inmersión audiovisual

| # | Funcionalidad | Estado | Notas |
|---|---|---|---|
| 71 | Paisajes sonoros | `IMPLEMENTADO` | reproductor ambiental sintetizado: lluvia, chimenea, bosque nocturno y tensión |
| 72 | Efectos de sonido sutiles | `IMPLEMENTADO` | sintetizados, desactivables |
| 73 | Lectura en voz alta | `IMPLEMENTADO` | speechSynthesis con tono distinto en diálogos |
| 74 | Dictado por voz | `IMPLEMENTADO` | plugin nativo de reconocimiento de voz en Android; API web como respaldo; sin probar en dispositivo real |
| 75 | Galería de retratos y escenas | `IMPLEMENTADO` | cuadrícula con lo generado y subidas locales comprimidas; ver y eliminar |
| 76 | Mapa narrativo de nodos | `IMPLEMENTADO` | lugares del Lorebook arrastrables y conectables con marca de posición actual; local al dispositivo |
| 77 | Línea temporal visual | `IMPLEMENTADO` | filtrable por capítulo, tipo y personaje, NPC o lugar |
| 78 | Reloj interno del mundo | `IMPLEMENTADO` | día, hora y clima derivados de meta.events; se inyectan en el prompt |
| 79 | Momentos memorables | `IMPLEMENTADO` | marcador en la partida y archivo en Crónicas |
| 80 | Exportador de crónica | `IMPLEMENTADO` | Markdown, HTML imprimible y PDF desde el diálogo de impresión |

## I. Persistencia y comunidad

| # | Funcionalidad | Estado | Notas |
|---|---|---|---|
| 81 | Modo offline para leer y editar | `IMPLEMENTADO` | campañas locales en IndexedDB |
| 82 | Sincronización al recuperar conexión | `IMPLEMENTADO` | cola persistente de mensajes sin red (IndexedDB) y resincronización completa al volver la conexión o reconectar Realtime |
| 83 | Copias de seguridad exportables | `IMPLEMENTADO` |  |
| 84 | Pass & Play con pantalla de privacidad | `IMPLEMENTADO` |  |
| 85 | Compartir plantillas de campaña | `IMPLEMENTADO` | exportar e importar la plantilla (mundo, tono, reglas) en JSON desde el creador |
| 86 | Motor de reglas extensible | `IMPLEMENTADO` | d20 ligero, PbtA 2d6 y narrativo puro seleccionables por campaña |
| 87 | Notificaciones de turno | `IMPLEMENTADO` | notificación local (permiso solicitado solo al activarlo) o aviso dentro de la app |
| 88 | Salón de la Fama | `IMPLEMENTADO` | finalizar campaña local genera un epílogo con IA y la archiva |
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

**Resumen:** 100 IMPLEMENTADO · 0 BASE_LISTA · 0 PENDIENTE (total 100).
