# 🍺 Ballentine's Tavern

Rol narrativo en castellano para jugar con amigos: un Director IA (Google Gemini, con **tu propia API Key**), personajes con psicología y vínculos, dados 3D con física, multijugador en directo o asíncrono (Supabase) y actualizaciones OTA sin reinstalar el APK.

## Estado: 1.0.0
- **12 mundos** y **16 historias** con **3 packs** disponibles sin conexión.
- **12 dados 3D** y **9 mesas** con materiales PBR procedurales y modo ahorro; mesa libre con bandejita 3D.
- **Voz neuronal sin conexión** (Piper) y voz de Gemini, con **seguimiento palabra a palabra** del texto narrado.
- **Proyectar** pensado para varias pantallas: letra grande y ajustable (A- / A+).
- **PWA** instalable en Android, iOS, Windows y Mac, y APK con actualizaciones OTA.

- Stack: React + TypeScript + Vite + Tailwind + Zustand + Zod + Dexie · Capacitor (Android) · Supabase · Three.js + cannon-es · `@google/genai` · `@capgo/capacitor-updater`.
- Docs: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) · [`docs/SUPABASE_SETUP.md`](docs/SUPABASE_SETUP.md) · [`docs/STATE_CONTRACT.md`](docs/STATE_CONTRACT.md) · [`docs/ROADMAP_100.md`](docs/ROADMAP_100.md) · [`docs/ANTIGRAVITY_AUDIT_GUIDE.md`](docs/ANTIGRAVITY_AUDIT_GUIDE.md)

## Empezar
```
npm install
cp .env.example .env     # rellena Supabase y VITE_OTA_REPO
npm run dev
```
Sin Supabase la app funciona en modo solitario y Pass & Play. Añade tu API Key de Gemini en *Ajustes* (se guarda solo en tu móvil).

## Android
```
npm run android:sync && npm run android:open
```
Requiere Android Studio (JDK 21, Node 24+). Para el APK en la nube: workflow **Android APK**.

## Actualizaciones OTA
1. Sube la versión en `package.json` (p. ej. `0.1.1`) y haz commit.
2. `git tag ota-v0.1.1 && git push origin ota-v0.1.1` → el workflow **OTA Release** publica `dist.zip` + `version.json`.
3. En la app: Ajustes → *Actualizaciones* → Buscar → Descargar → Reiniciar y aplicar.

## Licencia

Código publicado bajo [GNU GPL v3.0](LICENSE) (`GPL-3.0-only`). Atribuciones de terceros en [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).
