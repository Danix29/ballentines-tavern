<div align="center">

[![Español](https://img.shields.io/badge/Idioma-Espa%C3%B1ol-D98C42?style=flat-square&labelColor=161616)](README.md) [![English](https://img.shields.io/badge/Language-English-161616?style=flat-square)](README.en.md)

</div>

<div align="center">

<img src="public/icons/icon-192.png" alt="Ballentine's Tavern" width="96" />

<h1>Ballentine's Tavern</h1>

<p><strong>Rol narrativo en castellano para jugar solo, en mesa o en pantalla grande.</strong><br />
Un Director IA con tu propia API Key, 16 libro-juegos sin conexión, dados 3D PBR, voz neuronal offline y multijugador en tiempo real.</p>

<p>
  <a href="https://danix29.github.io/ballentines-tavern/"><img src="https://img.shields.io/badge/PROBAR_DEMO_WEB_(PWA)-d98c42?style=for-the-badge&logo=googlechrome&logoColor=000000" alt="Probar Demo Web (PWA)" /></a>
  <a href="https://github.com/Danix29/ballentines-tavern/releases/latest"><img src="https://img.shields.io/badge/DESCARGAR_APK_(LATEST)-1a1a1f?style=for-the-badge&logo=android&logoColor=a4c639" alt="Descargar APK Android v1.0.2" /></a>
  <a href="https://github.com/Danix29/ballentines-stories"><img src="https://img.shields.io/badge/CAT%C3%81LOGO_DE_HISTORIAS-1a1a1f?style=for-the-badge&logo=bookstack&logoColor=f0d290" alt="Catálogo de Historias" /></a>
</p>

<p>
  <a href="https://github.com/Danix29/ballentines-tavern/releases/latest"><img src="https://img.shields.io/github/v/release/Danix29/ballentines-tavern?label=versi%C3%B3n&color=d98c42&style=flat-square" alt="Versión 1.0.2" /></a>
  <a href="https://github.com/Danix29/ballentines-tavern/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/Danix29/ballentines-tavern/ci.yml?branch=main&style=flat-square&label=CI" alt="Estado CI" /></a>
  <img src="https://img.shields.io/badge/tests-494_passed-5adc8c?style=flat-square" alt="494 tests en verde" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/licencia-GPL--3.0--only-e0a03c?style=flat-square" alt="Licencia GPL-3.0-only" /></a>
  <img src="https://img.shields.io/badge/AMOLED-%23000000-000000?style=flat-square&labelColor=18181b" alt="AMOLED #000000" />
</p>

<p>
  <a href="#por-que-existe">Por qué existe</a> ·
  <a href="#recorrido-visual-de-la-demo">Demo</a> ·
  <a href="#pilares-y-funcionalidades">Funcionalidades</a> ·
  <a href="#catalogo-interactivo">Catálogo interactivo</a> ·
  <a href="#como-usar">Cómo usar</a> ·
  <a href="#arquitectura-y-stack">Arquitectura</a> ·
  <a href="#desarrollo">Desarrollo</a> ·
  <a href="#licencia-y-creditos">Licencia</a>
</p>

<br />

<a href="https://danix29.github.io/ballentines-tavern/">
  <img src="docs/media/hero-showcase.webp" alt="Ballentine's Tavern en modo Proyectar (escritorio) y en móvil (lectura offline y vitrina de dados 3D)" width="100%" />
</a>

<sub>Capturas reales de la <a href="https://danix29.github.io/ballentines-tavern/">demo pública</a> · Sin registro obligatorio · Sin anuncios · Sin micropagos</sub>

</div>

---

<a id="por-que-existe"></a>

## ¿Por qué existe Ballentine's Tavern?

Quedarse a jugar una partida de rol entre amigos suele chocar con cuatro barreras: falta de tiempo para preparar aventuras, plataformas llenas de suscripciones, apps pensadas solo para escritorio en inglés y dependencia constante de internet. **Ballentine's Tavern** nació para eliminarlas:

| Principio | Qué significa en la práctica |
|---|---|
| **Sin fricción ni preparación** | Abre la web o la app, elige uno de los **12 mundos** o una de las **16 historias** y empieza en segundos: solo, en *Pass & Play*, online o proyectado en la tele del salón. |
| **BYOK y cero pagos** | Tu API Key de Google Gemini se guarda **únicamente en tu dispositivo** (jamás sube a Supabase, copias exportadas ni logs). Sin suscripciones, sin créditos: todos los dados especiales se ganan jugando. |
| **Offline-first y AMOLED real** | Negro puro `#000000` para pantallas OLED, **16 libro-juegos** jugables sin conexión, **voz neuronal en castellano (Piper)** que funciona en modo avión y caché local con IndexedDB. |
| **Software libre en castellano** | Construido desde cero en español (`GPL-3.0-only`), con fuentes accesibles (`Inter`, `Cormorant Garamond`, `Pirata One`, `OpenDyslexic`) y un catálogo abierto de historias `CC BY 4.0`. |

---

<a id="recorrido-visual-de-la-demo"></a>

## Recorrido visual de la demo

Todas las capturas están tomadas directamente sobre la [demo PWA en vivo](https://danix29.github.io/ballentines-tavern/).

### Lectura offline y Biblioteca de 16 historias

<table>
  <tr>
    <td width="30%" align="center" valign="top">
      <img src="docs/media/demo-story-mobile.webp" alt="Historia offline en modo Novela en móvil" width="100%" /><br />
      <sub><strong>Modo Novela en móvil</strong><br />Letra capitular, controles <em>Narrar</em> y <em>Marcar</em>, y decisiones al alcance del pulgar.</sub>
    </td>
    <td width="70%" align="center" valign="top">
      <img src="docs/media/demo-stories.webp" alt="Biblioteca con 3 packs offline y 16 historias" width="100%" /><br />
      <sub><strong>Biblioteca escalable</strong><br />4 historias integradas + catálogo oficial precargado (12 historias en 3 packs offline), búsqueda, filtros por mundo y fuentes externas <code>https://</code>.</sub>
    </td>
  </tr>
</table>

### Modo Proyectar para tele, portátil o proyector

<p align="center">
  <img src="docs/media/demo-projection.webp" alt="Modo Proyectar en pantalla grande 16:9" width="100%" /><br />
  <sub><strong>Pantalla grande (16:9)</strong> · Letra adaptable en 4 niveles (<code>A-</code> / <code>A+</code>), seguimiento palabra a palabra, atajos <code>F</code> / <code>Esc</code> / <code>1–9</code> y QR para que cada jugador decida desde su móvil.</sub>
</p>

### Mundos, creación guiada y dados 3D PBR

<table>
  <tr>
    <td width="70%" align="center" valign="top">
      <img src="docs/media/demo-worlds.webp" alt="Selector visual de los 12 mundos" width="100%" /><br />
      <sub><strong>12 mundos con atmósfera camaleónica</strong><br />Cada mundo adapta el color de acento, la luz tras tu personaje, los efectos de fondo y el paisaje sonoro sugerido.</sub>
    </td>
    <td width="30%" align="center" valign="top">
      <img src="docs/media/demo-creator-mobile.webp" alt="Creador de campaña en 4 tarjetas" width="100%" /><br />
      <sub><strong>Nueva campaña en 4 tarjetas</strong><br />Mundo y premisa, facciones editables (hasta 10), tono dual (5 ejes o 5 preguntas) y arranque.</sub>
    </td>
  </tr>
  <tr>
    <td width="70%" align="center" valign="top">
      <img src="docs/media/demo-dice3d.webp" alt="Mesa de dados 3D PBR con bandejita interactiva" width="100%" /><br />
      <sub><strong>Mesa de dados 3D con física real</strong><br />Obsidiana carmesí sobre Mesa de cartógrafo. Bandejita 3D interactiva en un único <code>WebGLRenderer</code>, agrupación automática <code>×N</code>, <code>d100</code>, modificadores y ventaja/desventaja.</sub>
    </td>
    <td width="30%" align="center" valign="top">
      <img src="docs/media/demo-dice-gallery.webp" alt="Vitrina de 12 sets de dados 3D" width="100%" /><br />
      <sub><strong>Vitrina de dados y mesas</strong><br />12 sets PBR y 9 mesas con arte propio; los especiales se desbloquean sacando críticos, resolviendo acertijos y cerrando capítulos.</sub>
    </td>
  </tr>
</table>

---

<a id="pilares-y-funcionalidades"></a>

## Pilares y funcionalidades

- **Director IA con Gemini (BYOK):** salidas JSON validadas con Zod + reparación automática, memoria en 3 capas, cascada de modelos con enfriamiento ante errores `429`/`503`/timeout, rotación entre varias claves locales y generación de portadas/retratos bajo demanda.
- **Sistemas de reglas intercambiables:** `d20 ligero narrativo` (`1d20 + rasgo`, ventaja/desventaja `2d20`), `PbtA 2d6` (`10+` / `7–9` / `6-`) y modo `narrativo` puro. Además incluye relojes de tensión, brújula moral, vínculos con PNJ y 27+ acertijos diarios.
- **Historias duales (Offline ↔ IA):** 16 libro-juegos en castellano listos para descargar por packs o importar (`.btstory.json`). En cualquier momento puedes pulsar *Continuar con el Director IA* y la app clona historial, banderas, inventario y personaje a una campaña viva sin perder la partida original.
- **Narrador de 3 capas + seguimiento palabra a palabra:** cadena automática *Gemini TTS → Piper neuronal offline → voz del dispositivo*. El ajuste *Seguir texto al narrar* resalta la palabra exacta en tiempo real sin re-renderizar el historial y pausa el auto-scroll 4 s si mueves la pantalla.
- **Multijugador Supabase y susurros privados:** modos *En Directo*, *Híbrido* (Presence para no esperar a ausentes), *Esperar a todos* (asíncrono) y *Pass & Play* local. Incluye acceso anónimo sin registro (con vinculación opcional a correo), *Turn Lock* atómico (`claim_ai_turn` / `release_ai_turn`) y RLS estricto para susurros privados al Director.
- **Modo Proyectar + *Mi mando (Anfitrión)*:** abre la partida en una tele o portátil con QR para *Jugadores* y un QR privado *Mi mando (Anfitrión)* protegido con un token efímero de 128 bits en `sessionStorage` (nunca se guarda en base de datos). Permite jugar tu personaje sin duplicar asiento, con confirmación real `reqId → hostAck` y botones remotos de *Resolver ronda*, *Forzar*, *Reintentar turno* y *Narrador*.
- **Dados 3D PBR y modo ahorro:** `Three.js` + `cannon-es` con un único `WebGLRenderer`, encuadre multi-dado automático (o panel estadístico con >6 dados), recetas PBR con relieve y `emissiveMap`, gestos/agitado y *Modo ahorro* (30 FPS, sin sombras ni `clearcoat`, texturas a la mitad).
- **Seguridad y copias cifradas:** exportación/importación de partidas con cifrado opcional AES-GCM (PBKDF2 en cliente) y exclusión estricta de API Keys y cachés pesadas de voz.

---

<a id="catalogo-interactivo"></a>

## Catálogo interactivo

Pulsa en cada bloque para desplegar las ilustraciones y detalles reales incluidos en el repositorio.

<details>
<summary><strong>Explorar los 12 mundos jugables</strong></summary>
<br />

<table>
  <tr>
    <td align="center" width="25%"><img src="public/art/worlds/fantasia-oscura.webp" width="160" alt="Orvandel" /><br /><strong>Orvandel</strong><br /><sub>Reino de Ceniza</sub></td>
    <td align="center" width="25%"><img src="public/art/worlds/taberna-medieval.webp" width="160" alt="La Posada del Cuervo" /><br /><strong>La Posada del Cuervo</strong><br /><sub>Intriga entre jarras</sub></td>
    <td align="center" width="25%"><img src="public/art/worlds/cyberpunk.webp" width="160" alt="Neón de Cobalto" /><br /><strong>Neón de Cobalto</strong><br /><sub>Lluvia ácida y memorias en venta</sub></td>
    <td align="center" width="25%"><img src="public/art/worlds/misterio-victoriano.webp" width="160" alt="Bruma Victoriana" /><br /><strong>Bruma Victoriana</strong><br /><sub>Crímenes que la niebla no quiere resolver</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="public/art/worlds/sci-fi.webp" width="160" alt="Espira Astral" /><br /><strong>Espira Astral</strong><br /><sub>Una nave que empieza a susurrar</sub></td>
    <td align="center"><img src="public/art/worlds/apocaliptico.webp" width="160" alt="Yermo de Sal" /><br /><strong>Yermo de Sal</strong><br /><sub>Agua, fe y traiciones</sub></td>
    <td align="center"><img src="public/art/worlds/archipielago-bruma.webp" width="160" alt="Archipiélago de la Bruma" /><br /><strong>Archipiélago de la Bruma</strong><br /><sub>Galeones fantasma y faros ciegos</sub></td>
    <td align="center"><img src="public/art/worlds/imperio-ceniza.webp" width="160" alt="Imperio de Ceniza" /><br /><strong>Imperio de Ceniza</strong><br /><sub>Lluvia gris y faroles carmesí</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="public/art/worlds/dunas-obsidiana.webp" width="160" alt="Dunas de Obsidiana" /><br /><strong>Dunas de Obsidiana</strong><br /><sub>Ruinas colosales y arena que recuerda</sub></td>
    <td align="center"><img src="public/art/worlds/feria-espejos.webp" width="160" alt="La Feria de los Espejos" /><br /><strong>La Feria de los Espejos</strong><br /><sub>Carpas sombrías y reflejos con hambre</sub></td>
    <td align="center"><img src="public/art/worlds/frontera-hierro.webp" width="160" alt="Frontera de Hierro" /><br /><strong>Frontera de Hierro</strong><br /><sub>Cañones, vías y reliquias que zumban</sub></td>
    <td align="center"><img src="public/art/worlds/abismo-abisal.webp" width="160" alt="Estación Abisal" /><br /><strong>Estación Abisal</strong><br /><sub>Ojos de buey frente a la fosa</sub></td>
  </tr>
</table>

</details>

<details>
<summary><strong>Explorar los 12 sets de dados 3D PBR y sus desbloqueos</strong></summary>
<br />

<table>
  <tr>
    <td align="center" width="25%"><img src="public/art/dice/obsidiana.webp" width="110" alt="Obsidiana AMOLED" /><br /><strong>Obsidiana AMOLED</strong><br /><sub>Básico (incluido)</sub></td>
    <td align="center" width="25%"><img src="public/art/dice/ambar.webp" width="110" alt="Ámbar Ballentine" /><br /><strong>Ámbar Ballentine</strong><br /><sub>Básico (incluido)</sub></td>
    <td align="center" width="25%"><img src="public/art/dice/hueso.webp" width="110" alt="Hueso Antiguo" /><br /><strong>Hueso Antiguo</strong><br /><sub>Básico (incluido)</sub></td>
    <td align="center" width="25%"><img src="public/art/dice/escarcha.webp" width="110" alt="Escarcha" /><br /><strong>Escarcha</strong><br /><sub>Saca un 20 natural</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="public/art/dice/espectro.webp" width="110" alt="Espectro" /><br /><strong>Espectro</strong><br /><sub>Resuelve 3 acertijos</sub></td>
    <td align="center"><img src="public/art/dice/bronce.webp" width="110" alt="Bronce Rúnico" /><br /><strong>Bronce Rúnico</strong><br /><sub>Cierra un capítulo</sub></td>
    <td align="center"><img src="public/art/dice/hueso-dorado.webp" width="110" alt="Hueso dorado" /><br /><strong>Hueso dorado</strong><br /><sub>Cierra 2 capítulos</sub></td>
    <td align="center"><img src="public/art/dice/jade-imperial.webp" width="110" alt="Jade imperial" /><br /><strong>Jade imperial</strong><br /><sub>Resuelve 5 acertijos</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="public/art/dice/hielo-abisal.webp" width="110" alt="Hielo abisal" /><br /><strong>Hielo abisal</strong><br /><sub>Saca 2 veces un 20 natural</sub></td>
    <td align="center"><img src="public/art/dice/obsidiana-carmesi.webp" width="110" alt="Obsidiana carmesí" /><br /><strong>Obsidiana carmesí</strong><br /><sub>Saca 3 veces un 20 natural</sub></td>
    <td align="center"><img src="public/art/dice/laton-relojero.webp" width="110" alt="Latón relojero" /><br /><strong>Latón relojero</strong><br /><sub>Cierra 3 capítulos</sub></td>
    <td align="center"><img src="public/art/dice/nebulosa-astral.webp" width="110" alt="Nebulosa astral" /><br /><strong>Nebulosa astral</strong><br /><sub>Resuelve 8 acertijos</sub></td>
  </tr>
</table>

</details>

<details>
<summary><strong>Explorar las 9 mesas de tiro con relieve y acabados</strong></summary>
<br />

<table>
  <tr>
    <td align="center" width="33%"><img src="public/art/tables/terciopelo.webp" width="210" alt="Terciopelo negro" /><br /><strong>Terciopelo negro</strong></td>
    <td align="center" width="33%"><img src="public/art/tables/madera.webp" width="210" alt="Madera de taberna" /><br /><strong>Madera de taberna</strong></td>
    <td align="center" width="33%"><img src="public/art/tables/piedra.webp" width="210" alt="Piedra rúnica" /><br /><strong>Piedra rúnica</strong></td>
  </tr>
  <tr>
    <td align="center"><img src="public/art/tables/neon.webp" width="210" alt="Rejilla fría" /><br /><strong>Rejilla fría</strong></td>
    <td align="center"><img src="public/art/tables/mesa-cartografo.webp" width="210" alt="Mesa de cartógrafo" /><br /><strong>Mesa de cartógrafo</strong></td>
    <td align="center"><img src="public/art/tables/altar-obsidiana.webp" width="210" alt="Altar de obsidiana" /><br /><strong>Altar de obsidiana</strong></td>
  </tr>
  <tr>
    <td align="center"><img src="public/art/tables/cubierta-galeon.webp" width="210" alt="Cubierta de galeón" /><br /><strong>Cubierta de galeón</strong></td>
    <td align="center"><img src="public/art/tables/tatami-laca.webp" width="210" alt="Tatami de laca" /><br /><strong>Tatami de laca</strong></td>
    <td align="center"><img src="public/art/tables/consola-neon.webp" width="210" alt="Consola neón" /><br /><strong>Consola neón</strong></td>
  </tr>
</table>

</details>

<details>
<summary><strong>Temas visuales (6 + Personalizado) y 10 paisajes sonoros Web Audio</strong></summary>
<br />

| Temas visuales | Paisajes sonoros sintetizados (sin archivos externos) |
|---|---|
| `AMOLED Puro` (por defecto, `#000000`) | Lluvia en la taberna |
| `AMOLED Taberna Dorada` | Chimenea |
| `AMOLED Neón` | Bosque nocturno |
| `Pergamino de Taberna` | Tensión |
| `Bosque Nocturno` | Lluvia neón |
| `Claro Minimalista` | Tormenta de nieve |
| `Personalizado` (acento, contraste y borde propios) | Alta mar · Cripta y campanas · Deriva orbital · Yermo de sal |

</details>

---

<a id="como-usar"></a>

## Cómo usar Ballentine's Tavern

<details open>
<summary><strong>1. Jugar al instante sin instalar nada (Web / PWA)</strong></summary>
<br />

Abre **[danix29.github.io/ballentines-tavern](https://danix29.github.io/ballentines-tavern/)** en cualquier navegador moderno:

- **iPhone / iPad (Safari):** icono *Compartir* → *Añadir a pantalla de inicio*.
- **Android (Chrome):** menú `⋮` → *Instalar aplicación* o *Añadir a pantalla de inicio*.
- **Windows / Mac (Chrome / Edge):** icono de instalación en la barra de direcciones.

Una vez cargada, la app guarda los recursos y las 4 historias base en caché para abrir incluso sin conexión.
</details>

<details>
<summary><strong>2. Instalar el APK en Android (con actualizaciones OTA sin cable)</strong></summary>
<br />

1. Descarga `app-debug.apk` desde la última release Android: **[Última release (Android APK / OTA)](https://github.com/Danix29/ballentines-tavern/releases/latest)**.
2. Instálalo en tu móvil Android (permitiendo instalar desde el navegador o explorador de archivos).
3. Para futuras versiones web, no hace falta reinstalar el APK: ve a **Cuenta → Configuración → Actualizaciones → Buscar → Descargar → Reiniciar y aplicar**.
</details>

<details>
<summary><strong>3. Configurar tu API Key gratuita de Google Gemini (opcional — solo Director IA)</strong></summary>
<br />

Las **16 historias offline**, la **mesa de dados 3D** y los **acertijos diarios** funcionan sin ninguna clave. Solo necesitas una clave de Gemini si quieres jugar campañas libres con el Director IA o usar la voz expresiva de Gemini:

1. Entra en [Google AI Studio (`aistudio.google.com`)](https://aistudio.google.com/) y crea una API Key.
2. En la app, abre **Cuenta → Configuración → Claves de Gemini**.
3. Pega tu clave (puedes añadir varias para rotación automática ante límites de cuota) y púlsala para probarla.
4. La clave **nunca sale de tu dispositivo**: se almacena localmente y no se sube a Supabase ni se incluye en las copias de seguridad.
</details>

<details>
<summary><strong>4. Jugar en el salón con TV o proyector (Modo Proyectar + Mi mando)</strong></summary>
<br />

1. Abre una partida o historia en el ordenador conectado a la tele o proyector.
2. Pulsa **Proyectar** (ajusta la letra con `A-` / `A+` y activa pantalla completa con `F`).
3. Cambia abajo a **Cada jugador en su móvil** → **Abrir mesa para móviles** y abre el **QR de mesa**:
   - Pestaña **Jugadores:** tus amigos escanean y deciden desde su móvil sin instalar nada.
   - Pestaña **Mi mando (Anfitrión):** escanea tú para jugar tu propio personaje sin duplicar asiento y controlar la mesa (*Resolver ronda*, *Forzar*, *Reintentar turno*, *Narrador*).
4. El mando del anfitrión confirma cada envío en tiempo real (`reqId → hostAck`). Si cierras y reabres la pestaña del ordenador, bastará con volver a escanear el QR *Mi mando*.
</details>

<details>
<summary><strong>5. Activar el narrador neuronal sin conexión (modo avión)</strong></summary>
<br />

1. Ve a **Cuenta → Configuración → Narrador (voz)**.
2. En el bloque **Voz sin conexión**, descarga una de las dos voces en castellano:
   - **Voz rápida (ligera)** (`es_ES-carlfm-x_low`, ~28 MB) — recomendada para móviles.
   - **Voz natural (alta calidad)** (`es_ES-davefx-medium`, ~63 MB) — ideal para ordenador o móviles potentes.
   *(La primera descarga incluye el motor local de síntesis; todo se verifica con SHA-256 y se guarda aparte del caché de la PWA.)*
3. Activa **Seguir texto al narrar** para iluminar cada palabra mientras se escucha.
</details>

---

<a id="arquitectura-y-stack"></a>

## Arquitectura y stack

```mermaid
flowchart LR
  UI["UI React 19 + Tailwind<br/>(PWA / Capacitor 9 Android)"] --> CORE["Núcleo puro (src/core/)<br/>Zod · Reglas · Tono · Memoria · hostControl"]
  CORE --> IA["Director IA (BYOK)<br/>API REST + cascada"]
  CORE --> TTS["Narrador 3 capas<br/>Gemini TTS · Piper WASM · Nativo"]
  CORE --> DICE["Dados 3D PBR<br/>Three.js + cannon-es (1 WebGLRenderer)"]
  CORE --> DB["Persistencia local<br/>Dexie (IndexedDB) + AES-GCM"]
  UI -. "Opcional" .-> SB["Supabase<br/>Auth · Realtime · Presence · RLS"]
  UI -. "Actualizaciones" .-> GH["GitHub Releases + Pages<br/>OTA (Capgo) · PWA"]
  UI -. "Biblioteca" .-> ST["ballentines-stories<br/>Catálogo CC BY 4.0"]
```

- **Frontend:** React 19, TypeScript 6, Vite 8, Tailwind CSS 3, Zustand, Zod 4, Dexie 4.
- **Móvil y distribución:** Capacitor 9 (Android), `@capgo/capacitor-updater` (OTA), Service Worker PWA (GitHub Pages).
- **3D, audio y voz:** Three.js 0.187, `cannon-es`, Web Audio API, `onnxruntime-web` (monohilo), `@diffusionstudio/piper-wasm`, `@capacitor-community/text-to-speech`, `@capacitor-community/speech-recognition`.
- **IA y multijugador:** API REST de Gemini (sin SDK), Supabase (PostgreSQL + RLS + Realtime + Presence), `qrcode`.

---

<a id="desarrollo"></a>

## Desarrollo y documentación

<details>
<summary><strong>Ejecutar en local, validar y compilar</strong></summary>
<br />

Requiere **Node 24+** (y JDK 21 + Android Studio si compilas el APK en local).

```bash
npm install
cp .env.example .env          # opcional: rellena VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY
npm run dev                   # servidor Vite en local
npm run typecheck             # tsc --noEmit
npm run lint                  # eslint src tests
npm test                      # 494 tests con Vitest
npm run stories:validate      # valida los cartuchos de public/stories/
npm run build                 # compilación de producción -> dist/
```

Sin variables de Supabase la app arranca y funciona por completo en modo solitario, historias offline, dados 3D, acertijos y *Pass & Play*.
</details>

<details>
<summary><strong>Android y actualizaciones OTA</strong></summary>
<br />

```bash
npm run android:sync && npm run android:open
```

- **APK en la nube:** workflow [`.github/workflows/android-apk.yml`](.github/workflows/android-apk.yml) (usa `ANDROID_DEBUG_KEYSTORE_B64` para mantener firma estable y actualizar encima sin perder datos locales).
- **Publicar una OTA + PWA:**
  1. Actualiza la versión en `package.json`, `package-lock.json` y `src/core/changelog.ts`.
  2. Haz commit y publica el tag `git tag ota-vX.Y.Z && git push origin ota-vX.Y.Z`.
  3. GitHub Actions publica `dist.zip` + `version.json` en Releases y despliega la PWA en GitHub Pages.
</details>

<details>
<summary><strong>Documentación técnica (`docs/`)</strong></summary>
<br />

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — arquitectura general y módulos.
- [`docs/STATE_CONTRACT.md`](docs/STATE_CONTRACT.md) — contrato de estado y esquemas.
- [`docs/SUPABASE_SETUP.md`](docs/SUPABASE_SETUP.md) — configuración de Supabase y `supabase/schema.sql`.
- [`docs/ROADMAP_100.md`](docs/ROADMAP_100.md) — seguimiento de las 100 funcionalidades.
- [`docs/ANTIGRAVITY_AUDIT_GUIDE.md`](docs/ANTIGRAVITY_AUDIT_GUIDE.md) — guía de auditoría técnica.
</details>

---

<a id="licencia-y-creditos"></a>

## Licencia y créditos

- **Código fuente:** software libre bajo **[GNU GPL v3.0](LICENSE)** (`GPL-3.0-only`).
- **Terceros y voces:** atribuciones detalladas de `espeak-ng` (GPL-3.0), `@diffusionstudio/piper-wasm`, `onnxruntime-web` (MIT), voces Piper en castellano (CC0 / Dominio público), Three.js, `cannon-es` y tipografías SIL OFL 1.1 en **[`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md)**.
- **Historias originales:** incluidas en `public/stories/` y en [`Danix29/ballentines-stories`](https://github.com/Danix29/ballentines-stories), publicadas bajo **CC BY 4.0**.
