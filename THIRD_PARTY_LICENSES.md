# Licencias y atribuciones de terceros

Ballentine's Tavern se distribuye bajo **GPL-3.0-only** (ver [LICENSE](LICENSE)). Incluye o descarga los siguientes componentes, cada uno con su propia licencia.

## Voz sin conexión

| Componente | Licencia | Uso | Origen |
|---|---|---|---|
| espeak-ng | GPL-3.0 | Fonemizador de la voz sin conexión (compilado a WebAssembly) | https://github.com/espeak-ng/espeak-ng |
| @diffusionstudio/piper-wasm 1.0.0 | MIT (el binario incorpora espeak-ng, GPL-3.0) | Empaquetado WebAssembly del fonemizador | https://github.com/diffusionstudio/piper-wasm |
| @noble/post-quantum 0.8.1 | MIT | Firmas ML-DSA-44 de actualizaciones y catálogo | https://github.com/paulmillr/noble-post-quantum |
| onnxruntime-web | MIT | Inferencia del modelo de voz | https://github.com/microsoft/onnxruntime |

## Voces Piper en castellano

Se descargan bajo demanda desde [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices); no van incluidas en la app.

| Voz | Licencia del corpus | Ficha |
|---|---|---|
| es_ES-carlfm-x_low | Dominio público | https://huggingface.co/rhasspy/piper-voices/blob/main/es/es_ES/carlfm/x_low/MODEL_CARD |
| es_ES-davefx-medium | CC0 | https://huggingface.co/rhasspy/piper-voices/blob/main/es/es_ES/davefx/medium/MODEL_CARD |

## Historias originales

Las historias incluidas en `public/stories/` y las del catálogo oficial [ballentines-stories](https://github.com/Danix29/ballentines-stories) son obra del equipo de Ballentine's Tavern y se publican bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es). Las historias importadas o de otras fuentes conservan la licencia que indiquen sus créditos.

## Otras bibliotecas y tipografías

El resto de dependencias se listan en `package.json` y conservan sus licencias (por ejemplo, Three.js y cannon-es, MIT). Las tipografías Cormorant Garamond, Inter, OpenDyslexic y Pirata One se distribuyen bajo SIL Open Font License 1.1.
