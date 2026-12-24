import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { combineAdvantage, type RollOutcome } from '@/core/rules/d20';
import { getEngine } from '@/core/rules/engine';
import { TRAIT_LABEL, type Character, type RollRecord, type TraitKey, type WorldEntity } from '@/core/schemas/state';
import { pendingHelpFor, polls as derivePolls, sceneFor, computeWorldClock, formatClockShort } from '@/core/derive';
import { buildSections } from '@/core/memory/memory';
import type { RollPlan } from '@/features/dice3d/RollOverlay';
import { generateImage, scenePrompt } from '@/features/media/portrait';
import { ActionsSheet } from '@/features/actions/ActionsSheet';
import type { ActionCtx } from '@/features/actions/types';
import { notifyTurn } from '@/services/notify';
import { useSession } from '@/store/session';
import { useRuntime, keyRing } from '@/store/runtime';
import { useSettings } from '@/store/settings';
import { AmbientBackdrop } from '@/ui/AmbientBackdrop';
import { turnIndicator } from '@/core/hostControl';
import { ErrorBoundary } from '@/ui/ErrorBoundary';
import { IconBack, IconBook, IconCards, IconClose, IconD20, IconEye, IconGear, IconImage, IconPlus, IconSheet, IconWhisper } from '@/ui/icons';
import { useMediaQuery } from '@/ui/useMediaQuery';
import { useSwipe } from '@/ui/useSwipe';
import { applyWorldAccent } from '@/core/world';
import { SETTINGS } from '@/core/templates';
import { useProfile } from '@/store/profile';
import { log } from '@/core/logger';
import { ChatLog } from './ChatLog';
import { Composer, makePrefill, type Prefill } from './Composer';
import { RoundBar } from './RoundBar';
import { RhythmBar } from './RhythmBar';
import { Lobby } from './Lobby';
import { hybridReady, lobbyActive, rhythmOf } from '@/core/hybrid';
import { speakMessage, stopSpeaking } from '@/services/tts';
import { suggestAmbient } from '@/services/ambient';
import { closeProjection, openProjection, usePresentation } from '@/features/presentation/store';
import { needsOpening } from '@/core/opening';
import { useToast } from '@/services/notify';
import { startRoomMatch } from './flows';
import { PANEL_TABS, PanelBody, SidePanel } from './panels';
import { RoomShare } from '@/features/multiplayer/RoomShare';
import { cancelTurn, collectPendingInput, directorDeps, isWhisperRunning, triggerDirector } from './turnService';
import { itemBonus } from '@/core/inventory';
import { loadPack } from '@/services/pack';
import { countReactions } from '@/core/shared';
import { kv } from '@/services/storage/prefs';
import { useBack } from '@/services/back';
import { useAutoDirector } from './useAutoDirector';
import { writeJournal } from './journal';
import type { TurnInput } from './director';

// Three.js + cannon-es se cargan bajo demanda (chunk aparte): arranque más ligero y OTA más pequeño.
const RollOverlay = lazy(() => import('@/features/dice3d/RollOverlay').then((m) => ({ default: m.RollOverlay })));
const SessionProjection = lazy(() => import('@/features/presentation/SessionProjection'));
const FreeRoller = lazy(() => import('@/features/dice3d/FreeRoller').then((m) => ({ default: m.FreeRoller })));

type PanelTab = (typeof PANEL_TABS)[number];

