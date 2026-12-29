<div align="center">

[![Español](https://img.shields.io/badge/Idioma-Espa%C3%B1ol-161616?style=flat-square)](README.md) [![English](https://img.shields.io/badge/Language-English-D98C42?style=flat-square&labelColor=161616)](README.en.md)

</div>

<div align="center">

<img src="public/icons/icon-192.png" alt="Ballentine's Tavern" width="96" />

<h1>Ballentine's Tavern</h1>

<p><strong>Spanish-first narrative RPG platform for solo, tabletop, or big-screen play.</strong><br />
Bring-your-own-key AI Game Master, 16 offline gamebooks, 3D PBR dice, offline neural voice, and real-time multiplayer.</p>

<p>
  <a href="https://danix29.github.io/ballentines-tavern/"><img src="https://img.shields.io/badge/TRY_WEB_DEMO_(PWA)-d98c42?style=for-the-badge&logo=googlechrome&logoColor=000000" alt="Try Web Demo (PWA)" /></a>
  <a href="https://github.com/Danix29/ballentines-tavern/releases/latest"><img src="https://img.shields.io/badge/DOWNLOAD_APK_(LATEST)-1a1a1f?style=for-the-badge&logo=android&logoColor=a4c639" alt="Download latest Android APK" /></a>
  <a href="https://github.com/Danix29/ballentines-stories"><img src="https://img.shields.io/badge/STORY_CATALOG-1a1a1f?style=for-the-badge&logo=bookstack&logoColor=f0d290" alt="Story Catalog" /></a>
</p>

<p>
  <a href="https://github.com/Danix29/ballentines-tavern/releases/latest"><img src="https://img.shields.io/github/v/release/Danix29/ballentines-tavern?label=release&color=d98c42&style=flat-square" alt="Latest release" /></a>
  <a href="https://github.com/Danix29/ballentines-tavern/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/Danix29/ballentines-tavern/ci.yml?branch=main&style=flat-square&label=CI" alt="CI status" /></a>
  <img src="https://img.shields.io/badge/tests-494_passed-5adc8c?style=flat-square" alt="494 tests passed" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0--only-e0a03c?style=flat-square" alt="License GPL-3.0-only" /></a>
  <img src="https://img.shields.io/badge/AMOLED-%23000000-000000?style=flat-square&labelColor=18181b" alt="AMOLED #000000" />
</p>

<p>
  <a href="#why-ballentines-tavern">Why it exists</a> ·
  <a href="#visual-tour">Demo</a> ·
  <a href="#key-pillars--features">Features</a> ·
  <a href="#interactive-catalog">Catalog</a> ·
  <a href="#how-to-play">How to play</a> ·
  <a href="#architecture--stack">Architecture</a> ·
  <a href="#development--docs">Development</a> ·
  <a href="#license--credits">License</a>
</p>

<br />

<a href="https://danix29.github.io/ballentines-tavern/">
  <img src="docs/media/hero-showcase.webp" alt="Ballentine's Tavern in Projection mode (desktop) and mobile (offline reader and 3D dice showcase)" width="100%" />
</a>

<sub>Real captures from the <a href="https://danix29.github.io/ballentines-tavern/">public live demo</a> · No mandatory signup · Zero ads · Zero microtransactions</sub>

</div>

> [!NOTE]
> The application UI and the 16 bundled/official gamebooks are written in **Spanish**. All offline stories, 3D dice, and daily riddles work with **no account and no API key**.

---

## Why Ballentine's Tavern?

Organizing a tabletop RPG night usually runs into four walls: heavy prep time, subscription-locked platforms, desktop-only English tooling, and constant internet requirements. **Ballentine's Tavern** removes them:

| Principle | What it means in practice |
|---|---|
| **Zero friction & zero prep** | Open the web app or APK, pick one of **12 worlds** or **16 stories**, and start playing in seconds: solo, *Pass & Play*, online, or projected on a living-room TV. |
| **BYOK & €0 forever** | Your Google Gemini API key stays **strictly on your device** (never sent to Supabase, backups, or logs). No subscriptions or credits—unlock every dice set by playing. |
| **Offline-first & pure AMOLED** | True `#000000` OLED dark theme, **16 offline gamebooks**, **offline neural Spanish TTS (Piper)** that works in airplane mode, and local IndexedDB persistence. |
| **Free software (`GPL-3.0-only`)** | Built from scratch with accessible typography (`Inter`, `Cormorant Garamond`, `Pirata One`, `OpenDyslexic`) and an open `CC BY 4.0` story catalog. |

---

## Visual tour

All screenshots come directly from the [live PWA demo](https://danix29.github.io/ballentines-tavern/).

### Offline reader & 16-story library

<table>
  <tr>
    <td width="30%" align="center" valign="top">
      <img src="docs/media/demo-story-mobile.webp" alt="Offline story reader in mobile Novel mode" width="100%" /><br />
      <sub><strong>Mobile Novel Mode</strong><br />Drop caps, <em>Narrate</em> &amp; <em>Bookmark</em> controls, and thumb-friendly choices.</sub>
    </td>
    <td width="70%" align="center" valign="top">
      <img src="docs/media/demo-stories.webp" alt="Story library with 3 offline packs and 16 stories" width="100%" /><br />
      <sub><strong>Scalable Library</strong><br />4 built-in stories + official preloaded catalog (12 stories across 3 offline packs), search, world filters, and external <code>https://</code> feeds.</sub>
    </td>
  </tr>
</table>

### Projection mode for TV, laptop, or projector

<p align="center">
  <img src="docs/media/demo-projection.webp" alt="Projection mode on a 16:9 big screen" width="100%" /><br />
  <sub><strong>Big Screen (16:9)</strong> · 4 font-size levels (<code>A-</code> / <code>A+</code>), word-by-word highlight tracking, <code>F</code> / <code>Esc</code> / <code>1–9</code> shortcuts, and QR codes for phone controllers.</sub>
</p>

### Worlds, guided creator & 3D PBR dice

<table>
  <tr>
    <td width="70%" align="center" valign="top">
      <img src="docs/media/demo-worlds.webp" alt="Visual selector with 12 playable worlds" width="100%" /><br />
      <sub><strong>12 Chameleon Worlds</strong><br />Each world shifts accent colors, character backlighting, ambient effects, and recommended soundscapes.</sub>
    </td>
    <td width="30%" align="center" valign="top">
      <img src="docs/media/demo-creator-mobile.webp" alt="4-card campaign creator on mobile" width="100%" /><br />
      <sub><strong>4-Card Campaign Creator</strong><br />World &amp; premise, editable factions (up to 10), dual tone (5 axes or 5 questions), and launch.</sub>
    </td>
  </tr>
  <tr>
    <td width="70%" align="center" valign="top">
      <img src="docs/media/demo-dice3d.webp" alt="3D PBR dice tray with physics" width="100%" /><br />
      <sub><strong>3D Physics Dice Tray</strong><br />Crimson Obsidian on Cartographer's Table. Interactive tray on a single <code>WebGLRenderer</code> with <code>×N</code> grouping, <code>d100</code>, modifiers, and advantage/disadvantage.</sub>
    </td>
    <td width="30%" align="center" valign="top">
      <img src="docs/media/demo-dice-gallery.webp" alt="3D dice gallery showcasing 12 PBR sets" width="100%" /><br />
      <sub><strong>Dice &amp; Table Showcase</strong><br />12 PBR sets and 9 textured tables unlocked by rolling crits, solving riddles, and completing chapters.</sub>
    </td>
  </tr>
</table>

---

## Key pillars & features

- **BYOK AI Director (Gemini):** Zod-validated JSON outputs with automatic repair, 3-layer long-term memory, quota-aware model fallback (`429`/`503`/timeout cooldown), multi-key rotation, and on-demand cover/portrait generation.
- **Swappable rulesets:** lightweight narrative `d20` (`1d20 + trait`, `2d20` adv/disadv), `PbtA 2d6` (`10+` / `7–9` / `6-`), or pure `narrative` mode—plus tension clocks, moral compass, NPC bonds, and 27+ daily riddles.
- **Dual stories (Offline ↔ AI):** 16 branching gamebooks available as offline packs or `.btstory.json` imports. Tap *Continue with AI Director* at any time to fork history, flags, inventory, and character into a live AI campaign without altering the original save.
- **3-tier narrator + word-by-word tracking:** automatic fallback chain *Gemini TTS → offline neural Piper → native device speech*, highlighting each spoken word without re-rendering message history and pausing auto-scroll when the user scrolls manually.
- **Supabase multiplayer & private whispers:** *Live*, *Hybrid* (Presence-aware), *Async*, and local *Pass & Play* modes with anonymous sign-in, atomic *Turn Lock* (`claim_ai_turn` / `release_ai_turn`), and strict RLS for private GM whispers.
- **Projection mode + *Host Remote*:** displays a QR code for *Players* and a private *Host Remote* QR backed by an ephemeral 128-bit `sessionStorage` token (never stored in the DB) with `reqId → hostAck` confirmation for remote round resolution, forcing, retries, and narration controls.
- **3D PBR dice & battery-saver mode:** `Three.js` + `cannon-es` inside a single `WebGLRenderer`, auto-framing for multi-dice rolls (statistical view above 6 dice), bump/`emissiveMap` PBR materials, shake-to-roll, and 30 FPS *Battery Saver*.
- **AES-GCM encrypted backups:** optional client-side PBKDF2 + AES-GCM export/import excluding API keys and heavy voice caches.

---

## Interactive catalog

Expand any section below to browse the actual illustrations and assets shipped inside the repository.

<details>
<summary><strong>Explore the 12 playable worlds</strong></summary>
<br />

<table>
  <tr>
    <td align="center" width="25%"><img src="public/art/worlds/fantasia-oscura.webp" width="160" alt="Orvandel" /><br /><strong>Orvandel</strong><br /><sub>Realm of Ash</sub></td>
    <td align="center" width="25%"><img src="public/art/worlds/taberna-medieval.webp" width="160" alt="The Raven Inn" /><br /><strong>La Posada del Cuervo</strong><br /><sub>Intrigue over tankards</sub></td>
    <td align="center" width="25%"><img src="public/art/worlds/cyberpunk.webp" width="160" alt="Cobalt Neon" /><br /><strong>Neón de Cobalto</strong><br /><sub>Acid rain &amp; memories for sale</sub></td>
    <td align="center" width="25%"><img src="public/art/worlds/misterio-victoriano.webp" width="160" alt="Victorian Mist" /><br /><strong>Bruma Victoriana</strong><br /><sub>Crimes hidden in the fog</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="public/art/worlds/sci-fi.webp" width="160" alt="Astral Spire" /><br /><strong>Espira Astral</strong><br /><sub>A ship starting to whisper</sub></td>
    <td align="center"><img src="public/art/worlds/apocaliptico.webp" width="160" alt="Salt Wasteland" /><br /><strong>Yermo de Sal</strong><br /><sub>Water, faith &amp; betrayal</sub></td>
    <td align="center"><img src="public/art/worlds/archipielago-bruma.webp" width="160" alt="Mist Archipelago" /><br /><strong>Archipiélago de la Bruma</strong><br /><sub>Ghost galleons &amp; blind lighthouses</sub></td>
    <td align="center"><img src="public/art/worlds/imperio-ceniza.webp" width="160" alt="Ash Empire" /><br /><strong>Imperio de Ceniza</strong><br /><sub>Grey rain &amp; crimson lanterns</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="public/art/worlds/dunas-obsidiana.webp" width="160" alt="Obsidian Dunes" /><br /><strong>Dunas de Obsidiana</strong><br /><sub>Colossal ruins &amp; memory sand</sub></td>
    <td align="center"><img src="public/art/worlds/feria-espejos.webp" width="160" alt="Mirror Fair" /><br /><strong>La Feria de los Espejos</strong><br /><sub>Shadow tents &amp; hungry reflections</sub></td>
    <td align="center"><img src="public/art/worlds/frontera-hierro.webp" width="160" alt="Iron Frontier" /><br /><strong>Frontera de Hierro</strong><br /><sub>Canyons, rails &amp; humming relics</sub></td>
    <td align="center"><img src="public/art/worlds/abismo-abisal.webp" width="160" alt="Abyssal Station" /><br /><strong>Estación Abisal</strong><br /><sub>Portholes facing the trench</sub></td>
  </tr>
</table>

</details>

<details>
<summary><strong>Explore the 12 3D PBR dice sets &amp; unlocks</strong></summary>
<br />

<table>
  <tr>
    <td align="center" width="25%"><img src="public/art/dice/obsidiana.webp" width="110" alt="AMOLED Obsidian" /><br /><strong>Obsidiana AMOLED</strong><br /><sub>Starter (included)</sub></td>
    <td align="center" width="25%"><img src="public/art/dice/ambar.webp" width="110" alt="Ballentine Amber" /><br /><strong>Ámbar Ballentine</strong><br /><sub>Starter (included)</sub></td>
    <td align="center" width="25%"><img src="public/art/dice/hueso.webp" width="110" alt="Ancient Bone" /><br /><strong>Hueso Antiguo</strong><br /><sub>Starter (included)</sub></td>
    <td align="center" width="25%"><img src="public/art/dice/escarcha.webp" width="110" alt="Frost" /><br /><strong>Escarcha</strong><br /><sub>Roll a natural 20</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="public/art/dice/espectro.webp" width="110" alt="Wraith" /><br /><strong>Espectro</strong><br /><sub>Solve 3 riddles</sub></td>
    <td align="center"><img src="public/art/dice/bronce.webp" width="110" alt="Runic Bronze" /><br /><strong>Bronce Rúnico</strong><br /><sub>Finish 1 chapter</sub></td>
    <td align="center"><img src="public/art/dice/hueso-dorado.webp" width="110" alt="Gilded Bone" /><br /><strong>Hueso dorado</strong><br /><sub>Finish 2 chapters</sub></td>
    <td align="center"><img src="public/art/dice/jade-imperial.webp" width="110" alt="Imperial Jade" /><br /><strong>Jade imperial</strong><br /><sub>Solve 5 riddles</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="public/art/dice/hielo-abisal.webp" width="110" alt="Abyssal Ice" /><br /><strong>Hielo abisal</strong><br /><sub>Roll two natural 20s</sub></td>
    <td align="center"><img src="public/art/dice/obsidiana-carmesi.webp" width="110" alt="Crimson Obsidian" /><br /><strong>Obsidiana carmesí</strong><br /><sub>Roll three natural 20s</sub></td>
    <td align="center"><img src="public/art/dice/laton-relojero.webp" width="110" alt="Clockwork Brass" /><br /><strong>Latón relojero</strong><br /><sub>Finish 3 chapters</sub></td>
    <td align="center"><img src="public/art/dice/nebulosa-astral.webp" width="110" alt="Astral Nebula" /><br /><strong>Nebulosa astral</strong><br /><sub>Solve 8 riddles</sub></td>
  </tr>
</table>

</details>

<details>
<summary><strong>Explore the 9 textured rolling tables</strong></summary>
<br />

<table>
  <tr>
    <td align="center" width="33%"><img src="public/art/tables/terciopelo.webp" width="210" alt="Black Velvet" /><br /><strong>Black Velvet</strong></td>
    <td align="center" width="33%"><img src="public/art/tables/madera.webp" width="210" alt="Tavern Wood" /><br /><strong>Tavern Wood</strong></td>
    <td align="center" width="33%"><img src="public/art/tables/piedra.webp" width="210" alt="Runic Stone" /><br /><strong>Runic Stone</strong></td>
  </tr>
  <tr>
    <td align="center"><img src="public/art/tables/neon.webp" width="210" alt="Cold Grid" /><br /><strong>Cold Grid</strong></td>
    <td align="center"><img src="public/art/tables/mesa-cartografo.webp" width="210" alt="Cartographer's Table" /><br /><strong>Cartographer's Table</strong></td>
    <td align="center"><img src="public/art/tables/altar-obsidiana.webp" width="210" alt="Obsidian Altar" /><br /><strong>Obsidian Altar</strong></td>
  </tr>
  <tr>
    <td align="center"><img src="public/art/tables/cubierta-galeon.webp" width="210" alt="Galleon Deck" /><br /><strong>Galleon Deck</strong></td>
    <td align="center"><img src="public/art/tables/tatami-laca.webp" width="210" alt="Lacquer Tatami" /><br /><strong>Lacquer Tatami</strong></td>
    <td align="center"><img src="public/art/tables/consola-neon.webp" width="210" alt="Neon Console" /><br /><strong>Neon Console</strong></td>
  </tr>
</table>

</details>

<details>
<summary><strong>Visual themes (6 + Custom) &amp; 10 Web Audio soundscapes</strong></summary>
<br />

| Visual themes | Synthesized soundscapes (zero external files) |
|---|---|
| `AMOLED Pure` (default, `#000000`) | Tavern rain |
| `AMOLED Golden Tavern` | Fireplace |
| `AMOLED Neon` | Night forest |
| `Tavern Parchment` | Tension |
| `Night Forest` | Neon rain |
| `Minimal Light` | Snowstorm |
| `Custom` (user accent, contrast & border) | High seas · Crypt & bells · Orbital drift · Salt wasteland |

</details>

---

## How to play

<details open>
<summary><strong>1. Instant Web / PWA (no install required)</strong></summary>
<br />

Open **[danix29.github.io/ballentines-tavern](https://danix29.github.io/ballentines-tavern/)** in any modern browser. Install it to your home screen via *Share → Add to Home Screen* (iOS Safari) or the browser install prompt (Chrome/Edge). Once loaded, resources and the 4 core stories are cached for offline play.
</details>

<details>
<summary><strong>2. Android APK (with wireless OTA updates)</strong></summary>
<br />

Download the latest APK from **[GitHub Releases](https://github.com/Danix29/ballentines-tavern/releases/latest)**. Future web updates arrive wirelessly under *Account → Settings → Updates* without reinstalling the APK.
</details>

<details>
<summary><strong>3. Optional BYOK Google Gemini key (AI Director only)</strong></summary>
<br />

Create a key in [Google AI Studio](https://aistudio.google.com/) and paste it under *Account → Settings → Gemini Keys* (multiple keys rotate automatically on quota limits). Keys remain strictly local and are excluded from Supabase and backups.
</details>

<details>
<summary><strong>4. Living-room TV Projection + Host Remote</strong></summary>
<br />

Open a session on the PC connected to a TV/projector, press **Project** (`A-`/`A+` font size, `F` fullscreen), and switch to **Each player on mobile → Open table for phones**. Share the *Players* QR with friends and scan *Host Remote* yourself to control your character without duplicating your seat.
</details>

<details>
<summary><strong>5. Offline neural voice (Piper TTS)</strong></summary>
<br />

In *Account → Settings → Narrator (voice)*, download either `es_ES-carlfm-x_low` (~28 MB, fast) or `es_ES-davefx-medium` (~63 MB, natural). Downloads are SHA-256 verified and stored outside the PWA cache. Enable *Follow text while narrating* for real-time word highlighting.
</details>

---

## Architecture & stack

```mermaid
flowchart LR
  UI["React 19 + Tailwind UI<br/>(PWA / Capacitor 9 Android)"] --> CORE["Pure Core (src/core/)<br/>Zod · Rules · Tone · Memory · hostControl"]
  CORE --> IA["AI Director (BYOK)<br/>REST API + fallback cascade"]
  CORE --> TTS["3-Tier Narrator<br/>Gemini TTS · Piper WASM · Native"]
  CORE --> DICE["3D PBR Dice<br/>Three.js + cannon-es (1 WebGLRenderer)"]
  CORE --> DB["Local Persistence<br/>Dexie (IndexedDB) + AES-GCM"]
  UI -. "Optional" .-> SB["Supabase<br/>Auth · Realtime · Presence · RLS"]
  UI -. "Updates" .-> GH["GitHub Releases + Pages<br/>OTA (Capgo) · PWA"]
  UI -. "Library" .-> ST["ballentines-stories<br/>CC BY 4.0 Catalog"]
```

- **Frontend:** React 19, TypeScript 6, Vite 8, Tailwind CSS 3, Zustand, Zod 4, Dexie 4.
- **Mobile & delivery:** Capacitor 9 (Android), `@capgo/capacitor-updater` (OTA), Service Worker PWA (GitHub Pages).
- **3D, audio & voice:** Three.js 0.187, `cannon-es`, Web Audio API, `onnxruntime-web`, `@diffusionstudio/piper-wasm`, native TTS/STT plugins.
- **AI & multiplayer:** Gemini REST API (no SDK), Supabase (PostgreSQL + RLS + Realtime + Presence), `qrcode`.

---

## Development & docs

<details>
<summary><strong>Local setup, checks & build commands (Node 24+)</strong></summary>
<br />

```bash
npm install
cp .env.example .env          # optional: VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY
npm run dev                   # local Vite dev server
npm run typecheck             # tsc --noEmit
npm run lint                  # eslint src tests
npm test                      # 494 Vitest tests
npm run stories:validate      # validate cartridges in public/stories/
npm run build                 # production build -> dist/
```

Without Supabase environment variables, the app boots cleanly in solo mode, offline stories, 3D dice, riddles, and *Pass & Play*.

**Technical docs (in Spanish):** [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) · [`docs/STATE_CONTRACT.md`](docs/STATE_CONTRACT.md) · [`docs/SUPABASE_SETUP.md`](docs/SUPABASE_SETUP.md) · [`docs/ROADMAP_100.md`](docs/ROADMAP_100.md) · [`docs/ANTIGRAVITY_AUDIT_GUIDE.md`](docs/ANTIGRAVITY_AUDIT_GUIDE.md)

</details>

---

## License & credits

- **Source code:** free software under **[GNU GPL v3.0](LICENSE)** (`GPL-3.0-only`).
- **Third-party attributions & voices:** detailed notices for `espeak-ng` (GPL-3.0), `@diffusionstudio/piper-wasm`, `onnxruntime-web` (MIT), Spanish Piper voices (CC0 / Public Domain), Three.js, `cannon-es`, and SIL OFL 1.1 fonts in **[`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md)**.
- **Original stories:** bundled under `public/stories/` and mirrored in [`Danix29/ballentines-stories`](https://github.com/Danix29/ballentines-stories) under **CC BY 4.0**.
