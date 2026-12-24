import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { buildSystemPrompt } from '@/core/gemini/prompts';
import { migrateConfig } from '@/core/models';
import { CampaignConfig } from '@/core/schemas/state';
import { MAX_FACTIONS, addFaction, cleanFactions, editFaction, keepIfEdited, recommendedFactions, removeFaction } from '@/core/factions';
import { NEUTRAL_PROFILE, TONE_AXES, TONE_QUESTIONS, ToneProfile, applyAnswers, toneInstructions, toneSummary } from '@/core/tone';
import { SETTINGS } from '@/core/templates';
import { BLANK_WORLD, worldChoices, worldDefaults } from '@/features/creator/worldChoices';
import { fitHeight, rowsToHeight, type FitTarget } from '@/ui/AutoTextarea';
import { CHANGELOG } from '@/core/changelog';

const legacy = { title: 't', settingId: 's', tone: { crudo: 8, melancolico: 1, epico: 1, distendido: 1, intriga: 1, terror: 1 }, narrationModel: 'a', fastModel: 'b' };

describe('0.9.3 · tono', () => {
  it('las preguntas producen siempre el mismo perfil y cubren los cinco ejes', () => {
    expect(TONE_QUESTIONS.map((q) => q.id).sort()).toEqual([...TONE_AXES].sort());
    const answers = { oscuridad: 3, letalidad: 0, ritmo: 3, humor: 1, estilo: 2 };
    const profile = applyAnswers(NEUTRAL_PROFILE, answers);
    expect(profile).toEqual({ oscuridad: 5, letalidad: 1, ritmo: 5, estilo: 4, humor: 2 });
    expect(applyAnswers(NEUTRAL_PROFILE, answers)).toEqual(profile);
    expect(ToneProfile.parse(profile)).toEqual(profile);
  });
  it('lo no contestado se conserva y un índice inexistente se ignora', () => {
    const base = { ...NEUTRAL_PROFILE, humor: 5 };
    expect(applyAnswers(base, { letalidad: 3 })).toEqual({ ...base, letalidad: 5 });
    expect(applyAnswers(base, { humor: 99 })).toEqual(base);
  });
  it('el perfil neutro no añade instrucciones; los extremos sí, una por eje', () => {
    expect(toneInstructions(NEUTRAL_PROFILE)).toBe('');
    expect(toneInstructions(undefined)).toBe('');
    expect(toneInstructions({ oscuridad: 5, letalidad: 5, ritmo: 1, estilo: 1, humor: 1 }).split('\n')).toHaveLength(5);
    expect(toneSummary({ ...NEUTRAL_PROFILE, oscuridad: 4 })).toMatch(/^El Director narrará una historia sombría, con .+ y algo de humor\.$/);
  });
  it('rechaza valores fuera de 1-5 y completa los ejes ausentes', () => {
    expect(ToneProfile.safeParse({ humor: 6 }).success).toBe(false);
    expect(ToneProfile.parse({ humor: 5 })).toEqual({ ...NEUTRAL_PROFILE, humor: 5 });
  });
  it('una campaña antigua se carga en neutro y su prompt no cambia', () => {
    const parsed = CampaignConfig.parse(legacy);
    expect(parsed.toneProfile).toEqual(NEUTRAL_PROFILE);
    const old: Partial<CampaignConfig> = { ...parsed };
    delete old.toneProfile;
    const migrated = migrateConfig(old as CampaignConfig);
    expect(migrated.changed).toBe(true);
    expect(migrated.value.toneProfile).toEqual(NEUTRAL_PROFILE);
    expect(buildSystemPrompt(old as CampaignConfig)).toBe(buildSystemPrompt(parsed));
    expect(buildSystemPrompt(parsed)).not.toContain('Ajustes de tono');
  });
  it('el prompt del Director incluye el perfil elegido', () => {
    const prompt = buildSystemPrompt(CampaignConfig.parse({ ...legacy, toneProfile: { letalidad: 5 } }));
    expect(prompt).toContain('Ajustes de tono de esta mesa');
    expect(prompt).toContain('Los fallos pueden ser fatales');
  });
});

