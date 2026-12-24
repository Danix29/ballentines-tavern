import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { getFlags } from '@/core/flags';
import { clearLogs, getLogs, subscribeLogs } from '@/core/logger';
import { buildReport } from '@/core/report';
import { activeBundleVersion } from '@/features/ota/updater';
import { supabaseConfigured } from '@/services/supabase/client';
import { useRuntime } from '@/store/runtime';
import { useSession } from '@/store/session';
import { useSettings } from '@/store/settings';
import { copyText } from '@/services/clipboard';
import { Modal } from '@/ui/kit';

export function DiagnosticsPanel({ onClose }: { onClose: () => void }) {
  const rt = useRuntime();
  const snap = useSession((s) => s.snap);
  const channel = useSettings((s) => s.otaChannel);
  const [, force] = useState(0);
  const [bundle, setBundle] = useState('…');
  const [copied, setCopied] = useState(false);
  useEffect(() => subscribeLogs(() => force((n) => n + 1)), []);
  useEffect(() => void activeBundleVersion().then(setBundle), []);

  const report = () =>
    buildReport({
      appVersion: __APP_VERSION__, bundleVersion: bundle, channel, platform: Capacitor.getPlatform(), userAgent: navigator.userAgent,
      keyCount: rt.keyCount, lastLatencyMs: rt.lastLatencyMs, lastModel: rt.lastModel, calls: rt.calls, tokens: { in: rt.tokensIn, out: rt.tokensOut },
      lockState: rt.lockState, fps3d: rt.fps3d, flags: getFlags(), logs: getLogs(), supabaseConfigured,
      room: snap?.room ? { code: snap.room.code, pace: snap.room.pace, turnState: snap.room.turnState, turnSeq: snap.room.turnSeq, players: snap.players.length } : null,
    });
  const copy = async () => {
    if (!(await copyText(report(), 'Reporte copiado.'))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <Modal title="Diagnóstico" onClose={onClose}>
      <div className="mb-3 grid grid-cols-2 gap-2 text-xs">
        <p className="card !p-2">Bundle OTA<br /><b>{bundle}</b></p>
        <p className="card !p-2">Latencia Gemini<br /><b>{rt.lastLatencyMs ?? '—'} ms</b></p>
        <p className="card !p-2">Turn Lock<br /><b>{rt.lockState}</b>{snap?.room ? ` · seq ${snap.room.turnSeq}` : ''}</p>
        <p className="card !p-2">FPS 3D<br /><b>{rt.fps3d ?? '—'}</b></p>
        <p className="card !p-2">Llamadas / tokens<br /><b>{rt.calls} · {rt.tokensIn + rt.tokensOut}</b></p>
        <p className="card !p-2">Claves locales<br /><b>{rt.keyCount}</b></p>
      </div>
      <div className="mb-3 flex gap-2">
        <button className="btn-primary flex-1" onClick={() => void copy()}>{copied ? '¡Copiado!' : 'Copiar Reporte Técnico'}</button>
        <button className="btn" onClick={clearLogs}>Limpiar</button>
      </div>
      <pre className="max-h-64 overflow-auto rounded-xl border border-line p-2 text-[10px] leading-tight">
        {getLogs().slice(-80).map((l) => `${new Date(l.t).toLocaleTimeString()} ${l.level.toUpperCase()} ${l.scope}: ${l.msg}`).join('\n')}
      </pre>
    </Modal>
  );
}
