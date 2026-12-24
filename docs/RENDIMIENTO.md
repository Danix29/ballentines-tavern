# Consumo de recursos

| Qué | Antes | Ahora |
|---|---|---|
| Mesa de dados 3D en reposo | ~230 órdenes de dibujo/s | 0: el bucle duerme |
| Librería de mesas online (~57 kB gzip) | al arrancar | al usar una mesa online |
| Librería 3D al vibrar en web | se arrastraba con la vibración | solo con los dados |
| Audio tras parar el ambiente | hilo de audio activo | suspendido |
| Ruido de ambiente | se regeneraba en cada pista | se reutiliza |
| Relato | se repintaba entero con cada cambio | memorizado; lo que no se ve no se maqueta |
| Mensaje nuevo | reordenaba toda la lista | se inserta en su sitio |
| Caché sin conexión | incluía letra para dislexia y voz offline | se guardan al usarlas |

`node scripts/check-size.mjs` falla en CI por encima de 150 kB o si el 3D, Supabase o Zod vuelven a la carga inicial.

## 1.3.1 frente a 1.3.0

Chrome sin ventana, CPU ralentizada ×4, campaña de 3.000 mensajes. Las dos versiones se midieron intercaladas en el mismo proceso; cada cifra es la mediana de 4 rondas, y hay dos series. El equipo mete mucho ruido: importa la dirección, no el decimal. No se ha medido en un móvil real.

| Qué | 1.3.0 | 1.3.1 |
|---|---|---|
| Descarga de arranque (gzip) | 204,8 kB en 44 ficheros | 141,0 kB en 27 |
| Hasta ver la campaña en curso | 3,8 s / 3,4 s | 1,1 s / 1,0 s |
| Abrir la partida larga | 1,36 s / 0,96 s | 0,97 s / 0,67 s |
| CPU al cambiar de pestaña | 328 / 268 ms | 227 / 167 ms |
| CPU por tecla | 27 / 25 ms | 29 / 12 ms (sin conclusión) |
| Nodos en pantalla | 2.069 | 787 |

Qué se cambió:

- **Gemini sin SDK** (`core/gemini/rest.ts`): 81 kB gzip menos la primera vez que se dirige un turno. Las pruebas fijan que la petición es la misma que hacía el SDK.
- **Pantallas** (`ui/screen.ts`, `screens.ts`): `lazy` siempre enseña «Cargando…» y React lo mantiene 300 ms. Si la pantalla ya está descargada se pinta directa, y el cambio va en una transición.
- **Arranque**: el motor de partida, Zod y los acertijos se cargan al usarlos; la partida se precarga con el móvil en reposo.
- **Relato**: se montan 40 mensajes en vez de 120. `core/sessionIndex.ts` reúne en una pasada lo que antes eran siete recorridos por repintado.
- **Caja de texto**: el navegador ajusta la altura (`field-sizing`); solo los antiguos miden la página.
- **Datos** (v6 de la base): escenas y espacio ocupado salen de índices, sin leer mensajes, imágenes ni audios. Un mensaje, una transacción.
- **Resaltado al narrar**: despierta en cada palabra, no 60 veces por segundo; apagado, dos veces por segundo.
- **Dados 3D**: resolución adaptativa y sin medir el lienzo en cada fotograma.

Descartado tras medir: los cálculos derivados de la partida (~1 ms en total con 3.000 mensajes) y el fondo ambiental (lo anima la GPU). Abrir una partida larga ya es sobre todo lectura de disco. `scripts/bench.test.ts` repite la medida de cálculos.
