# 100 mejoras posteriores a 1.0.2

Están en `main`; todavía sin publicar como OTA. «(móvil)» = conviene confirmarla en un teléfono real.

## Pantalla táctil y aspecto
1. Vuelve a poderse hacer zoom con los dedos.
2. El teclado de Android redimensiona la pantalla en vez de taparla (móvil).
3. Los campos usan al menos 16 px: iOS ya no amplía al escribir (móvil).
4. Sin demora de doble toque en botones y enlaces (móvil).
5. Una pulsación larga ya no selecciona el texto de los botones (móvil).
6. Corregido el margen de zona segura aplicado dos veces (móvil).
7. La altura sigue a la pantalla visible (`dvh`) (móvil).
8. Los diálogos también miden con `dvh` (móvil).
9. Girar el móvil ya no infla la letra (móvil).
10. Los estilos `hover` solo se aplican con ratón.
11. El desplazamiento de un panel no arrastra lo que hay detrás.
12. Chips y tarjetas responden al pulsarlos.
13. Foco visible con teclado.
14. «Reducir movimiento» apaga transiciones, animaciones y partículas.
15. Cursor de texto y selección con el color del mundo.
16. Deslizadores y casillas con el color del tema; casillas más grandes.
17. Las imágenes ya no se arrastran como en una web.
18. Títulos equilibrados y narración sin líneas huérfanas.
19. Palabras o enlaces muy largos no desbordan la narración.
20. Barras de desplazamiento finas y del tema en escritorio.
21. La pestaña elegida se distingue en modo de contraste forzado.
22. Botones con altura mínima cómoda.

## Atrás, teclado y accesibilidad
23. El botón Atrás de Android funciona (antes no se gestionaba) (móvil).
24. Atrás en el inicio deja la app en segundo plano sin cerrarla (móvil).
25. Atrás desde otra pestaña vuelve a «Jugar».
26. Atrás vuelve desde Ajustes, Cuenta y los creadores.
27. Atrás sale de la sala de espera y de una historia.
28. Atrás cierra el panel de campaña, la lectura inmersiva y Proyectar.
29. Atrás no descarta una tirada ni salta la pantalla de privacidad.
30. Escape cierra los diálogos.
31. Al abrir un diálogo el foco entra en él.
32. El tabulador no se escapa del diálogo.
33. Al cerrar, el foco vuelve donde estaba.
34. Los diálogos se anuncian como modales con su título.
35. Botones de cerrar y volver de 44 px.
36. Las barras de progreso no se salen ni fallan con máximo cero.
37. Las barras de progreso se leen correctamente.
38. Los avisos se anuncian al lector de pantalla.
39. Enviar, dictar y la caja de texto tienen nombre accesible.
40. Los errores de sección se anuncian como alerta.
41. Las pantallas de carga se anuncian.
42. El aviso de error del inicio es un botón con «Tocar para cerrar».
43. Pestañas y ritmo indican cuál está activo.
44. Las opciones de una votación dicen sus votos.
45. Los mensajes nuevos del relato se anuncian.
46. La ilustración se cierra con un botón de verdad.
47. La pantalla de privacidad recibe el foco.
48. El apodo inicial se envía con Enter.
49. Campos de claves, cuenta y acertijos con etiqueta.
50. El título de la ventana indica la pestaña.

## Robustez y errores
51. Errores de red y de cuenta explicados en castellano.
52. Copiar avisa del resultado y tiene respaldo (sala, enlace, prompt, reporte).
53. El fallo al generar el QR de sala queda controlado.
54. «Probar clave» no se queda en «Probando…» si falla.
55. Las claves se añaden con Enter y el error se borra al escribir.
56. «Confirmar» borrado de clave caduca a los 4 s.
57. El registro redacta más formatos de secreto.
58. Los errores globales guardan la traza.
59. Buscar actualización en la web no espera indefinidamente.
60. Cancelar el selector de archivos ya no deja la acción colgada.
61. Con el almacenamiento lleno no se lee un valor antiguo.
62. La caché web llena no rompe las descargas.
63. Si falla la carga tras una actualización, se ofrece actualizar.
64. Pantalla de error con «Recargar la app».
65. Pantalla de error con «Copiar detalles».
66. Correo y contraseña se comprueban antes de enviar.
67. La cuenta no admite doble envío.
68. Si no se pueden leer las campañas, se avisa.
69. Lo mismo en Crónicas.
70. Enter no envía a medio componer una palabra (móvil).
71. El dictado avisa dentro de la app, sin ventana del sistema.
72. Aviso de «Sin conexión».
73. La lista de mesas muestra que está cargando.
74. La lista de mesas permite reintentar.
75. La lista se actualiza al volver a la app o recuperar la red.
76. Borrar una imagen de la galería pide confirmación.
77. Se puede volver a subir el mismo archivo.
78. «Pantalla encendida» usa un único servicio con manejo de errores.
79. Los avisos largos duran más.

## Jugar
80. El mensaje sin enviar se conserva, por partida.
81. «En personaje» y «Mesa» ya no comparten el texto escrito.
82. Releer el relato no salta al final cuando llega algo.
83. Botón «Ver lo nuevo».
84. Copiar un pasaje del Director.
85. Aviso cuando el Director tarda más de 15 s.
86. Botón «Invitar» con enlace a la sala.
87. Pegar el enlace de invitación en «código» funciona; Enter une.
88. Deshacer al archivar una campaña.
89. Deshacer al eliminar un mundo.
90. Deshacer al quitar un momento.
91. Deshacer al quitar una fuente de historias.
92. Enter responde el acertijo extra y añade fuentes.
93. La app recuerda la última pestaña.
94. Cada pestaña empieza arriba.
95. La mesa de dados recuerda tus dados.

## Rendimiento y PWA
96. La partida ya no se repinta entera cada segundo.
97. Ajustes solo hace cuenta atrás si hay una clave en pausa.
98. Las imágenes se decodifican sin bloquear.
99. Accesos directos de la app instalada: Dados, Mesas e Historias.
100. Manifiesto y página completados (identidad, categorías, descripción, esquema de color).
