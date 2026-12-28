<p align="center"><a href="README.md">🇪🇸 Español</a> · 🇬🇧 <b>English</b></p>

<div align="center">

<img src="public/icons/icon-192.png" alt="Ballentine's Tavern" width="96" />

<h1>Ballentine's Tavern</h1>

<p><strong>Spanish-first narrative RPG & interactive fiction platform for solo, tabletop, or big-screen play.</strong><br />
Bring-your-own-key AI Game Master (Gemini), offline gamebooks, 3D PBR dice, offline neural TTS voice, Supabase multiplayer, and Projection mode.</p>

<p>
  <a href="https://danix29.github.io/ballentines-tavern/"><img src="https://img.shields.io/badge/TRY_WEB_DEMO_(PWA)-d98c42?style=for-the-badge" alt="Try Web Demo (PWA)" /></a>
  <a href="https://github.com/Danix29/ballentines-tavern/releases/latest"><img src="https://img.shields.io/badge/DOWNLOAD_APK_(LATEST)-1a1a1f?style=for-the-badge&logo=android&logoColor=3DDC84" alt="Download latest APK" /></a>
</p>

<p>
  <a href="https://github.com/Danix29/ballentines-tavern/releases/latest"><img src="https://img.shields.io/github/v/release/Danix29/ballentines-tavern?label=release&color=d98c42&style=flat-square" alt="Latest release" /></a>
  <a href="https://github.com/Danix29/ballentines-tavern/actions"><img src="https://img.shields.io/badge/Web-GitHub_Pages-1a1a1f?style=flat-square&logo=githubpages&logoColor=white" alt="GitHub Pages" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0--only-e0a03c?style=flat-square" alt="GPL-3.0-only" /></a>
  <img src="https://img.shields.io/badge/TypeScript-React_PWA-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript React" />
  <img src="https://img.shields.io/badge/Three.js-3D_PBR_Dice-000000?style=flat-square&logo=threedotjs&logoColor=white" alt="Three.js" />
</p>

<img src="docs/media/hero-showcase.webp" alt="Ballentine's Tavern showcase" width="100%" />

</div>

---

## Visual tour

> Note: the app UI and gamebooks are written in **Spanish**.

| Offline library & stories | Projection mode (TV / projector) | 3D PBR dice |
|:---:|:---:|:---:|
| <img src="docs/media/demo-stories.webp" alt="Story library" width="280" /> | <img src="docs/media/demo-projection.webp" alt="Projection mode" width="280" /> | <img src="docs/media/demo-dice3d.webp" alt="3D PBR dice" width="280" /> |

| Worlds & guided creator | Story reader (mobile) | Creator (mobile) |
|:---:|:---:|:---:|
| <img src="docs/media/demo-worlds.webp" alt="Worlds gallery" width="280" /> | <img src="docs/media/demo-story-mobile.webp" alt="Mobile story view" width="200" /> | <img src="docs/media/demo-creator-mobile.webp" alt="Mobile creator" width="200" /> |

---

## Key pillars & features

- **BYOK AI Director (Gemini):** run open-ended narrative campaigns using your own API key, with long-term memory and quota-aware model fallback.
- **Offline gamebooks library:** play curated, branching stories with zero internet connection. Expandable with external catalogs like [ballentines-stories](https://github.com/Danix29/ballentines-stories) (CC BY 4.0).
- **12 playable worlds:** Dark Fantasy, Medieval Tavern, Cyberpunk, Victorian Mystery, Sci-Fi, Apocalyptic, Fog Archipelago, Ash Empire, Obsidian Dunes, Mirror Fair, Iron Frontier, and Abyssal Deep.
- **3D PBR dice & tabletops:** Three.js rendered dice sets (`obsidiana`, `ambar`, `hueso`, `escarcha`, `espectro`, `bronce`, `jade-imperial`, and more) on switchable table textures.
- **Offline neural voice (Piper TTS):** narrate scenes locally without streaming audio to third-party servers.
- **Multiplayer & whispers (Supabase):** live, hybrid (Presence), and async turns, plus private GM-to-player whispers.
- **Projection mode:** clean secondary display for living-room TVs or projectors.
- **Cross-platform:** installable Web PWA and Capacitor-wrapped Android app with OTA releases.

<p align="center">
  <img src="docs/media/demo-dice-gallery.webp" alt="3D Dice gallery" width="90%" />
</p>

---

## How to play

### Web / PWA (instant, no install)
Open **[danix29.github.io/ballentines-tavern](https://danix29.github.io/ballentines-tavern/)** in any modern browser. Works offline once loaded.

### Android APK
Download the latest release from **[GitHub Releases](https://github.com/Danix29/ballentines-tavern/releases/latest)**.

---

## Architecture & stack

```mermaid
flowchart LR
    UI["React + TypeScript PWA<br/>(Capacitor Android)"] --> Engine["Narrative Engine & State Contract"]
    UI --> Dice["Three.js 3D PBR Dice"]
    UI --> TTS["Offline Piper TTS"]
    Engine --> Local["Local Storage / Offline Catalogs"]
    Engine -. optional .-> Gemini["Gemini API (BYOK)"]
    Engine -. multiplayer .-> Supa["Supabase (Realtime + Presence)"]
```

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Three.js.
- **Mobile:** Capacitor (Android).
- **Optional Cloud:** Supabase (multiplayer & whispers) and Google Gemini API (user-supplied key).
- **Documentation (in Spanish):** [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) · [`docs/STATE_CONTRACT.md`](docs/STATE_CONTRACT.md) · [`docs/SUPABASE_SETUP.md`](docs/SUPABASE_SETUP.md) · [`docs/ROADMAP_100.md`](docs/ROADMAP_100.md).

---

## Local development

```bash
npm install
npm run dev      # Start local dev server
npm test         # Run test suite
npm run build    # Production build
```

---

## License & credits

Licensed under **`GPL-3.0-only`** (see [`LICENSE`](LICENSE)). Offline community story packs in [Danix29/ballentines-stories](https://github.com/Danix29/ballentines-stories) are licensed under **CC BY 4.0**.