export function SessionScreen({ onExit, onOpenSettings }: { onExit: () => void; onOpenSettings: () => void }) {
  const { snap, backend, busy, error, wait, activeCharacterId, setActive } = useSession();
  const openedFor = useRef<string | null>(null);
  const illustrateRef = useRef<(() => Promise<unknown>) | null>(null);
  const nickname = useSettings((s) => s.nickname) || 'Viajero';
  const readMode = useSettings((s) => s.readMode);
  const hand = useSettings((s) => s.hand);
  const fastModel = useSettings((s) => s.fastModel);
  const setSettings = useSettings((s) => s.set);
  const tokensIn = useRuntime((s) => s.tokensIn);
  const tokensOut = useRuntime((s) => s.tokensOut);
  const calls = useRuntime((s) => s.calls);
  const profile = useProfile();
  const wide = useMediaQuery('(min-width: 1024px)');
  const [tab, setTab] = useState<'ic' | 'ooc'>('ic');
  const [sceneTab, setSceneTab] = useState<string>('todos');
  const [panel, setPanel] = useState<PanelTab | null>(null);
  const [dockTab, setDockTab] = useState<PanelTab>('Ficha');
  const [dice, setDice] = useState(false);
  const [actions, setActions] = useState(false);
  const [immersive, setImmersive] = useState(false);
  const [rollPlan, setRollPlan] = useState<{ plan: RollPlan; ch: Character; trait: TraitKey; reason: string } | null>(null);
  const [extraRoll, setExtraRoll] = useState<{ plan: RollPlan; resolve: (o: RollOutcome | null) => void } | null>(null);
  const [whisperPrivate, setWhisperPrivate] = useState(false);
  const [focusSignal, setFocusSignal] = useState(0);
  const projecting = usePresentation((s) => s.open);
  const toast = (m: string, action?: { label: string; run: () => void }) => useToast.getState().show(m, action);
  const [prefill, setPrefill] = useState<Prefill | null>(null);
  const [oocPrefill, setOocPrefill] = useState<Prefill | null>(null);
  const [passIdx, setPassIdx] = useState(0);
  const [privacy, setPrivacy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [slow, setSlow] = useState(false);
  const [sceneImg, setSceneImg] = useState<string | null>(null);
  const lastTyping = useRef(0);
  const lastChapter = useRef<number | null>(null);
  const lastNarrCount = useRef<number | null>(null);
  const me = useMemo(() => ({ id: backend?.myId ?? '', name: nickname }), [backend?.myId, nickname]);
  useAutoDirector(me);
  useBack(onExit, true, false);
  useBack(() => setPanel(null), !!panel);
  useBack(() => setImmersive(false), immersive);
  useBack(() => closeProjection(), projecting);
  useBack(() => undefined, !!rollPlan || !!extraRoll || privacy, false);
  const swipe = useSwipe((dir) => setPanel(dir === 'left' ? 'Ficha' : 'Relojes'));

  // El reloj solo corre durante la cuenta atrás: sin esto toda la partida se repintaba cada segundo.
  useEffect(() => {
    if (!wait) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [wait]);
  useEffect(() => {
    setSlow(false);
    if (!busy) return;
    const t = setTimeout(() => setSlow(true), 15_000);
    return () => clearTimeout(t);
  }, [busy]);
  useEffect(() => void backend?.announceKey(keyRing.hasAny()), [backend]);
  // Apertura vacía (la escena inicial falló, p. ej. por un 503): al entrar se vuelve a generar sola.
  const campaignId = snap?.campaignId;
  const openingNeeded = !!snap && needsOpening(snap.messages);
  const localBackend = backend?.kind === 'local';
  useEffect(() => {
    if (!campaignId || !localBackend || !openingNeeded || openedFor.current === campaignId || !keyRing.hasAny()) return;
    openedFor.current = campaignId;
    void triggerDirector({ id: backend?.myId ?? '', name: nickname });
  }, [campaignId, localBackend, openingNeeded, backend?.myId, nickname]);
  const chapterNow = snap?.config.chapter;
  const seenChapter = useRef<{ id?: string; chapter?: number }>({});
  useEffect(() => {
    const prev = seenChapter.current;
    seenChapter.current = { id: campaignId, chapter: chapterNow };
    if (prev.id === campaignId && prev.chapter !== undefined && chapterNow !== undefined && chapterNow > prev.chapter && kv.getItem('bt.autoArt') === '1') void illustrateRef.current?.();
  }, [campaignId, chapterNow]);
  const settingId = snap?.config.settingId;
  useEffect(() => {
    const world = SETTINGS.find((t) => t.id === settingId);
    applyWorldAccent(world?.accent);
    if (world) suggestAmbient(world.ambient);
    return () => applyWorldAccent(undefined);
  }, [settingId]);

  // Diario en primera persona: al cerrarse un capítulo, cada dispositivo escribe el de sus propios personajes.
  const chapter = snap?.config.chapter;
  useEffect(() => {
    const s = useSession.getState().snap;
    if (!s || chapter === undefined) return;
    const prev = lastChapter.current;
    lastChapter.current = chapter;
    if (prev === null || chapter <= prev || !keyRing.hasAny()) return;
    const mineChars = s.characters.filter((c) => !remoteOwner(s, c) || c.ownerId === useSession.getState().backend?.myId);
    for (const c of mineChars) void writeJournal(directorDeps(), fastModel, c, prev, s.messages, s.campaignId).catch((e: Error) => log.warn('journal', e.message));
  }, [chapter, fastModel]);

  // Avisos de turno: nueva respuesta del Director (de otro dispositivo o con la app en segundo plano).
  const narrCount = snap?.messages.filter((m) => m.role === 'narrator' && m.visibility === 'public' && m.kind === 'msg').length ?? 0;
  useEffect(() => {
    const prev = lastNarrCount.current;
    lastNarrCount.current = narrCount;
    if (prev === null || narrCount <= prev) return;
    const last = [...(useSession.getState().snap?.messages ?? [])].reverse().find((m) => m.role === 'narrator' && m.visibility === 'public');
    if (last && (last.authorId !== me.id || document.visibilityState === 'hidden')) void notifyTurn(snap?.config.title ?? 'Ballentine\'s Tavern', 'El Director ha respondido');
  }, [narrCount, me.id, snap?.config.title]);
  const roundNo = snap?.room?.roundNo;
  const prevRound = useRef<number | null>(null);
  useEffect(() => {
    const prev = prevRound.current;
    prevRound.current = roundNo ?? null;
    // Solo cuando la ronda avanza de verdad: no al abrir la sala ni al volver a montar la pantalla.
    if (prev !== null && roundNo && roundNo > prev) void notifyTurn(snap?.config.title ?? 'Ballentine\'s Tavern', `Ronda ${roundNo}: ya puedes actuar`);
  }, [roundNo]); // eslint-disable-line react-hooks/exhaustive-deps
  // Al salir de la sesión se cancelan las esperas de 30 s y los reintentos en curso.
  useEffect(() => () => { cancelTurn(); stopSpeaking(); closeProjection(); }, []);

  const messages = useMemo(() => snap?.messages ?? [], [snap?.messages]);
  const pendingRoll = useMemo(() => {
    const last = [...messages].reverse().find((m) => m.role === 'narrator' && m.visibility === 'public' && m.kind === 'msg');
    if (!last?.meta?.rollRequest) return null;
    return messages.some((m) => m.kind === 'roll' && m.createdAt > last.createdAt) ? null : last.meta.rollRequest;
  }, [messages]);
  const reactions = useMemo(() => countReactions(messages), [messages]);
  const pollViews = useMemo(() => derivePolls(messages), [messages]);
  const tokens = useMemo(() => (snap ? buildSections({ messages: snap.messages, entities: snap.entities, recentTurns: snap.config.recentTurns }, snap.config, snap.characters, snap.clocks).tokensEstimate : 0), [snap?.messages, snap?.entities, snap?.config, snap?.characters, snap?.clocks]); // eslint-disable-line react-hooks/exhaustive-deps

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
  const split = snap.config.split;
  const allFailed = !!room && room.turnState === 'awaiting_ai' && !room.lockHolder && room.failedPlayers.length > 0 && snap.players.filter((p) => p.hasKey).every((p) => room.failedPlayers.includes(p.id));
  const engine = getEngine(snap.config.ruleSystem);
  const accent = SETTINGS.find((t) => t.id === snap.config.settingId)?.accent;
  const clockText = formatClockShort(computeWorldClock(messages, snap.config.worldStart));
  const rhythm = room ? rhythmOf(snap.config, room.pace) : 'directo';

  const post = (text: string, channel: 'ic' | 'ooc', visibility: 'public' | 'private' = 'public', meta: Parameters<typeof backend.postMessage>[0]['meta'] = null, kind: 'msg' | 'system' = 'msg') =>
    backend.postMessage({
      campaignId: snap.campaignId, channel, role: kind === 'system' && !meta?.poll ? 'system' : 'player', kind, authorId: backend.myId,
      authorName: channel === 'ic' ? authorName : nickname, text, visibility, recipientId: null, chapter: snap.config.chapter,
      meta: channel === 'ic' && split.length ? { ...meta, scene: sceneFor(split, active?.id) } : meta,
    });

  /** Reintento (ordenador o mando del anfitrión): limpia el error visible antes de volver a pedir el turno. */
  const retryTurn = () => {
    useSession.getState().setBusy(false, null);
    void (remote ? backend.requestTurn() : triggerDirector(me, collectPendingInput(snap)));
  };

  const sendIC = async (text: string) => {
    try {
      if (mode === 'asincrono') {
        await backend.submitAction(text, authorName);
        await post(text, 'ic');
        return;
      }
      if (!remote && !isPass) {
        // Solitario local: si el turno falla o se cancela, el mensaje no se queda huérfano; vuelve a la caja de texto.
        const sent = await post(text, 'ic');
        const outcome = await triggerDirector(me);
        if (outcome !== 'done') {
          await backend.deleteMessage?.(sent.id);
          setPrefill(makePrefill(text));
        }
        return;
      }
      const posted = await post(text, 'ic');
      if (remote) {
        // Híbrido: se resuelve cuando han actuado todos los conectados; los ausentes nunca bloquean.
        if (rhythm === 'hibrido' && !hybridReady([...messages, posted], snap.players, snap.online, backend.myId)) return;
        return void (await backend.requestTurn());
      }
      if (isPass) {
        if (passIdx < snap.characters.length - 1) setPassIdx(passIdx + 1);
        else { setPassIdx(0); void triggerDirector(me, { activeCharacterName: snap.characters[0]?.name }); }
        setPrivacy(true);
        return;
      }
      void triggerDirector(me);
    } catch (e) {
      toast((e as Error).message);
    }
  };

  /** Mesa (OOC): en solitario siempre consulta al Director (fastModel); en línea, o susurro privado con IA, o chat de grupo sin IA. */
  const sendOOC = async (text: string) => {
    if ((!remote || whisperPrivate) && isWhisperRunning()) {
      toast('El Director está respondiendo a tu susurro anterior.');
      setOocPrefill(makePrefill(text));
      return;
    }
    try {
      if (!remote || whisperPrivate) {
        const sent = await post(text, 'ooc', 'private');
        const outcome = await triggerDirector(me, { whisper: { id: backend.myId, name: nickname, text }, actions: [] });
        if (outcome !== 'done' && backend.deleteMessage) {
          await backend.deleteMessage(sent.id);
          setOocPrefill(makePrefill(text));
        }
      } else await post(text, 'ooc');
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const startRoll = () => {
    if (!pendingRoll) return;
    const ch = snap.characters.find((c) => c.name.toLowerCase() === (pendingRoll.character ?? '').toLowerCase()) ?? active;
    if (!ch) return;
    const trait = pendingRoll.trait as TraitKey;
    const helped: 'advantage' | 'none' = pendingHelpFor(messages, ch.name) ? 'advantage' : 'none';
    const adv = combineAdvantage([pendingRoll.advantage, engine.advantageFor(ch, trait, pendingRoll.reason), helped]);
    const gear = itemBonus(loadPack(snap.campaignId, ch.id), trait);
    setRollPlan({ ch, trait, reason: pendingRoll.reason, plan: { label: `${ch.name} · ${TRAIT_LABEL[trait]}${gear ? ` · ${gear.name} +${gear.value}` : ''}`, modifier: engine.modifierFor(ch, trait) + (gear?.value ?? 0), advantage: adv, difficulty: pendingRoll.difficulty, reason: pendingRoll.reason, system: snap.config.ruleSystem } });
  };

  const onRollDone = async (o: RollOutcome | null) => {
    const rp = rollPlan;
    setRollPlan(null);
    if (!o || !rp) return;
    const rec: RollRecord = { id: crypto.randomUUID(), campaignId: snap.campaignId, playerId: backend.myId, playerName: rp.ch.name, formula: engine.formula(o.modifier, o.advantage), trait: rp.trait, reason: rp.reason, dice: o.dice, kept: o.kept, modifier: o.modifier, total: o.total, degree: o.degree, advantage: o.advantage, createdAt: Date.now() };
    profile.recordRoll(o.degree);
    if (o.degree === 'critico') profile.addTitle('Mano de Fortuna');
    await backend.recordRoll(rec);
    const label = { pifia: 'PIFIA', fallo: 'Fallo', exito_coste: 'Éxito con coste', exito: 'Éxito', critico: 'CRÍTICO' }[o.degree];
    await backend.postMessage({ campaignId: snap.campaignId, channel: 'ic', role: 'system', kind: 'roll', authorId: backend.myId, authorName: rp.ch.name, text: `${rp.ch.name} — ${TRAIT_LABEL[rp.trait]}: [${o.dice.join(', ')}] ${o.modifier >= 0 ? '+' : ''}${o.modifier} = ${o.total} · ${label} (${rp.reason})`, visibility: 'public', recipientId: null, chapter: snap.config.chapter });
    if (remote) await backend.requestTurn();
    else void triggerDirector(me, { activeCharacterName: rp.ch.name });
  };

  const illustrate = async () => {
    // Una acción puntual nunca usa la tarjeta roja del turno: aviso descartable con acción rápida.
    if (!useSettings.getState().imagesEnabled) return toast('La generación de imágenes está desactivada en Ajustes.', { label: 'Ir a Ajustes', run: onOpenSettings });
    const last = [...messages].reverse().find((m) => m.role === 'narrator' && m.visibility === 'public');
    if (!last) return toast('Aún no hay ninguna escena que ilustrar.');
    try {
      setSceneImg(await generateImage(`scene:${last.id}`, scenePrompt(last.text)));
    } catch (e) {
      toast((e as Error).message);
    }
  };

  illustrateRef.current = illustrate;
  const updateCharacter = async (c: Character) => {
    await backend.saveCharacter(c);
    useSession.getState().apply({ table: 'characters', row: c });
  };
  const saveEntity = async (e: WorldEntity) => {
    await backend.saveEntity(e);
    useSession.getState().apply({ table: 'entities', row: e });
  };
  const canConfig = !remote || room?.hostId === backend.myId;
  const ctx: ActionCtx = {
    snap, backend, me, active, remote,
    post: (text, meta, channel = 'ic', kind = 'msg') => post(text, channel, 'public', meta ?? null, kind === 'system' ? 'system' : 'msg').then(() => undefined),
    trigger: (extra?: Partial<TurnInput>) => void (remote ? backend.requestTurn() : triggerDirector(me, { activeCharacterName: active?.name, ...extra })),
    updateCharacter, saveEntity,
    canConfig,
    patchConfig: (p) => (canConfig ? useSession.getState().patchConfig(p) : toast('Solo el anfitrión puede cambiar esto en una mesa online.')),
    onRoll: (plan) => new Promise((resolve) => setExtraRoll({ plan: { ...plan, advantage: 'none', difficulty: 'normal', system: snap.config.ruleSystem }, resolve })),
    close: () => setActions(false),
    goTo: (id) => goTo(id),
    project: () => { setActions(false); openProjection(); },
  };

  const sceneFilter = (m: (typeof messages)[number]) => sceneTab === 'todos' || !split.length || !m.meta?.scene || m.meta.scene === sceneTab;
  const visible = messages.filter((m) => (tab === 'ic' ? m.channel === 'ic' && m.kind !== 'summary' && sceneFilter(m) : m.channel === 'ooc'));
  const canRoll = pendingRoll && engine.usesDice && !spectator && (!remote || snap.characters.some((c) => c.ownerId === backend.myId));
  const sceneN = messages.filter((m) => m.role === 'narrator' && m.visibility === 'public' && m.chapter === snap.config.chapter).length;
  const markedIds = new Set(profile.moments.filter((x) => x.campaignId === snap.campaignId && x.messageId).map((x) => x.messageId as string));
  const goTo = (id: string) => {
    setActions(false);
    setSceneTab('todos');
    setTab('ic');
    window.dispatchEvent(new Event('bt:show-all'));
    setTimeout(() => document.getElementById(`msg-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
  };
  const mark = (m: { id: string; text: string }) => {
    const on = profile.toggleMoment({ campaign: snap.config.title, campaignId: snap.campaignId, messageId: m.id, author: 'Director', text: m.text.length > 280 ? `${m.text.slice(0, 277)}…` : m.text });
    toast(on ? 'Pasaje marcado. Lo encontrarás en Marcadores (panel) y en Crónicas.' : 'Marcador quitado.');
  };
  const lastNarr = [...messages].reverse().find((m) => m.role === 'narrator' && m.visibility === 'public');
  // Último mensaje IC del jugador sin respuesta posterior del Director (para ofrecer "Editar mensaje").
  const lastIc = [...messages].reverse().find((m) => m.channel === 'ic' && m.visibility === 'public' && m.kind === 'msg');
  const unanswered = lastIc && lastIc.role === 'player' && lastIc.authorId === backend.myId ? lastIc : undefined;
  const quick = lastNarr?.meta?.suggestedActions ?? [];
  const panelProps = {
    onOpenSettings,
    snap, ch: active, meId: backend.myId, accent, tokens, canEdit: !remote || active?.ownerId === backend.myId,
    onEditConcept: !remote || active?.ownerId === backend.myId ? (c: string) => void updateCharacter({ ...active!, concept: c }).catch((e: Error) => useSession.getState().setBusy(false, e.message)) : undefined,
    onUpdateCharacter: (c: Character) => void updateCharacter(c).catch((e: Error) => useSession.getState().setBusy(false, e.message)),
    onResolveThread: (e: WorldEntity) => void saveEntity({ ...e, active: false }),
    onAddPromise: (name: string) => void saveEntity({ id: crypto.randomUUID(), kind: 'hilo', name, summary: `Promesa anotada por ${me.name}`, active: true }),
    onWriteJournal: active ? () => writeJournal(directorDeps(), fastModel, active, snap.config.chapter, messages, snap.campaignId).then(() => undefined) : undefined,
    extra: <>{mine.length > 1 && !isPass && <div className="mt-3">{mine.map((c) => <button key={c.id} className="chip mr-1" onClick={() => setActive(c.id)}>{c.name}</button>)}</div>}{room && <RoomShare code={room.code} />}</>,
  };

  if (remote && lobbyActive(snap.config, messages.length)) return <Lobby snap={snap} backend={backend} onExit={onExit} onStart={() => startRoomMatch(backend, snap, nickname)} />;
  if (dice) return <Suspense fallback={null}><FreeRoller onBack={() => setDice(false)} /></Suspense>;
  const left = hand === 'izquierda';

  return (
    <div className="relative flex h-full">
      <div className="relative flex h-full min-w-0 flex-1 flex-col">
        <AmbientBackdrop settingId={snap.config.settingId} />
        {immersive && <button className="absolute right-3 top-3 z-30 flex h-9 w-9 items-center justify-center rounded-full border border-line bg-bg/80 text-mute" aria-label="Salir de la lectura inmersiva" onClick={() => { setImmersive(false); void document.exitFullscreen?.().catch(() => undefined); }}><IconClose size={16} /></button>}
        {!immersive && (
          <header className="relative z-10 flex items-center gap-1 border-b border-line px-2 py-2">
            <button className="flex h-9 w-9 items-center justify-center rounded-full text-mute" onClick={onExit} aria-label="Salir de la partida"><IconBack size={20} /></button>
            <div className="min-w-0 flex-1 text-center">
              <h1 className="display truncate text-xl leading-tight">{snap.config.title}</h1>
              <p className="truncate text-[10px] uppercase tracking-[0.06em] text-mute">Cap. {snap.config.chapter} · Esc. {Math.max(1, sceneN)} · {clockText}</p>
            </div>
            <div className="flex rounded-xl border border-line p-0.5" role="group" aria-label="Modo de lectura">
              {([['novela', IconBook, 'Modo Novela'], ['tarjetas', IconCards, 'Modo Tarjetas']] as const).map(([id, Ico, label]) => (
                <button key={id} className={`flex h-8 w-8 items-center justify-center rounded-full ${readMode === id ? 'bg-[#18181b] text-fg' : 'text-mute'}`} aria-label={label} aria-pressed={readMode === id} onClick={() => setSettings({ readMode: id })}><Ico size={16} /></button>
              ))}
            </div>
            <button className="flex h-9 w-9 items-center justify-center rounded-full text-mute" onClick={() => { setImmersive(true); void document.documentElement.requestFullscreen?.().catch(() => undefined); }} aria-label="Lectura inmersiva"><IconEye size={20} /></button>
            <button className="chip hidden md:block" onClick={openProjection}>Proyectar</button>
            <button className="flex h-9 w-9 items-center justify-center rounded-full text-mute" onClick={onOpenSettings} aria-label="Ajustes"><IconGear size={20} /></button>
          </header>
        )}
        {!immersive && room && <div className="relative z-10 border-b border-line px-4 py-1.5 text-[11px] uppercase tracking-[0.14em] text-mute">Sala <span className="text-fg">{room.code}</span> · {room.pace === 'directo' ? 'En directo' : 'Asíncrono'} · {snap.players.length} jugadores</div>}
        {!immersive && room && !spectator && <RhythmBar snap={snap} backend={backend} onError={(m) => toast(m)} />}
        {!immersive && room?.pace === 'asincrono' && !spectator && <RoundBar room={room} players={snap.players} actions={snap.actions} meId={backend.myId} onAdvance={(f) => void backend.advanceRound(f)} />}

        {!immersive && (
          <div className="no-scrollbar relative z-10 flex gap-2 overflow-x-auto px-4 py-2">
            {(['ic', 'ooc'] as const).map((t) => <button key={t} aria-pressed={tab === t} className={`chip shrink-0 ${tab === t ? 'chip-on' : ''}`} onClick={() => setTab(t)}>{t === 'ic' ? 'En personaje' : 'Mesa (OOC)'}</button>)}
            {tab === 'ic' && split.length > 0 && (['todos', ...split.map((g) => g.id)] as string[]).map((id) => <button key={id} className={`chip shrink-0 ${sceneTab === id ? 'chip-on' : ''}`} onClick={() => setSceneTab(id)}>{id === 'todos' ? 'Todas las escenas' : (split.find((g) => g.id === id)?.name ?? id)}</button>)}
          </div>
        )}

        <div className="relative z-10 min-h-0 flex-1 overflow-y-auto px-4 pb-4" {...swipe}>
          {sceneImg && <button type="button" className="mb-4 block w-full" aria-label="Cerrar la ilustración" onClick={() => setSceneImg(null)}><img src={sceneImg} alt="Escena ilustrada" decoding="async" className="w-full rounded-2xl" /></button>}
          <ErrorBoundary compact label="historia">
            <ChatLog reactions={reactions} onReact={(to, label) => void backend.postMessage({ campaignId: snap.campaignId, channel: 'ooc', role: 'system', kind: 'system', authorId: backend.myId, authorName: nickname, text: label, visibility: 'public', recipientId: null, chapter: snap.config.chapter, meta: { react: { to, label } } }).catch(() => undefined)} messages={visible} meId={backend.myId} mode={readMode} polls={pollViews} onVote={(pollId, option) => void post('Voto', 'ooc', 'public', { vote: { pollId, option } }, 'system').catch(() => undefined)} onPickAction={(a) => setPrefill(makePrefill(a))} onMark={mark} markedIds={markedIds} onSpeak={(m) => void speakMessage(m.id, m.text, (msg) => toast(msg), { style: SETTINGS.find((t) => t.id === snap.config.settingId)?.tagline })} />
          </ErrorBoundary>
          {wait ? (
            <div className="card mt-4 text-center" role="status" aria-live="polite">
              <p className="narr narr-i">El Director de Juego tiene que pensarlo muy bien… dame 30 segundos.</p>
              <p className="display mt-2 text-4xl tabular-nums">{Math.max(0, Math.ceil((wait - now) / 1000))}</p>
              <button className="btn mt-3 !py-2 text-xs" onClick={cancelTurn}>Cancelar</button>
            </div>
          ) : turnIndicator({ busy, error, awaiting: room?.turnState === 'awaiting_ai', allFailed, waiting: false }) === 'writing' && <p className="mt-4 animate-pulse text-center text-sm italic text-mute" role="status">{slow ? 'El Director sigue escribiendo; las escenas largas tardan un poco más…' : 'El Director está escribiendo…'}</p>}
          {typing.length > 0 && <p className="mt-2 text-xs text-mute">{typing.join(', ')} escribiendo…</p>}
          {(error || allFailed) && (
            <div className="card mt-4 border-danger/50 text-sm">
              <p className="text-danger">{allFailed ? `Nadie puede responder (${room?.lastError ?? 'cuota agotada'}).` : error}</p>
              <div className="mt-2 flex gap-2">
                <button className="btn" onClick={retryTurn}>Reintentar</button>
                {!remote && unanswered && backend.deleteMessage && <button className="btn" onClick={() => void backend.deleteMessage?.(unanswered.id).then(() => { setPrefill(makePrefill(unanswered.text)); useSession.getState().setBusy(false, null); })}>Editar mensaje</button>}
              </div>
            </div>
          )}
          {!keyRing.hasAny() && !spectator && !snap.config.humanGm && <p className="card mt-4 text-sm">Necesitas una API Key de Gemini para que tu móvil dirija turnos. <button className="underline" onClick={onOpenSettings}>Añadir clave</button></p>}
        </div>

        {!immersive && (
          <div className="relative z-10 border-t border-line bg-bg">
            <div className="mx-auto w-full max-w-3xl desk:max-w-4xl">
            {canRoll && (
              <button className="btn-primary mx-3 mt-3 flex w-[calc(100%-1.5rem)] items-center justify-center gap-2" onClick={startRoll}>
                <IconD20 size={18} />Tirar {TRAIT_LABEL[pendingRoll.trait as TraitKey]} · {pendingRoll.reason}
              </button>
            )}
            {spectator ? (
              <p className="p-3 text-center text-sm text-mute">Modo espectador (solo lectura)</p>
            ) : (
              <>
                {tab === 'ic' && quick.length > 0 && !busy && <div className={`no-scrollbar flex gap-2 overflow-x-auto px-3 pt-2 ${left ? 'flex-row-reverse' : ''}`}>{quick.map((a) => <button key={a} className="chip shrink-0" onClick={() => setPrefill(makePrefill(a))}>{a}</button>)}</div>}
                <div className={`flex justify-around px-2 pt-2 text-mute ${left ? 'flex-row-reverse' : ''}`}>
                  {([[IconSheet, 'Ficha', () => (wide ? setDockTab('Ficha') : setPanel('Ficha')), !wide], [IconWhisper, 'Susurro', () => { if (tab === 'ooc') return setTab('ic'); setTab('ooc'); setWhisperPrivate(true); setFocusSignal((n) => n + 1); }, true], [IconD20, 'Dados', () => setDice(true), true], [IconImage, 'Ilustrar', () => void illustrate(), true], [IconPlus, 'Más', () => setActions(true), true]] as const).filter((x) => x[3] || x[1] !== 'Ficha').map(([Ico, label, fn]) => (
                    <button key={label} className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] uppercase tracking-[0.14em] ${label === 'Susurro' && tab === 'ooc' ? 'text-world' : ''}`} onClick={fn}><Ico size={20} />{label}</button>
                  ))}
                </div>
                {tab === 'ooc' && (remote ? (
                  <div className="mx-4 mb-1 flex gap-2" role="group" aria-label="Destino del mensaje">
                    <button className={`chip ${!whisperPrivate ? 'chip-on' : ''}`} aria-pressed={!whisperPrivate} onClick={() => setWhisperPrivate(false)}>Chat de grupo (sin IA)</button>
                    <button className={`chip ${whisperPrivate ? 'chip-on' : ''}`} aria-pressed={whisperPrivate} onClick={() => setWhisperPrivate(true)}>Susurro privado al Director</button>
                  </div>
                ) : <p className="mx-4 mb-1 text-[11px] uppercase tracking-[0.12em] text-mute">Consulta al Director: ajusta ritmo o corrige detalles sin romper la inmersión</p>)}
                {tab === 'ic' ? (
                  <Composer key="ic" draftKey={`${snap.campaignId}.ic`} reversed={left} prefill={prefill} placeholder={isPass ? `Turno de ${authorName}…` : `¿Qué hace ${authorName}?`} disabled={busy} onSend={(t) => { setPrefill(null); void sendIC(t); }} onTyping={() => { if (remote && Date.now() - lastTyping.current > 3000) { lastTyping.current = Date.now(); void backend.setTyping(); } }} />
                ) : (
                  <Composer key="ooc" draftKey={`${snap.campaignId}.ooc`} reversed={left} prefill={oocPrefill} focusSignal={focusSignal} placeholder={remote && !whisperPrivate ? 'Escribe al grupo…' : 'Susurra al Director…'} disabled={false} onSend={(t) => { setOocPrefill(null); void sendOOC(t); }} />
                )}
              </>
            )}
            <p className="px-4 pb-1 text-center text-[10px] uppercase tracking-[0.14em] text-mute">{(tokensIn + tokensOut).toLocaleString('es-ES')} tokens · {calls} llamadas</p>
            </div>
          </div>
        )}
      </div>

      {wide && !immersive && (
        <aside className="relative z-10 hidden w-[26rem] shrink-0 overflow-y-auto border-l border-line p-4 lg:block">
          <div className="no-scrollbar mb-3 flex gap-1 overflow-x-auto">{PANEL_TABS.map((t) => <button key={t} className={`chip whitespace-nowrap ${dockTab === t ? 'chip-on' : ''}`} onClick={() => setDockTab(t)}>{t}</button>)}</div>
          <PanelBody {...panelProps} onClose={() => undefined} tab={dockTab} />
        </aside>
      )}

      {privacy && (
        <button className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-bg px-6 text-center" onClick={() => setPrivacy(false)} autoFocus>
          <p className="text-[11px] uppercase tracking-[0.16em] text-mute">Pantalla de privacidad</p>
          <p className="display my-4 text-5xl leading-tight">Pasa el móvil a {snap.characters[passIdx]?.name}</p>
          <p className="text-sm text-mute">Toca cuando esté listo</p>
        </button>
      )}
      {panel && !wide && <SidePanel {...panelProps} initialTab={panel} onClose={() => setPanel(null)} />}
      {actions && <ActionsSheet ctx={ctx} />}
      {projecting && (
        <Suspense fallback={null}>
          <ErrorBoundary label="proyección" compact>
            <SessionProjection
              snap={snap}
              backend={backend}
              narration={{ id: lastNarr?.id ?? snap.campaignId, text: lastNarr?.text ?? snap.config.premise }}
              image={sceneImg}
              suggestions={quick}
              busy={busy}
              error={error}
              failed={!!error || allFailed}
              onRetry={retryTurn}
              onRoll={canRoll ? startRoll : undefined}
              onSend={(t) => void sendIC(t)}
              onExit={closeProjection}
            />
          </ErrorBoundary>
        </Suspense>
      )}
      {rollPlan && <Suspense fallback={null}><ErrorBoundary compact label="tirada"><RollOverlay plan={rollPlan.plan} onClose={(o) => void onRollDone(o)} /></ErrorBoundary></Suspense>}
      {extraRoll && <Suspense fallback={null}><ErrorBoundary compact label="tirada"><RollOverlay plan={extraRoll.plan} onClose={(o) => { profile.recordRoll(o?.degree); extraRoll.resolve(o); setExtraRoll(null); }} /></ErrorBoundary></Suspense>}
    </div>
  );
}

/** En salas online solo se escribe el diario de los propios personajes. */
const remoteOwner = (s: { room: unknown }, _c: Character): boolean => !!s.room;
