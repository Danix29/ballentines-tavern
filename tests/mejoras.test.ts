import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHANGELOG } from '@/core/changelog';
import { createBackStack } from '@/core/backStack';
import { credentialsError } from '@/core/credentials';
import { nextFocusIndex } from '@/core/focusTrap';
import { humanError, isChunkLoadError } from '@/core/humanError';
import { submitsMessage } from '@/core/keys';
import { redact } from '@/core/logger';
import { meterPercent } from '@/core/meter';
import { inviteUrl, normalizeRoomCode } from '@/core/roomCode';
import { pickStartTab } from '@/core/startTab';
import { toastDuration } from '@/core/toastDuration';
import { restoreTray } from '@/features/dice3d/trayMemory';
import { parseRoomLink } from '@/core/roomLink';

const read = (p: string) => fs.readFileSync(p, 'utf8');

describe('pila de Atrás y Escape', () => {
  it('cierra primero lo último que se abrió', () => {
    const s = createBackStack();
    const log: string[] = [];
    const offScreen = s.push({ run: () => log.push('pantalla'), escape: false });
    const offModal = s.push({ run: () => log.push('modal'), escape: true });
    expect(s.back('button')).toBe(true);
    offModal();
    expect(s.back('button')).toBe(true);
    offScreen();
    expect(s.back('button')).toBe(false);
    expect(log).toEqual(['modal', 'pantalla']);
  });
  it('Escape no saca de una pantalla y retirar dos veces no rompe nada', () => {
    const s = createBackStack();
    const off = s.push({ run: () => undefined, escape: false });
    s.push({ run: () => undefined, escape: true })();
    expect(s.back('escape')).toBe(false);
    off();
    off();
    expect(s.size()).toBe(0);
  });
});

describe('diálogos, barras y avisos', () => {
  it('el foco da la vuelta en los extremos y no se toca en medio', () => {
    expect(nextFocusIndex(2, 3, false)).toBe(0);
    expect(nextFocusIndex(0, 3, true)).toBe(2);
    expect(nextFocusIndex(1, 3, false)).toBeNull();
    expect(nextFocusIndex(-1, 3, false)).toBe(0);
    expect(nextFocusIndex(-1, 3, true)).toBe(2);
    expect(nextFocusIndex(0, 0, false)).toBeNull();
  });
  it('las barras nunca salen de 0..100', () => {
    expect([meterPercent(5, 10), meterPercent(15, 10), meterPercent(-1, 10), meterPercent(1, 0), meterPercent(NaN, 10)]).toEqual([50, 100, 0, 0, 0]);
  });
  it('los avisos largos duran más, con tope', () => {
    expect(toastDuration('ok', false)).toBe(4000);
    expect(toastDuration('x'.repeat(500), false)).toBe(12_000);
    expect(toastDuration('ok', true)).toBe(8000);
  });
});

