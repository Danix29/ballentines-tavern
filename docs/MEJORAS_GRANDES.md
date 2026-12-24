# 100 mejoras grandes

Hoja de ruta. `[x]` = hecha y en `main`; `[ ]` = pendiente. Una mejora solo se marca cuando funciona y tiene pruebas de su lógica.

## Mesa y combate
1. [x] Rastreador de combate: iniciativa, asaltos, puntos de golpe y estados
2. [x] Tablas aleatorias sin conexión (nombres, rumores, botín, complicaciones, oráculo)
3. [x] Seguridad de mesa: Tarjeta X, líneas y velos
4. [x] Tiradas guardadas en la mesa de dados
5. [x] Estadísticas de tiradas por personaje
6. [x] Notas privadas por campaña
7. [x] Buscador en el relato
8. [x] Bestiario propio con fichas reutilizables
9. [x] Encuentros preparados que se cargan en el combate
10. [x] Combate sincronizado entre todos los móviles
11. [x] Mapa táctico con fichas y niebla
12. [x] Inventario por personaje
13. [x] Monedas, tienda y trueque
14. [x] Objetos con efectos en las tiradas
15. [x] Estados con duración que caducan solos
16. [x] Descansos con recuperación de recursos
17. [x] Tablas aleatorias editables por el usuario
18. [x] Temporizador de turno opcional
19. [x] Tiradas enfrentadas
20. [x] Tiradas secretas del anfitrión

## Personajes
21. [x] Hoja de personaje completa editable en partida
22. [x] Subida de nivel guiada
23. [x] Árbol de talentos por arquetipo
24. [x] Mascotas y compañeros
25. [x] Grafo visual de vínculos
26. [x] Historial de cambios del personaje
27. [x] Retrato recortable y marco
28. [x] Ficha exportable a PDF
29. [x] Personajes reutilizables entre campañas
30. [x] Objetivos personales con seguimiento

## Director y narrativa
31. [x] Resumen «Anteriormente en…» al volver
32. [x] Códice de personajes, lugares y objetos editable
33. [x] Memoria fijada: hechos que el Director no puede olvidar
34. [x] Regenerar la última respuesta con indicaciones
35. [x] Varias propuestas de escena para elegir
36. [ ] Respuesta del Director en streaming — **pendiente:** el Director responde con JSON validado; mostrarlo a medias exige otro contrato y una clave para probarlo.
37. [ ] Voces distintas por PNJ — **pendiente:** el relato no marca quién habla; requiere cambiar el contrato y probarlo con una clave.
38. [x] Objetivos y misiones con estado
39. [x] Calendario del mundo con eventos programados
40. [x] Modo cooperativo sin Director IA (anfitrión narra)
41. [x] Plantillas de PNJ con personalidad
42. [x] Ritmo adaptable según la escena
43. [x] Epílogos por personaje
44. [x] Sesión cero guiada
45. [x] Coherencia: detector de contradicciones

## Multijugador
46. [ ] Lista de amigos e invitaciones directas — **pendiente:** servidor de mesas en pausa: necesita tablas nuevas y probarse con dos cuentas.
47. [ ] Notificaciones push de turno — **pendiente:** necesita Firebase, un proyecto propio y un APK nuevo.
48. [x] Reacciones a mensajes
49. [x] Chat con imágenes
50. [ ] Traspaso de anfitrión — **pendiente:** servidor de mesas en pausa: cambia permisos en la base de datos.
51. [ ] Expulsar y bloquear jugadores — **pendiente:** servidor de mesas en pausa: cambia permisos en la base de datos.
52. [x] Agenda de la próxima sesión con recordatorio
53. [x] Encuesta de disponibilidad
54. [x] Indicador de quién falta por actuar
55. [x] Repetición de la partida paso a paso
56. [x] Puntuación de momentos al acabar la sesión
57. [x] Sala persistente por grupo
58. [ ] Chat de voz — **pendiente:** necesita un servidor de audio en tiempo real, con coste mensual.
59. [x] Pantalla de mesa con mapa e iniciativa
60. [x] Sincronizar notas compartidas

## Historias y mundos
61. [x] Editor visual de libros-juego
62. [x] Valoración y reseñas de historias
63. [x] Logros por historia
64. [x] Finales descubiertos y mapa de ramas
65. [ ] Publicar historias desde la app — **pendiente:** necesita que cada jugador inicie sesión en GitHub o un servidor intermedio.
66. [x] Atlas del mundo con lugares conectados
67. [x] Facciones con relojes propios
68. [x] Generador de mundo completo
69. [x] Campañas encadenadas con herencia
70. [x] Packs de mundo compartibles

## Sonido, imagen y ambiente
71. [x] Mezclador de ambientes por capas
72. [x] Música adaptativa según la tensión
73. [x] Efectos lanzables por el anfitrión
74. [x] Ilustración automática de cada capítulo
75. [x] Cómic o álbum de la campaña
76. [x] Dados personalizables por color
77. [x] Animaciones de entrada de escena
78. [x] Portadas animadas de mundos
79. [x] Temas creados a partir de una imagen
80. [x] Modo proyector con transiciones

## Datos y plataforma
81. [x] Copia de seguridad automática programada
82. [ ] Copia en la nube cifrada — **pendiente:** servidor en pausa; mientras tanto, la copia cifrada se exporta a un archivo.
83. [x] Sincronizar ajustes entre dispositivos
84. [x] Importar y exportar campañas completas entre móviles
85. [x] Gestor de almacenamiento y limpieza
86. [ ] Widget de Android (requiere APK) — **pendiente:** requiere APK nuevo.
87. [ ] Compartir hacia la app (requiere APK) — **pendiente:** requiere APK nuevo.
88. [ ] Aplicación de escritorio — **pendiente:** la web ya se instala en el escritorio desde Chrome o Edge; un ejecutable propio pide firma de pago.
89. [ ] Versión en inglés — **pendiente:** hay que traducir toda la interfaz, los prompts y las historias: es un proyecto aparte.
90. [x] Tutorial interactivo

## Calidad
91. [x] Pruebas de extremo a extremo de la partida
92. [x] Modo demostración sin clave
93. [x] Auditoría de accesibilidad completa
94. [x] Virtualizar relatos muy largos
95. [x] Dividir `SessionScreen` en piezas
96. [x] Dividir `remoteBackend`
97. [x] Informe de errores compartible con un toque
98. [x] Presupuesto de tamaño en CI
99. [ ] Capturas de regresión visual — **pendiente:** los dados 3D y las tipografías cambian entre equipos y darían falsos fallos; se cubre con pruebas de flujo y axe.
100. [x] Keep-alive del servidor de mesas para que no se pause
