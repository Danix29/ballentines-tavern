import { useCallback, useEffect, useState } from 'react';
import { deviceId } from '@/services/device';
import { exportBackup, importBackup } from '@/services/storage/backup';
import { exportCampaign, importCampaign } from '@/services/storage/campaignFile';
import { db, type CampaignRow } from '@/services/storage/db';
import { sizesOf, type Sized } from '@/services/storage/sizes';
import { PickCancelled, pickTextFile, saveAndShare } from '@/services/storage/files';
import { KEEP, restoreSnapshot, takeSnapshot, type BackupEvery } from '@/services/storage/snapshots';
import { sizeText, storageUsage, type Usage } from '@/services/storage/usage';
import { useSettings } from '@/store/settings';
import { Disclosure } from '@/ui/Disclosure';
import { settingsFromFile, settingsToFile } from './settingsFile';

/** Ejecuta una tarea y deja su resultado a la vista; cancelar el selector de archivos no es un error. */
function useTask() {
  const [msg, setMsg] = useState('');
  const run = (job: () => Promise<string>) => void job().then(setMsg, (e: Error) => { if (!(e instanceof PickCancelled)) setMsg(e.message); });
  return { run, note: msg && <p className="mt-2 text-xs text-mute" role="status">{msg}</p> };
}
const day = (t: number) => new Date(t).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function FullBackup() {
  const [pw, setPw] = useState('');
  const { run, note } = useTask();
  return (
    <>
      <input className="input mb-2" type="password" autoComplete="off" aria-label="Contraseña de la copia (opcional)" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Contraseña (opcional)" />
      <div className="flex gap-2">
        <button className="btn flex-1" onClick={() => run(async () => { await saveAndShare(`tavern-backup-${new Date().toISOString().slice(0, 10)}${pw ? '.cifrada' : ''}.json`, await exportBackup(pw || undefined)); return pw ? 'Copia cifrada lista.' : 'Copia lista.'; })}>Exportar</button>
        <button className="btn flex-1" onClick={() => run(async () => `Restauradas ${await importBackup(await pickTextFile(), pw || undefined)} filas`)}>Importar</button>
      </div>
      {note}
    </>
  );
}

function AutoBackup() {
  const every = useSettings((s) => s.autoBackup ?? 'semanal');
  const set = useSettings((s) => s.set);
  const [rows, setRows] = useState<Sized[]>([]);
  const [sure, setSure] = useState('');
  const { run, note } = useTask();
  const load = useCallback(() => void sizesOf(db.snapshots, 'createdAt').then((r) => setRows(r.reverse())).catch(() => setRows([])), []);
  useEffect(load, [load]);
  return (
    <>
      <div className="mb-3 flex gap-2" role="group" aria-label="Frecuencia">{(['nunca', 'diaria', 'semanal'] as BackupEvery[]).map((e) => <button key={e} className={`chip flex-1 py-2 ${every === e ? 'chip-on' : ''}`} aria-pressed={every === e} onClick={() => set({ autoBackup: e })}>{e}</button>)}</div>
      <p className="mb-3 text-xs text-mute">Guarda las {KEEP} últimas dentro del dispositivo, por si borras o rebobinas algo sin querer. Si desinstalas la app se pierden: para eso, exporta una copia.</p>
      {rows.map((r) => (
        <div key={r.key} className="flex items-center gap-2 border-t border-line py-2 text-sm">
          <span className="flex-1">{day(r.at)} <span className="text-xs text-mute">{sizeText(r.bytes)}</span></span>
          <button className="chip" onClick={() => (sure === r.key ? (setSure(''), run(async () => `Restauradas ${await restoreSnapshot(r.key)} filas`)) : setSure(r.key))}>{sure === r.key ? '¿Restaurar?' : 'Restaurar'}</button>
        </div>
      ))}
      <button className="btn mt-2 w-full" onClick={() => run(async () => { const ok = await takeSnapshot(); load(); return ok ? 'Copia guardada.' : 'Todavía no hay nada que copiar.'; })}>Guardar una ahora</button>
      {note}
    </>
  );
}