describe('entradas y errores', () => {
  it('Enter envía salvo con Shift o componiendo', () => {
    expect(submitsMessage({ key: 'Enter' })).toBe(true);
    expect(submitsMessage({ key: 'Enter', shiftKey: true })).toBe(false);
    expect(submitsMessage({ key: 'Enter', nativeEvent: { isComposing: true } })).toBe(false);
    expect(submitsMessage({ key: 'Enter', nativeEvent: { keyCode: 229 } })).toBe(false);
    expect(submitsMessage({ key: 'a' })).toBe(false);
  });
  it('el código de sala admite enlaces pegados y limpia basura', () => {
    expect(normalizeRoomCode(' ab-cd e ')).toBe('ABCDE');
    expect(normalizeRoomCode('bt://join/xy12z')).toBe('XY12Z');
    expect(normalizeRoomCode('https://danix29.github.io/ballentines-tavern/?sala=qwert')).toBe('QWERT');
    expect(normalizeRoomCode('abcdefghijkl')).toHaveLength(8);
  });
  it('el enlace de invitación lo entiende la propia app', () => {
    const url = inviteUrl('https://example.test/app/?x=1#a', 'AUHKE');
    expect(url).toBe('https://example.test/app/?sala=AUHKE');
    expect(parseRoomLink(new URL(url).search)).toBe('AUHKE');
  });
  it('traduce los errores habituales y respeta los propios', () => {
    expect(humanError(new TypeError('Failed to fetch'))).toMatch(/Sin conexión/);
    expect(humanError(new Error('Invalid login credentials'))).toMatch(/incorrectos/);
    expect(humanError(new Error('La sala no existe'))).toBe('La sala no existe');
    expect(humanError(undefined)).toMatch(/Algo ha fallado/);
    expect(isChunkLoadError('Failed to fetch dynamically imported module: x.js')).toBe(true);
    expect(isChunkLoadError('otro')).toBe(false);
  });
  it('valida correo y contraseña antes de llamar al servidor', () => {
    expect(credentialsError('mal', '123456')).toMatch(/correo/);
    expect(credentialsError('a@b.es', '123')).toMatch(/6 caracteres/);
    expect(credentialsError(' a@b.es ', '123456')).toBeNull();
  });
  it('el registro no deja escapar más tipos de secreto', () => {
    const secrets = [`AQ.${'a'.repeat(30)}`, `sb_secret_${'b'.repeat(20)}`, `Bearer ${'c'.repeat(30)}`, `?key=${'d'.repeat(30)}`, `&mando=${'e'.repeat(32)}`];
    for (const s of secrets) expect(redact(`x ${s} y`)).toContain('[REDACTED]');
    expect(redact('una frase normal ?sala=ABCDE')).toBe('una frase normal ?sala=ABCDE');
  });
});

describe('estado recordado', () => {
  const tabs = ['Jugar', 'Dados', 'Mesas'] as const;
  it('manda el acceso directo, luego lo último usado y si no la primera', () => {
    expect(pickStartTab(tabs, '?tab=dados', 'Mesas')).toBe('Dados');
    expect(pickStartTab(tabs, '?tab=nada', 'Mesas')).toBe('Mesas');
    expect(pickStartTab(tabs, '', null)).toBe('Jugar');
  });
  it('la bandeja de dados ignora datos raros', () => {
    expect(restoreTray('["d6","d99","d6"]')).toEqual(['d6', 'd6']);
    expect(restoreTray('{"a":1}')).toEqual(['d20']);
    expect(restoreTray('[]')).toEqual(['d20']);
    expect(restoreTray(null)).toEqual(['d20']);
    expect(restoreTray(JSON.stringify(Array(50).fill('d4')))).toHaveLength(20);
  });
});

describe('cableado móvil', () => {
  it('el zoom no está bloqueado y la zona segura no se duplica', () => {
    expect(read('index.html')).not.toMatch(/user-scalable=no|maximum-scale/);
    expect(read('src/index.css')).not.toMatch(/padding-top: env\(safe-area-inset-top\); padding-bottom: env\(safe-area-inset-bottom\);\n\}/);
    expect(read('tailwind.config.js')).toMatch(/hoverOnlyWhenSupported: true/);
  });
  it('el manifiesto sigue siendo JSON válido y sus accesos apuntan a pestañas reales', () => {
    const m = JSON.parse(read('public/manifest.webmanifest')) as { shortcuts: { url: string }[] };
    const shell = read('src/features/home/Shell.tsx');
    for (const s of m.shortcuts) expect(shell).toContain(`'${new URLSearchParams(s.url.split('?')[1]).get('tab')}'`);
  });
  it('el arranque conecta Atrás y Escape', () => {
    expect(read('src/main.tsx')).toMatch(/initBackNavigation\(\)/);
  });
});

describe('1.3.1 · versión', () => {
  it('package.json y las novedades coinciden', () => {
    expect(JSON.parse(read('package.json')).version).toBe('1.3.1');
    expect(CHANGELOG[0]!.version).toBe('1.3.1');
  });
});
