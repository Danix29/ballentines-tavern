import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { combineAdvantage, type RollOutcome } from '@/core/rules/d20';
import { getEngine } from '@/core/rules/engine';
import { TRAIT_LABEL, type Character, type RollRecord, type TraitKey } from '@/core/schemas/state';
import type { RollPlan } from '@/features/dice3d/RollOverlay';
import { generateImage, scenePrompt } from '@/features/media/portrait';
import { useSession } from '@/store/session';
import { useRuntime, keyRing } from '@/store/runtime';
import { useSettings } from '@/store/settings';
import { Embers } from '@/ui/Embers';
import { IconBack, IconBook, IconCards, IconD20, IconGear, IconImage, IconSheet, IconWhisper } from '@/ui/icons';
import { applyWorldAccent } from '@/core/world';
import { SETTINGS } from '@/core/templates';
import { useProfile } from '@/store/profile';
import { ChatLog } from './ChatLog';
import { Composer } from './Composer';
import { RoundBar } from './RoundBar';
import { SidePanel } from './panels';
import { RoomShare } from '@/features/multiplayer/RoomShare';
import { cancelTurn, collectPendingInput, triggerDirector } from './turnService';
import { useAutoDirector } from './useAutoDirector';

// Three.js + cannon-es se cargan bajo demanda (chunk aparte): arranque más ligero y OTA más pequeño.
const RollOverlay = lazy(() => import('@/features/dice3d/RollOverlay').then((m) => ({ default: m.RollOverlay })));
const FreeRoller = lazy(() => import('@/features/dice3d/FreeRoller').then((m) => ({ default: m.FreeRoller })));

