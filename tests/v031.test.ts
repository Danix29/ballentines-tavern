import 'fake-indexeddb/auto';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { Message } from '@/core/schemas/state';
import type { SessionBackend, SessionSnapshot } from '@/features/session/backend';
import { useSession } from '@/store/session';

const msg = (id: string, t: number): Message => ({ id, campaignId: 'c', channel: 'ic', role: 'player', kind: 'msg', authorId: 'u', authorName: 'u', text: id, visibility: 'public', recipientId: null, chapter: 1, createdAt: t, meta: null });

describe('resync: deduplica pending:<uuid> ya confirmados', () => {
  it('quita el provisional confirmado y conserva el pendiente', () => {
    const base = { campaignId: 'c', messages: [msg('pending:abc', 5), msg('pending:xyz', 6)], online: ['x'] } as unknown as SessionSnapshot;
    useSession.setState({ snap: base });
    useSession.getState().apply({ table: 'resync', row: { ...base, messages: [msg('abc', 4)], online: [] } as SessionSnapshot });
    const s = useSession.getState().snap!;
    expect(s.messages.map((m) => m.id)).toEqual(['abc', 'pending:xyz']);
    expect(s.online).toEqual(['x']);
  });
});

describe('TTS nativo detenido a propósito', () => {
  it('si speak rechaza tras stopSpeaking no avisa de problema y deja speakingId nulo', async () => {
    vi.resetModules();
    let rejectSpeak: (e: Error) => void = () => undefined;
    vi.doMock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true, isPluginAvailable: () => true } }));
    vi.doMock('@capacitor-community/text-to-speech', () => ({
      TextToSpeech: { stop: vi.fn(async () => undefined), speak: vi.fn(() => new Promise((_, rej) => { rejectSpeak = rej; })) },
    }));
    const tts = await import('@/services/tts');
    const onProblem = vi.fn();
    const p = tts.speakMessage('m1', 'Hola mundo.', onProblem);
    await vi.waitFor(() => expect(tts.useTts.getState().speakingId).toBe('m1'));
    await new Promise((r) => setTimeout(r, 0));
    tts.stopSpeaking();
    rejectSpeak(new Error('interrumpido'));
    await p;
    expect(onProblem).not.toHaveBeenCalled();
    expect(tts.useTts.getState().speakingId).toBeNull();
    vi.doUnmock('@capacitor/core');
    vi.doUnmock('@capacitor-community/text-to-speech');
  });
});

describe('RhythmBar en "esperar"', () => {
  it('el anfitrión ve los 3 chips y ningún botón Resolver turno ahora', async () => {
    const { RhythmBar } = await import('@/features/session/RhythmBar');
    const snap = { config: { rhythm: 'esperar' }, room: { hostId: 'h', pace: 'asincrono', turnState: 'idle' }, players: [{ id: 'h', role: 'host' }], online: [] } as unknown as SessionSnapshot;
    const html = renderToStaticMarkup(createElement(RhythmBar, { snap, backend: { myId: 'h' } as SessionBackend, onError: () => undefined }));
    for (const l of ['Híbrido', 'Directo', 'Esperar a todos']) expect(html).toContain(l);
    expect(html).not.toContain('Resolver turno ahora');
    const directo = renderToStaticMarkup(createElement(RhythmBar, { snap: { ...snap, config: { rhythm: 'directo' } } as unknown as SessionSnapshot, backend: { myId: 'h' } as SessionBackend, onError: () => undefined }));
    expect(directo.match(/Resolver turno ahora/g)).toHaveLength(1);
  });
});
