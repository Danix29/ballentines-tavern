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

Arranque: 191,8 kB gzip. `node scripts/check-size.mjs` falla en CI por encima de 210 kB o si el 3D o Supabase vuelven a la carga inicial.