export function SessionScreen({ onExit, onOpenSettings }: { onExit: () => void; onOpenSettings: () => void }) {
  const { snap, backend, busy, error, wait, activeCharacterId, setActive } = useSession();
  const openedFor = useRef<string | null>(null);
  const nickname = useSettings((s) => s.nickname) || 'Viajero';
  const tokensIn = useRuntime((s) => s.tokensIn);
  const tokensOut = useRuntime((s) => s.tokensOut);
  const calls = useRuntime((s) => s.calls);
  const readMode = useSettings((s) => s.readMode);
  const setSettings = useSettings((s) => s.set);
  const profile = useProfile();
  const [tab, setTab] = useState<'ic' | 'ooc'>('ic');
  const [panel, setPanel] = useState(false);
  const [dice, setDice] = useState(false);
  const [rollPlan, setRollPlan] = useState<{ plan: RollPlan; ch: Character; trait: TraitKey; reason: string } | null>(null);
  const [whisperPrivate, setWhisperPrivate] = useState(false);
  const [prefill, setPrefill] = useState('');
  const [passIdx, setPassIdx] = useState(0);
  const [privacy, setPrivacy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [sceneImg, setSceneImg] = useState<string | null>(null);
  const lastTyping = useRef(0);
  const me = useMemo(() => ({ id: backend?.myId ?? '', name: nickname }), [backend?.myId, nickname]);
  useAutoDirector(me);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => void backend?.announceKey(keyRing.hasAny()), [backend]);
  // Apertura vacía (la escena inicial falló, p. ej. por un 503): al entrar se vuelve a generar sola.
  const campaignId = snap?.campaignId;
  const hasNarrator = !!snap?.messages.some((m) => m.role === 'narrator' && m.visibility === 'public');
  const localBackend = backend?.kind === 'local';
  useEffect(() => {
    if (!campaignId || !localBackend || hasNarrator || openedFor.current === campaignId || !keyRing.hasAny()) return;
    openedFor.current = campaignId;
    void triggerDirector({ id: backend?.myId ?? '', name: nickname });
  }, [campaignId, localBackend, hasNarrator, backend?.myId, nickname]);
  const settingId = snap?.config.settingId;
  useEffect(() => {
    applyWorldAccent(SETTINGS.find((t) => t.id === settingId)?.accent);
    return () => applyWorldAccent(undefined);
  }, [settingId]);

  const messages = useMemo(() => snap?.messages ?? [], [snap?.messages]);
  const pendingRoll = useMemo(() => {
    const last = [...messages].reverse().find((m) => m.role === 'narrator' && m.visibility === 'public' && m.kind === 'msg');
    if (!last?.meta?.rollRequest) return null;
    return messages.some((m) => m.kind === 'roll' && m.createdAt > last.createdAt) ? null : last.meta.rollRequest;
  }, [messages]);

  if (!snap || !backend) return null;
  const mode = snap.mode;
  const remote = backend.kind === 'remote';
  const meInfo = snap.players.find((p) => p.id === backend.myId);
  const spectator = meInfo?.role === 'spectator';
  const isPass = mode === 'passplay';
  const mine = remote ? snap.characters.filter((c) => c.ownerId === backend.myId) : snap.characters;
  const active = isPass ? snap.characters[passIdx] : (snap.characters.find((c) => c.id === activeCharacterId) ?? mine[0]);
  const authorName = active?.name ?? nickname;
  const typing = snap.players.filter((p) => p.id !== backend.myId && p.typingUntil > now).map((p) => p.nickname);
  const room = snap.room;
  const allFailed = !!room && room.turnState === 'awaiting_ai' && !room.lockHolder && room.failedPlayers.length > 0 && snap.players.filter((p) => p.hasKey).every((p) => room.failedPlayers.includes(p.id));

  const post = (text: string, channel: 'ic' | 'ooc', visibility: 'public' | 'private' = 'public') =>
    backend.postMessage({ campaignId: snap.campaignId, channel, role: 'player', kind: 'msg', authorId: backend.myId, authorName: channel === 'ic' ? authorName : nickname, text, visibility, recipientId: null, chapter: snap.config.chapter });

  const sendIC = async (text: string) => {
    try {
      if (mode === 'asincrono') {
        await backend.submitAction(text, authorName);
        await post(text, 'ic');
        return;
      }
      await post(text, 'ic');
      if (remote) return void (await backend.requestTurn());
      if (isPass) {
        if (passIdx < snap.characters.length - 1) setPassIdx(passIdx + 1);
        else { setPassIdx(0); void triggerDirector(me, { activeCharacterName: snap.characters[0]?.name }); }
        setPrivacy(true);
        return;
      }
      void triggerDirector(me);
    } catch (e) {
      useSession.getState().setBusy(false, (e as Error).message);
    }
  };

  const sendOOC = async (text: string) => {
    try {
      if (whisperPrivate) {
        await post(text, 'ooc', 'private');
        void triggerDirector(me, { whisper: { id: backend.myId, name: nickname, text }, actions: [] });
      } else await post(text, 'ooc');
    } catch (e) {
      useSession.getState().setBusy(false, (e as Error).message);
    }
  };

  const startRoll = () => {
    if (!pendingRoll) return;
    const ch = snap.characters.find((c) => c.name.toLowerCase() === (pendingRoll.character ?? '').toLowerCase()) ?? active;
    if (!ch) return;
    const engine = getEngine(snap.config.ruleSystem);
    const trait = pendingRoll.trait as TraitKey;
    const adv = combineAdvantage([pendingRoll.advantage, engine.advantageFor(ch, trait, pendingRoll.reason)]);
    setRollPlan({ ch, trait, reason: pendingRoll.reason, plan: { label: `${ch.name} · ${TRAIT_LABEL[trait]}`, modifier: engine.modifierFor(ch, trait), advantage: adv, difficulty: pendingRoll.difficulty, reason: pendingRoll.reason, system: snap.config.ruleSystem } });
  };

  const onRollDone = async (o: RollOutcome | null) => {
    const rp = rollPlan;
    setRollPlan(null);
    if (!o || !rp) return;
    const rec: RollRecord = { id: crypto.randomUUID(), campaignId: snap.campaignId, playerId: backend.myId, playerName: rp.ch.name, formula: getEngine(snap.config.ruleSystem).formula(o.modifier, o.advantage), trait: rp.trait, reason: rp.reason, dice: o.dice, kept: o.kept, modifier: o.modifier, total: o.total, degree: o.degree, advantage: o.advantage, createdAt: Date.now() };
    profile.recordRoll(o.degree);
    if (o.degree === 'critico') profile.addTitle('Mano de Fortuna');
    await backend.recordRoll(rec);
    const label = { pifia: 'PIFIA', fallo: 'Fallo', exito_coste: 'Éxito con coste', exito: 'Éxito', critico: 'CRÍTICO' }[o.degree];
    await backend.postMessage({ campaignId: snap.campaignId, channel: 'ic', role: 'system', kind: 'roll', authorId: backend.myId, authorName: rp.ch.name, text: `${rp.ch.name} — ${TRAIT_LABEL[rp.trait]}: [${o.dice.join(', ')}] ${o.modifier >= 0 ? '+' : ''}${o.modifier} = ${o.total} · ${label} (${rp.reason})`, visibility: 'public', recipientId: null, chapter: snap.config.chapter });
    if (remote) await backend.requestTurn();
    else void triggerDirector(me, { activeCharacterName: rp.ch.name });
  };

  const illustrate = async () => {
    const last = [...messages].reverse().find((m) => m.role === 'narrator' && m.visibility === 'public');
    if (!last) return;
    try {
      setSceneImg(await generateImage(`scene:${last.id}`, scenePrompt(last.text)));
    } catch (e) {
      useSession.getState().setBusy(false, (e as Error).message);
    }
  };

  const visible = messages.filter((m) => (tab === 'ic' ? m.channel === 'ic' && m.kind !== 'summary' : m.channel === 'ooc'));
  const canRoll = pendingRoll && getEngine(snap.config.ruleSystem).usesDice && !spectator && (!remote || snap.characters.some((c) => c.ownerId === backend.myId));

  if (dice) return <Suspense fallback={null}><FreeRoller onBack={() => setDice(false)} /></Suspense>;

  const scene = messages.filter((m) => m.role === 'narrator' && m.visibility === 'public' && m.chapter === snap.config.chapter).length;
  const mark = (m: { text: string }) => profile.addMoment({ campaign: snap.config.title, author: 'Director', text: m.text.length > 280 ? `${m.text.slice(0, 277)}…` : m.text });

  return (
    <div className="relative flex h-full flex-col">
      <Embers count={8} />
      <header className="relative z-10 flex items-center gap-1 border-b border-line px-2 py-2">
        <button className="flex h-10 w-10 items-center justify-center rounded-full text-mute" onClick={onExit} aria-label="Salir de la partida"><IconBack size={20} /></button>
        <div className="min-w-0 flex-1 text-center">
          <h1 className="display truncate text-xl leading-tight">{snap.config.title}</h1>
          <p className="text-[10px] uppercase tracking-[0.16em] text-mute">Capítulo {snap.config.chapter} · Escena {Math.max(1, scene)}</p>
        </div>
        <div className="flex rounded-full border border-line p-0.5" role="group" aria-label="Modo de lectura">
          {([['novela', IconBook, 'Modo Novela'], ['tarjetas', IconCards, 'Modo Tarjetas']] as const).map(([id, Ico, label]) => (
            <button key={id} className={`flex h-8 w-8 items-center justify-center rounded-full ${readMode === id ? 'bg-[#18181b] text-fg' : 'text-mute'}`} aria-label={label} aria-pressed={readMode === id} onClick={() => setSettings({ readMode: id })}><Ico size={16} /></button>
          ))}
        </div>
        <button className="flex h-10 w-10 items-center justify-center rounded-full text-mute" onClick={onOpenSettings} aria-label="Ajustes"><IconGear size={20} /></button>
      </header>
      {room && <div className="relative z-10 border-b border-line px-4 py-1.5 text-[11px] uppercase tracking-[0.14em] text-mute">Sala <span className="text-fg">{room.code}</span> · {room.pace === 'directo' ? 'En directo' : 'Asíncrono'} · {snap.players.length} jugadores</div>}
      {room?.pace === 'asincrono' && !spectator && <RoundBar room={room} players={snap.players} actions={snap.actions} meId={backend.myId} onAdvance={(f) => void backend.advanceRound(f)} />}

      <div className="relative z-10 flex gap-2 px-4 py-2">
        {(['ic', 'ooc'] as const).map((t) => <button key={t} className={`chip ${tab === t ? 'chip-on' : ''}`} onClick={() => setTab(t)}>{t === 'ic' ? 'En personaje' : 'Mesa (OOC)'}</button>)}
      </div>

      <div className="relative z-10 min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {sceneImg && <img src={sceneImg} alt="Escena ilustrada" className="mb-4 w-full rounded-2xl" onClick={() => setSceneImg(null)} />}
        <ChatLog messages={visible} meId={backend.myId} mode={readMode} onPickAction={(a) => setPrefill(a)} onMark={mark} />
        {wait ? (
          <div className="card mt-4 text-center" role="status" aria-live="polite">
            <p className="narr narr-i">El Director de Juego tiene que pensarlo muy bien… dame 30 segundos.</p>
            <p className="display mt-2 text-4xl tabular-nums">{Math.max(0, Math.ceil((wait - now) / 1000))}</p>
            <button className="btn mt-3 !py-2 text-xs" onClick={cancelTurn}>Cancelar</button>
          </div>
        ) : (busy || (room?.turnState === 'awaiting_ai' && !allFailed)) && <p className="mt-4 animate-pulse text-center text-sm italic text-mute">El Director está escribiendo…</p>}
        {typing.length > 0 && <p className="mt-2 text-xs text-mute">{typing.join(', ')} escribiendo…</p>}
        {(error || allFailed) && (
          <div className="card mt-4 border-danger/50 text-sm">
            <p className="text-danger">{allFailed ? `Nadie puede responder (${room?.lastError ?? 'cuota agotada'}).` : error}</p>
            <button className="btn mt-2" onClick={() => void (remote ? backend.requestTurn() : triggerDirector(me, collectPendingInput(snap)))}>Reintentar</button>
          </div>
        )}
        {!keyRing.hasAny() && !spectator && <p className="card mt-4 text-sm">Necesitas una API Key de Gemini para que tu móvil dirija turnos. <button className="underline" onClick={onOpenSettings}>Añadir clave</button></p>}
      </div>

      <div className="relative z-10 border-t border-line bg-bg">
        {canRoll && (
          <button className="btn-primary mx-3 mt-3 flex w-[calc(100%-1.5rem)] items-center justify-center gap-2" onClick={startRoll}>
            <IconD20 size={18} />Tirar {TRAIT_LABEL[pendingRoll.trait as TraitKey]} · {pendingRoll.reason}
          </button>
        )}
        {spectator ? (
          <p className="p-3 text-center text-sm text-mute">Modo espectador (solo lectura)</p>
        ) : (
          <>
            <div className="flex justify-around px-2 pt-2 text-mute">
              {([[IconSheet, 'Ficha', () => setPanel(true)], [IconWhisper, 'Susurro', () => setTab(tab === 'ooc' ? 'ic' : 'ooc')], [IconD20, 'Dados', () => setDice(true)], [IconImage, 'Ilustrar', () => void illustrate()]] as const).map(([Ico, label, fn]) => (
                <button key={label} className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] uppercase tracking-[0.14em] ${label === 'Susurro' && tab === 'ooc' ? 'text-world' : ''}`} onClick={fn}><Ico size={20} />{label}</button>
              ))}
            </div>
            {tab === 'ooc' && remote && <button className="mx-4 mb-1 text-left text-[11px] uppercase tracking-[0.12em] text-mute" onClick={() => setWhisperPrivate(!whisperPrivate)}>{whisperPrivate ? 'Susurro privado: solo tú lo ves' : 'Nota a la mesa y al Director'} · tocar para cambiar</button>}
            {tab === 'ic' ? (
              <Composer prefill={prefill} placeholder={isPass ? `Turno de ${authorName}…` : `¿Qué hace ${authorName}?`} disabled={busy} onSend={(t) => { setPrefill(''); void sendIC(t); }} onTyping={() => { if (remote && Date.now() - lastTyping.current > 3000) { lastTyping.current = Date.now(); void backend.setTyping(); } }} />
            ) : (
              <Composer placeholder="Susurra al Director…" disabled={busy} onSend={(t) => void sendOOC(t)} />
            )}
          </>
        )}
        <p className="px-4 pb-1 text-center text-[10px] uppercase tracking-[0.14em] text-mute">{tokensIn + tokensOut} tokens · {calls} llamadas</p>
      </div>

      {privacy && (
        <button className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-bg px-6 text-center" onClick={() => setPrivacy(false)}>
          <p className="text-[11px] uppercase tracking-[0.16em] text-mute">Pantalla de privacidad</p>
          <p className="display my-4 text-5xl leading-tight">Pasa el móvil a {snap.characters[passIdx]?.name}</p>
          <p className="text-sm text-mute">Toca cuando esté listo</p>
        </button>
      )}
      {panel && <SidePanel onClose={() => setPanel(false)} onEditConcept={active && (!remote || active.ownerId === backend.myId) ? (c) => { const next = { ...active, concept: c }; void backend.saveCharacter(next).then(() => useSession.getState().apply({ table: 'characters', row: next })).catch((e: Error) => useSession.getState().setBusy(false, e.message)); } : undefined} ch={active} clocks={snap.clocks} entities={snap.entities} rolls={snap.rolls} players={snap.players} meId={backend.myId} extra={<>{mine.length > 1 && !isPass && <div className="mt-3">{mine.map((c) => <button key={c.id} className="chip mr-1" onClick={() => setActive(c.id)}>{c.name}</button>)}</div>}{room && <RoomShare code={room.code} />}</>} />}
      {rollPlan && <Suspense fallback={null}><RollOverlay plan={rollPlan.plan} onClose={(o) => void onRollDone(o)} /></Suspense>}
    </div>
  );
}
