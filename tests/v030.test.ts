import 'fake-indexeddb/auto';
import fs from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { chunkText, splitSpeech, speakMessage, stopSpeaking, useTts } from '@/services/tts';
import { useSession } from '@/store/session';
import type { Message } from '@/core/schemas/state';
import type { SessionSnapshot } from '@/features/session/backend';
import { CHANGELOG } from '@/core/changelog';

const read = (p: string) => fs.readFileSync(p, 'utf8');
const msg = (id: string, t: number): Message => ({ id, campaignId: 'c', channel: 'ic', role: 'player', kind: 'msg', authorId: 'u', authorName: 'u', text: id, visibility: 'public', recipientId: null, chapter: 1, createdAt: t, meta: null });

describe('TTS: troceado y carrera de lecturas', () => {
  it('ningún fragmento supera 220 caracteres, ni con una frase interminable', () => {
    const long = `${'palabra '.repeat(80)}fin. Otra frase corta! ¿Y otra? Sí; vale.`;
    const parts = chunkText(long);
    expect(parts.length).toBeGreaterThan(2);
    expect(parts.every((p) => p.length <= 220)).toBe(true);
    expect(splitSpeech(long).every((p) => p.text.length <= 220)).toBe(true);
  });
  it('stopSpeaking invalida una lectura que aún esperaba a las voces', async () => {
    const spoken: string[] = [];
    const synth = { getVoices: () => [], cancel: vi.fn(), speak: (u: { text: string }) => spoken.push(u.text), addEventListener: vi.fn(), removeEventListener: vi.fn() };
    vi.stubGlobal('window', { speechSynthesis: synth });
    vi.stubGlobal('SpeechSynthesisUtterance', class { text: string; constructor(t: string) { this.text = t; } });
    vi.useFakeTimers();
    const p = speakMessage('m1', 'Texto', () => undefined);
    stopSpeaking(); // antes de que acaben los 1,2 s de espera de voces
    await vi.advanceTimersByTimeAsync(1500);
    await p;
    expect(spoken).toHaveLength(0);
    expect(useTts.getState().speakingId).toBeNull();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
});

describe('resync del store', () => {
  it('conserva mensajes optimistas pending:* y la presencia actual', () => {
    const base = { campaignId: 'c', messages: [msg('pending:1', 5), msg('a', 1)], online: ['x'] } as unknown as SessionSnapshot;
    useSession.setState({ snap: base });
    useSession.getState().apply({ table: 'resync', row: { ...base, messages: [msg('a', 1), msg('b', 3)], online: [] } as SessionSnapshot });
    const s = useSession.getState().snap!;
    expect(s.messages.map((m) => m.id)).toEqual(['a', 'b', 'pending:1']);
    expect(s.online).toEqual(['x']);
  });
});

describe('cableado de la auditoría 0.2.3 y activos', () => {
  it('Toast vive en la raíz de App y RhythmBar ya no se oculta en "esperar"', () => {
    expect(read('src/App.tsx')).toMatch(/<Toast \/><Suspense/);
    expect(read('src/features/session/SessionScreen.tsx')).not.toMatch(/rhythm !== 'esperar' && <RhythmBar/);
    expect(read('src/features/session/SessionScreen.tsx')).toMatch(/cancelTurn\(\); stopSpeaking\(\)/);
  });
  it('turnService separa el carril de susurros del turno público', () => {
    const s = read('src/features/session/turnService.ts');
    expect(s).toMatch(/whisperRunning/);
    expect(s).toMatch(/whisperController\?\.abort\(\)/);
  });
  it('icono: SVG válidos (sin enlaces markdown), monocromo y manifiesto con fondo negro', () => {
    for (const f of ['foreground', 'background', 'monochrome']) {
      const svg = read(`assets/icon-${f}.svg`);
      expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
      expect(svg).not.toMatch(/\]\(/);
    }
    expect(read('android/app/src/main/res/values/ic_launcher_background.xml')).toContain('#000000');
    expect(read('android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml')).toContain('ic_launcher_monochrome');
    expect(JSON.parse(read('public/manifest.webmanifest')).background_color).toBe('#000000');
    expect(fs.existsSync('public/icon-512.png')).toBe(true);
  });
  it('0.3.0 en package.json y changelog', () => {
    expect(JSON.parse(read('package.json')).version).toMatch(/^0\.3\./);
    expect(CHANGELOG.some((c) => c.version === '0.3.0')).toBe(true);
  });
});