describe('0.9.3 · facciones', () => {
  it('cada mundo precarga sus tres facciones', () => {
    for (const w of SETTINGS) expect(recommendedFactions(w.factions)).toEqual(w.factions.slice(0, 3));
  });
  it('un mundo en blanco recibe tres por defecto y completa las que falten', () => {
    expect(worldDefaults(BLANK_WORLD).factions).toHaveLength(3);
    const some = recommendedFactions(['Los Míos', '  ']);
    expect(some).toHaveLength(3);
    expect(some[0]).toBe('Los Míos');
  });
  it('editar, quitar y añadir con tope', () => {
    let list = ['a', 'b', 'c'];
    list = editFaction(list, 1, 'B');
    list = removeFaction(list, 0);
    expect(list).toEqual(['B', 'c']);
    for (let i = 0; i < 20; i++) list = addFaction(list);
    expect(list).toHaveLength(MAX_FACTIONS);
  });
  it('sanea vacías, repetidas y el exceso', () => {
    expect(cleanFactions([' A ', '', '   ', 'a', 'B'])).toEqual(['A', 'B']);
    expect(cleanFactions(Array.from({ length: 30 }, (_, i) => `f${i}`))).toHaveLength(MAX_FACTIONS);
  });
  it('al cambiar de mundo respeta lo editado y sustituye lo que venía por defecto', () => {
    expect(keepIfEdited(['x'], ['x'], ['y'])).toEqual(['y']);
    expect(keepIfEdited(['mío'], ['x'], ['y'])).toEqual(['mío']);
  });
  it('ofrece los doce mundos, los propios, uno en blanco y el elegido desde Mundos', () => {
    const mine = [{ id: 'w1', name: 'Islas', settingId: 'sci-fi', premise: 'p', conflict: 'c', factions: ['Uno'], tone: SETTINGS[0]!.tone }];
    expect(worldChoices([])).toHaveLength(13);
    expect(worldChoices(mine).map((c) => c.key)).toContain('w1');
    const picked = worldChoices([], { settingId: 'sci-fi', premise: 'gancho', conflict: 'c', factions: ['F'], tone: SETTINGS[0]!.tone });
    expect(picked[0]).toMatchObject({ key: 'elegido', premise: 'gancho' });
    expect(picked.filter((c) => c.settingId === 'sci-fi')).toHaveLength(1);
  });
});

describe('0.9.3 · cuadros de texto', () => {
  const box = (lines: () => number): FitTarget => ({ style: { height: '', overflowY: '' }, get scrollHeight() { return lines() * 20; }, offsetHeight: 42, clientHeight: 40 });

  it('crece con el texto, respeta el tope y vuelve al mínimo al vaciar', () => {
    let lines = 2;
    const el = box(() => lines);
    fitHeight(el, 128);
    expect(el.style).toEqual({ height: '42px', overflowY: 'hidden' });
    lines = 20;
    fitHeight(el, 128);
    expect(el.style).toEqual({ height: '128px', overflowY: 'auto' });
    lines = 2;
    fitHeight(el, 128);
    expect(el.style).toEqual({ height: '42px', overflowY: 'hidden' });
  });
  it('no fija altura mientras está oculto y convierte filas en píxeles', () => {
    const el = box(() => 0);
    fitHeight(el, 128);
    expect(el.style.height).toBe('auto');
    expect(rowsToHeight(5, 24, 26)).toBe(146);
  });
  it('ninguna pantalla usa <textarea> suelto', () => {
    const files = fs.readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tsx') && path.basename(f) !== 'AutoTextarea.tsx');
    expect(files.filter((f) => fs.readFileSync(path.join('src', f), 'utf8').includes('<textarea'))).toEqual([]);
  });
});

describe('0.9.3 · Ajustes y compartir', () => {
  it('todos los apartados van plegados con resumen y Compartir no está', async () => {
    const { SettingsScreen } = await import('@/features/settings/SettingsScreen');
    const html = renderToStaticMarkup(createElement(SettingsScreen, { onBack: () => undefined }));
    expect(html.match(/aria-expanded="false"/g)).toHaveLength(7);
    // El apartado de datos se carga aparte (1.2.0): sus cinco bloques se comprueban directamente.
    const { DataSection } = await import('@/features/settings/DataSection');
    const data = renderToStaticMarkup(createElement(DataSection));
    expect(data.match(/aria-expanded="false"/g)).toHaveLength(5);
    for (const title of ['Guardar y restaurar', 'Copias automáticas', 'Espacio ocupado']) expect(data).toContain(title);
    expect(html).not.toContain('aria-expanded="true"');
    expect(html).not.toContain('class="card"');
    expect(html).not.toContain('Compartir');
    for (const title of ['Claves de Gemini', 'Modelos', 'Estilos del narrador', 'Narrador (voz)', 'Lectura', 'Juego y dispositivo', 'Instalación']) expect(html).toContain(title);
    expect(fs.readFileSync('src/features/settings/SettingsScreen.tsx', 'utf8')).not.toContain('ShareSection');
  });
  it('Compartir la app es una acción propia de la Cuenta', () => {
    const account = fs.readFileSync('src/features/home/AccountScreen.tsx', 'utf8');
    expect(account).toContain('Compartir la app</button>');
    expect(account).toContain('<ShareSection />');
  });
  it('0.9.3', () => expect(CHANGELOG.some((c) => c.version === '0.9.3')).toBe(true));
});
