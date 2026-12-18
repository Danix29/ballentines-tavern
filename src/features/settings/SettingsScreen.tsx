import { useEffect, useState, type ReactNode } from 'react';
import { DiagnosticsPanel } from '@/features/diagnostics/DiagnosticsPanel';
import { AppUpdates } from './AppUpdates';
import { clearImageCache, exportBackup, importBackup, imageCacheBytes } from '@/services/storage/backup';
import { pickTextFile, saveAndShare } from '@/services/storage/files';
import { useSettings } from '@/store/settings';
import { Field, Screen, Toggle } from '@/ui/kit';
import { ErrorBoundary } from '@/ui/ErrorBoundary';
import { ModelSelect } from './ModelSelect';
import { NarratorStyles } from './NarratorStyles';
import { NarratorVoice } from './NarratorVoice';
import { enableNotifications } from '@/services/notify';
import { IMAGE_PRESETS, TEXT_PRESETS } from '@/core/models';
import { KeysSection } from './KeysSection';
import { Disclosure } from '@/ui/Disclosure';
import { keySummary } from '@/core/gemini/keys';
import { isNative } from '@/features/ota/updater';
import { keyRing, useRuntime } from '@/store/runtime';
import { VOICES } from '@/services/tts/piper/assets';

export function SettingsScreen({ onBack }: { onBack: () => void }) {
  const s = useSettings();
  useRuntime(); // refresca el resumen de claves al añadirlas o pausarlas
  const [taps, setTaps] = useState(0);
  const [diagOpen, setDiagOpen] = useState(false);
  const [cacheKb, setCacheKb] = useState(0);
  const [msg, setMsg] = useState('');
  const [bkPw, setBkPw] = useState('');
  useEffect(() => void imageCacheBytes().then((b) => setCacheKb(Math.round(b / 1024))), []);

  const tapVersion = () => {
    const n = taps + 1;
    setTaps(n);
    if (n >= 5) { setDiagOpen(true); s.set({ diagnostics: true }); setTaps(0); }
  };
  const exportCopy = () => void exportBackup(bkPw || undefined).then((j) => saveAndShare(`tavern-backup-${new Date().toISOString().slice(0, 10)}${bkPw ? '.cifrada' : ''}.json`, j)).then(() => setMsg(bkPw ? 'Copia cifrada lista.' : 'Copia lista.')).catch((e) => setMsg((e as Error).message));
  const importCopy = () => void pickTextFile().then((t) => importBackup(t, bkPw || undefined)).then((n) => setMsg(`Restauradas ${n} filas`)).catch((e) => setMsg((e as Error).message));
  return (
    <Screen title="Ajustes" onBack={onBack} wide>
      <div className="grid items-start gap-x-6 gap-y-5 pb-8 md:grid-cols-2">
        <Group title="Inteligencia">
          <Disclosure title="Claves de Gemini" summary={keySummary(keyRing)}><KeysSection /></Disclosure>
          <Disclosure title="Modelos" summary={`Narra con ${s.narrationModel}`}>
            <ModelSelect label="Narración" value={s.narrationModel} presets={TEXT_PRESETS} onChange={(v) => s.set({ narrationModel: v })} />
            <ModelSelect label="Resúmenes (rápido)" value={s.fastModel} presets={TEXT_PRESETS} onChange={(v) => s.set({ fastModel: v })} />
            <ModelSelect label="Imágenes" value={s.imageModel} presets={IMAGE_PRESETS} onChange={(v) => s.set({ imageModel: v })} />
            <Toggle label="Generación de imágenes" hint="Las claves gratuitas no suelen tener cuota." value={s.imagesEnabled} onChange={(v) => s.set({ imagesEnabled: v })} />
          </Disclosure>
          <Disclosure title="Estilos del narrador" summary={s.narratorStyles.length === 1 ? '1 estilo guardado' : `${s.narratorStyles.length} estilos guardados`}><NarratorStyles /></Disclosure>
          <Disclosure title="Narrador (voz)" summary={voiceSummary(s)}><NarratorVoice /></Disclosure>
        </Group>

        <Group title="Lectura y juego">
          <Disclosure title="Lectura" summary={`${s.readMode === 'novela' ? 'Modo Novela' : 'Modo Tarjetas'} · letra ${s.fontSize} px`}>
            <div className="mb-3 flex gap-2">
              {(['novela', 'tarjetas'] as const).map((m) => <button key={m} className={`chip flex-1 py-2 text-center ${s.readMode === m ? 'chip-on' : ''}`} onClick={() => s.set({ readMode: m })}>{m === 'novela' ? 'Modo Novela' : 'Modo Tarjetas'}</button>)}
            </div>
            <Field label={`Tamaño de letra: ${s.fontSize}px`}><input type="range" min={14} max={26} value={s.fontSize} onChange={(e) => s.set({ fontSize: Number(e.target.value) })} className="w-full" /></Field>
            <Field label={`Interlineado: ${s.lineHeight.toFixed(2)}`}><input type="range" min={1.3} max={2} step={0.05} value={s.lineHeight} onChange={(e) => s.set({ lineHeight: Number(e.target.value) })} className="w-full" /></Field>
            <Field label={`Ancho de columna: ${s.columnWidth}px`}><input type="range" min={420} max={900} step={20} value={s.columnWidth} onChange={(e) => s.set({ columnWidth: Number(e.target.value) })} className="w-full" /></Field>
            <Toggle label="Alto contraste" value={s.highContrast} onChange={(v) => s.set({ highContrast: v })} />
            <Toggle label="Fuente para dislexia" value={s.dyslexiaFont} onChange={(v) => s.set({ dyslexiaFont: v })} />
          </Disclosure>
          <Disclosure title="Juego y dispositivo" summary={`Modo ahorro ${s.powerSave ? 'activado' : 'desactivado'} · sonidos ${s.sound ? 'sí' : 'no'}`}>
            <Toggle label="Tirada rápida 2D" value={s.quick2D} onChange={(v) => s.set({ quick2D: v })} />
            <Toggle label="Modo ahorro (30 FPS en 3D)" value={s.powerSave} onChange={(v) => s.set({ powerSave: v })} />
            <Toggle label="Avisos de turno" value={s.notifications} onChange={(v) => { if (!v) return s.set({ notifications: false }); void enableNotifications().then((ok) => s.set({ notifications: ok })); }} />
            <Toggle label="Vibración" value={s.haptics} onChange={(v) => s.set({ haptics: v })} />
            <Toggle label="Sonidos" value={s.sound} onChange={(v) => s.set({ sound: v })} />
            <Toggle label="Pantalla siempre encendida" value={s.keepAwake} onChange={(v) => s.set({ keepAwake: v })} />
            <span className="label mt-2">Mano dominante</span>
            <div className="flex gap-2">{(['derecha', 'izquierda'] as const).map((h) => <button key={h} className={`chip flex-1 py-2 text-center ${s.hand === h ? 'chip-on' : ''}`} onClick={() => s.set({ hand: h })}>{h === 'derecha' ? 'Derecha' : 'Izquierda'}</button>)}</div>
          </Disclosure>
        </Group>

        <Group title="Copia de seguridad">
          <Disclosure title="Guardar y restaurar" summary="Exporta o recupera tus partidas y personajes">
            <input className="input mb-2" type="password" autoComplete="off" value={bkPw} onChange={(e) => setBkPw(e.target.value)} placeholder="Contraseña (opcional)" />
            <div className="flex gap-2">
              <button className="btn flex-1" onClick={exportCopy}>Exportar</button>
              <button className="btn flex-1" onClick={importCopy}>Importar</button>
            </div>
            {msg && <p className="mt-2 text-xs text-mute">{msg}</p>}
          </Disclosure>
        </Group>

        <Group title="Aplicación">
          <Disclosure title={isNative() ? 'Actualizaciones' : 'Instalación'} summary={`Versión ${__APP_VERSION__} instalada`}>
            <ErrorBoundary label="actualizaciones" compact><AppUpdates bare /></ErrorBoundary>
            <p className="mt-3 text-xs text-mute">Software libre (GPL-3.0). Voces de Piper y espeak-ng; historias originales CC BY 4.0. <a className="underline underline-offset-4" href="https://github.com/Danix29/ballentines-tavern/blob/main/THIRD_PARTY_LICENSES.md" target="_blank" rel="noopener noreferrer">Licencias y créditos</a></p>
          </Disclosure>
          <Disclosure title="Almacenamiento y ayuda" summary={`Imágenes guardadas: ${cacheKb} KB`}>
            <button className="btn w-full" onClick={() => void clearImageCache().then(() => setCacheKb(0))}>Borrar imágenes guardadas ({cacheKb} KB)</button>
            {s.diagnostics && <button className="btn mt-2 w-full" onClick={() => setDiagOpen(true)}>Abrir diagnóstico</button>}
          </Disclosure>
          <button className="w-full py-2 text-center text-xs text-mute" onClick={tapVersion}>Ballentine&apos;s Tavern v{__APP_VERSION__}{taps > 0 ? ` (${5 - taps})` : ''}</button>
        </Group>
      </div>
      {diagOpen && <DiagnosticsPanel onClose={() => setDiagOpen(false)} />}
    </Screen>
  );
}

function voiceSummary(s: { ttsAi?: boolean; ttsGeminiVoice: string; ttsPiperVoice?: string }): string {
  if (s.ttsAi ?? true) return `Voz expresiva ${s.ttsGeminiVoice}`;
  const offline = VOICES.find((v) => v.id === s.ttsPiperVoice);
  return offline ? `Voz sin conexión: ${offline.label}` : 'Voz del sistema';
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="label !mb-0">{title}</h2>
      {children}
    </section>
  );
}
