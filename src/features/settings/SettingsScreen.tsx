import { useEffect, useState } from 'react';
import { THEMES } from '@/features/themes/themes';
import { DiagnosticsPanel } from '@/features/diagnostics/DiagnosticsPanel';
import { OtaPanel } from '@/features/ota/OtaPanel';
import { clearImageCache, exportBackup, importBackup, imageCacheBytes } from '@/services/storage/backup';
import { pickTextFile, saveAndShare } from '@/services/storage/files';
import { useSettings } from '@/store/settings';
import { Field, Screen, Toggle } from '@/ui/kit';
import { ErrorBoundary } from '@/ui/ErrorBoundary';
import { AccountSection } from './AccountSection';
import { ModelSelect } from './ModelSelect';
import { NarratorStyles } from './NarratorStyles';
import { NarratorVoice } from './NarratorVoice';
import { enableNotifications } from '@/services/notify';
import { IMAGE_PRESETS, TEXT_PRESETS } from '@/core/models';
import { KeysSection } from './KeysSection';

export function SettingsScreen({ onBack }: { onBack: () => void }) {
  const s = useSettings();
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
  return (
    <Screen title="Ajustes" onBack={onBack}>
      <div className="space-y-4 pb-8">
        <Field label="Apodo"><input className="input" value={s.nickname} maxLength={32} onChange={(e) => s.set({ nickname: e.target.value })} /></Field>

        <div className="card">
          <h3 className="mb-2 font-semibold">Tema</h3>
          <div className="mb-2 grid grid-cols-2 gap-2">
            {[...THEMES, { id: 'custom' as const, name: 'Personalizado' }].map((t) => (
              <button key={t.id} className={`btn text-left text-xs ${s.theme === t.id ? '!border-accent' : ''}`} onClick={() => s.set({ theme: t.id })}>{t.name}</button>
            ))}
          </div>
          {s.theme === 'custom' && (
            <>
              <Field label="Color de acento"><input type="color" value={s.customAccent} onChange={(e) => s.set({ customAccent: e.target.value })} className="h-10 w-full" /></Field>
              <Field label={`Contraste del texto: ${s.customContrast.toFixed(2)}`}><input type="range" min={0.7} max={1.5} step={0.05} value={s.customContrast} onChange={(e) => s.set({ customContrast: Number(e.target.value) })} className="w-full" /></Field>
              <span className="label">Estilo de bordes</span>
              <div className="mb-3 flex gap-2">{(['ninguno', 'fino', 'marcado'] as const).map((b) => <button key={b} className={`chip flex-1 py-2 text-center ${s.customBorder === b ? 'chip-on' : ''}`} onClick={() => s.set({ customBorder: b })}>{b}</button>)}</div>
            </>
          )}
          <span className="label">Lectura de la partida</span>
          <div className="mb-3 flex gap-2">
            {(['novela', 'tarjetas'] as const).map((m) => <button key={m} className={`chip flex-1 py-2 text-center ${s.readMode === m ? 'chip-on' : ''}`} onClick={() => s.set({ readMode: m })}>{m === 'novela' ? 'Modo Novela' : 'Modo Tarjetas'}</button>)}
          </div>
          <Toggle label="Alto contraste" value={s.highContrast} onChange={(v) => s.set({ highContrast: v })} />
          <Toggle label="Fuente para dislexia" value={s.dyslexiaFont} onChange={(v) => s.set({ dyslexiaFont: v })} />
          <Field label={`Tamaño de letra: ${s.fontSize}px`}><input type="range" min={14} max={26} value={s.fontSize} onChange={(e) => s.set({ fontSize: Number(e.target.value) })} className="w-full" /></Field>
          <Field label={`Ancho de columna: ${s.columnWidth}px`}><input type="range" min={420} max={900} step={20} value={s.columnWidth} onChange={(e) => s.set({ columnWidth: Number(e.target.value) })} className="w-full" /></Field>
          <Field label={`Interlineado: ${s.lineHeight.toFixed(2)}`}><input type="range" min={1.3} max={2} step={0.05} value={s.lineHeight} onChange={(e) => s.set({ lineHeight: Number(e.target.value) })} className="w-full" /></Field>
        </div>

        <KeysSection />

        <div className="card">
          <h3 className="mb-2 font-semibold">Modelos Gemini</h3>
          <ModelSelect label="Narración (avanzado)" value={s.narrationModel} presets={TEXT_PRESETS} onChange={(v) => s.set({ narrationModel: v })} />
          <ModelSelect label="Resúmenes y extracción (rápido)" value={s.fastModel} presets={TEXT_PRESETS} onChange={(v) => s.set({ fastModel: v })} />
          <ModelSelect label="Imágenes" value={s.imageModel} presets={IMAGE_PRESETS} onChange={(v) => s.set({ imageModel: v })} />
          <Toggle label="Generación de imágenes" hint="Desactivada por defecto: las claves gratuitas suelen no tener cuota de imagen. Actívala con una cuenta con facturación." value={s.imagesEnabled} onChange={(v) => s.set({ imagesEnabled: v })} />
          <p className="text-xs text-mute">Se aplica de inmediato a todas tus partidas (nuevas y en curso). Con «Modelo personalizado» puedes escribir cualquier ID futuro.</p>
        </div>

        <div className="card">
          <h3 className="mb-1 font-semibold">Dados, batería y sensaciones</h3>
          <Toggle label="Tirada rápida 2D" hint="Sin WebGL: más rápido y ahorra batería" value={s.quick2D} onChange={(v) => s.set({ quick2D: v })} />
          <Toggle label="Modo ahorro (30 FPS en 3D)" value={s.powerSave} onChange={(v) => s.set({ powerSave: v })} />
          <span className="label">Ergonomía a una mano</span>
          <div className="mb-2 flex gap-2">{(['derecha', 'izquierda'] as const).map((h) => <button key={h} className={`chip flex-1 py-2 text-center ${s.hand === h ? 'chip-on' : ''}`} onClick={() => s.set({ hand: h })}>Mano {h}</button>)}</div>
          <Toggle label="Avisos de turno" hint="Notificación local cuando el Director responde o empieza una ronda asíncrona" value={s.notifications} onChange={(v) => { if (!v) return s.set({ notifications: false }); void enableNotifications().then((ok) => s.set({ notifications: ok })); }} />
          <Toggle label="Vibración háptica" value={s.haptics} onChange={(v) => s.set({ haptics: v })} />
          <Toggle label="Efectos de sonido" value={s.sound} onChange={(v) => s.set({ sound: v })} />
          <Toggle label="Pantalla siempre encendida" value={s.keepAwake} onChange={(v) => s.set({ keepAwake: v })} />
        </div>

        <NarratorStyles />

        <NarratorVoice />

        <AccountSection />

        <div className="card">
          <h3 className="mb-2 font-semibold">Datos locales</h3>
          <div className="flex flex-wrap gap-2">
            <input className="input" type="password" autoComplete="off" value={bkPw} onChange={(e) => setBkPw(e.target.value)} placeholder="Contraseña (opcional: cifra la copia)" />
            <button className="btn" onClick={() => void exportBackup(bkPw || undefined).then((j) => saveAndShare(`tavern-backup-${new Date().toISOString().slice(0, 10)}${bkPw ? '.cifrada' : ''}.json`, j)).then(() => setMsg(bkPw ? 'Copia cifrada con AES-GCM lista.' : 'Copia lista.')).catch((e) => setMsg((e as Error).message))}>Exportar copia</button>
            <button className="btn" onClick={() => void pickTextFile().then((t) => importBackup(t, bkPw || undefined)).then((n) => setMsg(`Restauradas ${n} filas`)).catch((e) => setMsg((e as Error).message))}>Restaurar copia</button>
            <button className="btn" onClick={() => void clearImageCache().then((n) => { setMsg(`${n} imágenes borradas`); setCacheKb(0); })}>Limpiar imágenes ({cacheKb} KB)</button>
          </div>
          {msg && <p className="mt-2 text-xs text-mute">{msg}</p>}
        </div>

        <ErrorBoundary label="actualizaciones" compact><OtaPanel /></ErrorBoundary>
        <button className="w-full py-3 text-center text-xs text-mute" onClick={tapVersion}>Ballentine&apos;s Tavern v{__APP_VERSION__}{taps > 0 ? ` (${5 - taps})` : ''}</button>
        {s.diagnostics && <button className="btn w-full" onClick={() => setDiagOpen(true)}>Abrir diagnóstico</button>}
      </div>
      {diagOpen && <DiagnosticsPanel onClose={() => setDiagOpen(false)} />}
    </Screen>
  );
}