function CampaignFiles() {
  const [rows, setRows] = useState<CampaignRow[]>([]);
  const { run, note } = useTask();
  const load = useCallback(() => void db.campaigns.orderBy('updatedAt').reverse().toArray().then(setRows).catch(() => setRows([])), []);
  useEffect(load, [load]);
  return (
    <>
      {rows.length === 0 && <p className="mb-2 text-xs text-mute">No hay campañas en este dispositivo.</p>}
      {rows.map((c) => (
        <div key={c.id} className="flex items-center gap-2 border-b border-line py-2 text-sm">
          <span className="min-w-0 flex-1 truncate">{c.config.title}</span>
          <button className="chip" aria-label={`Exportar ${c.config.title}`} onClick={() => run(async () => { await saveAndShare(`${c.config.title}.campana.json`, await exportCampaign(c.id)); return 'Campaña lista. Contiene los secretos de los personajes.'; })}>Exportar</button>
        </div>
      ))}
      <button className="btn mt-3 w-full" onClick={() => run(async () => { const t = await importCampaign(await pickTextFile(), deviceId()); load(); return `«${t}» añadida a tus campañas.`; })}>Importar campaña</button>
      {note}
    </>
  );
}

function SettingsFile() {
  const { run, note } = useTask();
  return (
    <>
      <p className="mb-3 text-xs text-mute">Lleva el tema, la lectura, la voz y los estilos a otro dispositivo. Las claves de Gemini no se incluyen.</p>
      <div className="flex gap-2">
        <button className="btn flex-1" onClick={() => run(async () => { await saveAndShare('tavern-ajustes.json', settingsToFile(useSettings.getState())); return 'Ajustes listos.'; })}>Exportar</button>
        <button className="btn flex-1" onClick={() => run(async () => { useSettings.getState().set(settingsFromFile(await pickTextFile())); return 'Ajustes aplicados.'; })}>Importar</button>
      </div>
      {note}
    </>
  );
}

function StorageManager() {
  const [rows, setRows] = useState<Usage[]>([]);
  const [sure, setSure] = useState('');
  const load = useCallback(() => void storageUsage().then(setRows).catch(() => setRows([])), []);
  useEffect(load, [load]);
  return (
    <>
      {rows.map((u) => (
        <div key={u.id} className="flex items-center gap-2 border-b border-line py-2 text-sm">
          <span className="flex-1">{u.label} <span className="block text-xs text-mute">{sizeText(u.bytes)}</span></span>
          <button className="chip" disabled={!u.bytes} aria-label={`Borrar: ${u.label}`} onClick={() => (sure === u.id ? (setSure(''), void u.clear().then(load)) : setSure(u.id))}>{sure === u.id ? '¿Seguro?' : 'Borrar'}</button>
        </div>
      ))}
      <p className="mt-2 text-xs text-mute">Tus partidas y personajes no se tocan. Lo borrado no se puede recuperar.</p>
    </>
  );
}

export function DataSection() {
  return (
    <>
      <Disclosure title="Guardar y restaurar" summary="Exporta o recupera tus partidas y personajes"><FullBackup /></Disclosure>
      <Disclosure title="Copias automáticas" summary="Se hacen solas al abrir la app"><AutoBackup /></Disclosure>
      <Disclosure title="Llevar una campaña a otro móvil" summary="Un archivo con todo, también las imágenes"><CampaignFiles /></Disclosure>
      <Disclosure title="Llevar los ajustes a otro móvil" summary="Sin las claves"><SettingsFile /></Disclosure>
      <Disclosure title="Espacio ocupado" summary="Imágenes, narraciones y copias"><StorageManager /></Disclosure>
    </>
  );
}
