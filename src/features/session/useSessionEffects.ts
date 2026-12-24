import { useEffect, useRef, useState, type RefObject } from 'react';
import { EMPTY_COMBAT, type Combat } from '@/core/initiative';
import { log } from '@/core/logger';
import { needsOpening } from '@/core/opening';
import type { Character } from '@/core/schemas/state';
import { SETTINGS } from '@/core/templates';
import { tensionGain, tensionOf } from '@/core/tension';
import { applyWorldAccent } from '@/core/world';
import { setTension, suggestAmbient } from '@/services/ambient';
import { notifyTurn } from '@/services/notify';
import { isSfx, playSfx } from '@/services/sfx';
import { kv, loadJson } from '@/services/storage/prefs';
import { keyRing } from '@/store/runtime';
import { useSession } from '@/store/session';
import { useSettings } from '@/store/settings';
import { writeJournal } from './journal';
import { directorDeps, triggerDirector } from './turnService';

/** Cuenta atrás de la espera y aviso de «sigue escribiendo» a los 15 s. */
export function useWaiting(wait: number | null, busy: boolean): { now: number; slow: boolean } {
  const [now, setNow] = useState(Date.now());
  const [slow, setSlow] = useState(false);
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
  return { now, slow };
}

/** Lo que ocurre alrededor de la partida sin pintar nada: apertura, acento del mundo, diario, avisos y sonido. */
export function useSessionEffects(me: { id: string }, nickname: string, illustrate: RefObject<(() => Promise<unknown>) | null>): void {
  const snap = useSession((s) => s.snap);
  const backend = useSession((s) => s.backend);
  const fastModel = useSettings((s) => s.fastModel);
  const adaptive = useSettings((s) => s.adaptiveAmbient ?? false);
  const openedFor = useRef<string | null>(null);
  const lastChapter = useRef<number | null>(null);
  const lastNarrCount = useRef<number | null>(null);
  // Apertura vacía (la escena inicial falló, p. ej. por un 503): al entrar se vuelve a generar sola.
  const campaignId = snap?.campaignId;
  const openingNeeded = !!snap && needsOpening(snap.messages);
  const isDemo = snap?.config.demo ?? false;
  const localBackend = backend?.kind === 'local';
  useEffect(() => {
    if (!campaignId || !localBackend || !openingNeeded || openedFor.current === campaignId || !(isDemo || keyRing.hasAny())) return;
    openedFor.current = campaignId;
    void triggerDirector({ id: backend?.myId ?? '', name: nickname });
  }, [campaignId, localBackend, openingNeeded, isDemo, backend?.myId, nickname]);
  const chapterNow = snap?.config.chapter;
  const seenChapter = useRef<{ id?: string; chapter?: number }>({});
  useEffect(() => {
    const prev = seenChapter.current;
    seenChapter.current = { id: campaignId, chapter: chapterNow };
    if (prev.id === campaignId && prev.chapter !== undefined && chapterNow !== undefined && chapterNow > prev.chapter && kv.getItem('bt.autoArt') === '1') void illustrate.current?.();
  }, [campaignId, chapterNow, illustrate]);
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

  // Efectos del anfitrión: solo los que llegan con la partida abierta y con los sonidos activados.
  const lastSfx = snap?.messages.reduce((t, m) => (m.meta?.sfx ? Math.max(t, m.createdAt) : t), 0) ?? 0;
  const heard = useRef<{ id?: string; at: number }>({ at: 0 });
  useEffect(() => {
    const fresh = heard.current.id === campaignId && lastSfx > heard.current.at;
    heard.current = { id: campaignId, at: lastSfx };
    const m = fresh ? useSession.getState().snap?.messages.find((x) => x.meta?.sfx && x.createdAt === lastSfx) : undefined;
    if (m && m.authorId !== me.id && isSfx(m.meta?.sfx) && useSettings.getState().sound) playSfx(m.meta.sfx);
  }, [campaignId, lastSfx, me.id]);

  const clocks = snap?.clocks;
  const characters = snap?.characters;
  useEffect(() => {
    if (!adaptive || !clocks || !characters) return setTension(0);
    const fighting = loadJson<Combat>(`bt.combat.${campaignId}`, EMPTY_COMBAT).fighters.length > 0;
    setTension(tensionGain(tensionOf({ clocks, characters, fighting })));
  }, [adaptive, clocks, characters, narrCount, campaignId]);
  useEffect(() => () => setTension(0), []);
}

/** En salas online solo se escribe el diario de los propios personajes. */
const remoteOwner = (s: { room: unknown }, _c: Character): boolean => !!s.room;
