import 'fake-indexeddb/auto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { getEngine, narrativo, pbta2d6, d20Light } from '@/core/rules/engine';
import { MAX_EXPLOSION_ROUNDS, SYMBOLS, evalExpression, explosionCount, parseExpression, symbolOf } from '@/core/rules/formula';
import { createDieShape } from '@/features/dice3d/geometry';
import { criticalKind, degreeKind, easeOutCubic, faceUpright, focusLook, gridLayout, keptIndex } from '@/features/dice3d/focus';
import { decryptText, encryptText, isEncryptedEnvelope } from '@/services/storage/crypto';
import { exportBackup, importBackup } from '@/services/storage/backup';
import { db } from '@/services/storage/db';
import { branchPoints, branchTitle, branchTree, sliceUntil } from '@/core/branches';
import { branchCampaign, rewindCampaign } from '@/features/session/flows';
import { ARGUMENTS, applyArgument, negotiationSummary, startNegotiation } from '@/core/negotiation';
import { breathScore, calmRelief, cipherCheck, cipherSequence, lockpick, markerAt, miniToDegree } from '@/core/minigames';
import { applyDowntime } from '@/core/downtime';
import { FIRESIDE_QUESTIONS, pickQuestions } from '@/core/campfire';
import { buildEvolution, buildTimeline, computeReputation, computeWorldClock, formatWorldClock, pendingHelpFor, polls, sceneFor } from '@/core/derive';
import { applyTurn, describeChanges } from '@/core/applyTurn';
import { GeminiTurn } from '@/core/schemas/gemini';
import { CampaignConfig, Character, type Message } from '@/core/schemas/state';
import { mergeHidden, packSecret, publicView, unpackSecret } from '@/features/session/remoteMap';
import { useProfile } from '@/store/profile';

const TONE = { crudo: 1, melancolico: 1, epico: 1, distendido: 1, intriga: 1, terror: 1 };
const ch = (over: object = {}) => Character.parse({ id: 'c1', ownerId: 'u', name: 'Elara', traits: { temple: 1, ingenio: 2, labia: 0, sigilo: 1, empatia: 0 }, bonds: [{ npcId: 'n', name: 'Brannoc', trust: 3, affection: 3 }], ...over });
const msg = (i: number, p: Partial<Message> = {}): Message => ({ id: `m${i}`, campaignId: 'c1', channel: 'ic', role: 'narrator', kind: 'msg', authorId: 'u', authorName: 'Director', text: `t${i}`, visibility: 'public', recipientId: null, chapter: 1, meta: null, createdAt: i, ...p });

describe('motores de reglas', () => {
  it('2d6 PbtA: 10+ éxito, 7-9 con coste, 6- fallo, dobles', () => {
    expect(pbta2d6.resolve([5, 5], 0, 'none').degree).toBe('exito');
    expect(pbta2d6.resolve([4, 3], 0, 'none').degree).toBe('exito_coste');
    expect(pbta2d6.resolve([3, 2], 0, 'none').degree).toBe('fallo');
    expect(pbta2d6.resolve([2, 3], 3, 'none').degree).toBe('exito_coste');
    expect(pbta2d6.resolve([6, 6], -1, 'none').degree).toBe('critico');
    expect(pbta2d6.resolve([1, 1], 3, 'none').degree).toBe('pifia');
  });
  it('2d6: la ventaja usa 3d6 y cuentan los dos mejores; la desventaja los dos peores', () => {
    expect(pbta2d6.diceTypes('advantage')).toEqual(['d6', 'd6', 'd6']);
    expect(pbta2d6.resolve([1, 6, 5], 0, 'advantage')).toMatchObject({ kept: 11, total: 11, degree: 'exito' });
    expect(pbta2d6.resolve([1, 6, 5], 0, 'disadvantage')).toMatchObject({ kept: 6, degree: 'fallo' });
    expect(pbta2d6.keptIndexes([1, 6, 5], 'advantage').sort()).toEqual([1, 2]);
    expect(() => pbta2d6.resolve([1, 2], 0, 'advantage')).toThrow(RangeError);
    expect(pbta2d6.formula(2, 'advantage')).toBe('3d6kh2+2');
  });
  it('narrativo puro no usa dados y el prompt prohíbe rollRequest; el selector cae a d20 ligero', () => {
    expect(narrativo.usesDice).toBe(false);
    expect(narrativo.diceTypes('none')).toEqual([]);
    expect(narrativo.promptRules).toContain('NUNCA incluyas rollRequest');
    expect(getEngine('inexistente')).toBe(d20Light);
    expect(getEngine('pbta-2d6')).toBe(pbta2d6);
    expect(CampaignConfig.safeParse({ title: 't', settingId: 's', tone: TONE, narrationModel: 'a', fastModel: 'b', ruleSystem: 'narrativo' }).success).toBe(true);
  });
});

describe('fórmulas compuestas, explosivas y simbólicas', () => {
  it('compuestas: varios términos, signos y constante', () => {
    const e = parseExpression('2d6+1d4-1d8+3');
    expect(e.terms.map((t) => [t.sign, t.count, t.sides])).toEqual([[1, 2, 6], [1, 1, 4], [-1, 1, 8]]);
    expect(e.constant).toBe(3);
    expect(evalExpression(e, [[3, 4], [2], [5]]).total).toBe(3 + 4 + 2 - 5 + 3);
  });
  it('explosivos: cuenta los máximos y limita las rondas', () => {
    const t = parseExpression('3d6!').terms[0]!;
    expect(t.explode).toBe(true);
    expect(explosionCount(t, [6, 2, 6])).toBe(2);
    expect(explosionCount(parseExpression('3d6').terms[0]!, [6, 6, 6])).toBe(0);
    expect(MAX_EXPLOSION_ROUNDS).toBe(3);
  });
  it('símbolos: ds usa un d6 → Ventaja/Neutral/Complicación', () => {
    const e = parseExpression('3ds');
    expect(e.terms[0]).toMatchObject({ symbolic: true, sides: 6, count: 3 });
    expect([1, 2, 3, 4, 5, 6].map(symbolOf)).toEqual(['Ventaja', 'Ventaja', 'Neutral', 'Neutral', 'Complicación', 'Complicación']);
    expect(evalExpression(e, [[1, 4, 6]]).symbols).toEqual({ Ventaja: 1, Neutral: 1, Complicación: 1 });
    expect(SYMBOLS).toHaveLength(3);
  });
  it('rechaza entradas inválidas y excesos', () => {
    for (const bad of ['', 'abc', '2d7', '11d6', '2d6++', '20d6+5d6', 'd6kh2']) expect(() => parseExpression(bad)).toThrow();
  });
});

describe('cámara y orientación del resultado de los dados', () => {
  it('faceUpright deja la cara ganadora mirando a cámara y con el número derecho (todos los dados)', () => {
    const toCam = new THREE.Vector3(0, 0.6, 0.8).normalize();
    const camUp = new THREE.Vector3(0, 0.8, -0.6).normalize();
    for (const type of ['d4', 'd6', 'd8', 'd10', 'd12', 'd20'] as const) {
      const shape = createDieShape(type);
      for (const f of shape.faces) {
        const upLocal = f.verts[0]!.clone().sub(f.center).normalize();
        const q = faceUpright(f.normal, upLocal, toCam, camUp);
        expect(f.normal.clone().applyQuaternion(q).dot(toCam)).toBeGreaterThan(0.9999);
        const up = upLocal.clone().applyQuaternion(q);
        const flatUp = camUp.clone().addScaledVector(toCam, -camUp.dot(toCam)).normalize();
        expect(up.dot(flatUp)).toBeGreaterThan(0.999);
      }
    }
  });
  it('20 natural → crit, 1 natural → fumble; solo cuenta el d20 conservado (ventaja/desventaja)', () => {
    expect(criticalKind(['d20'], [20], [0])).toBe('crit');
    expect(criticalKind(['d20'], [1], [0])).toBe('fumble');
    expect(criticalKind(['d20'], [12], [0])).toBeNull();
    expect(criticalKind(['d20', 'd20'], [20, 3], [1])).toBeNull(); // desventaja: cuenta el 3
    expect(criticalKind(['d20', 'd20'], [1, 14], [1])).toBeNull(); // ventaja: cuenta el 14
    expect(criticalKind(['d20', 'd20'], [20, 3], [0])).toBe('crit');
    expect(criticalKind(['d6', 'd6'], [6, 6], [0, 1])).toBeNull();
    expect(degreeKind('critico')).toBe('crit');
    expect(degreeKind('pifia')).toBe('fumble');
    expect(degreeKind('exito')).toBeNull();
  });
  it('2d20: el elegido sube y se ilumina, el descartado queda atrás y atenuado; 1 dado ocupa más pantalla', () => {
    expect(keptIndex([4, 17], 'advantage')).toBe(1);
    expect(keptIndex([4, 17], 'disadvantage')).toBe(0);
    expect(keptIndex([9, 9], 'advantage')).toBe(0);
    const win = focusLook(2, true, true);
    const lose = focusLook(2, false, true);
    expect(win.scale).toBeGreaterThan(lose.scale);
    expect(win.opacity).toBe(1);
    expect(lose.opacity).toBeLessThan(1);
    expect(lose.back).toBeGreaterThan(0);
    expect(focusLook(1, true, false).scale).toBeGreaterThan(focusLook(4, true, false).scale);
  });
  it('rejilla centrada para varios dados y easing monótono acotado', () => {
    const g = gridLayout(2, 2);
    expect(g.map(([x]) => x)).toEqual([-1, 1]);
    expect(gridLayout(1, 2)).toEqual([[0, 0]]);
    const g6 = gridLayout(6, 2);
    expect(new Set(g6.map(([, y]) => y)).size).toBe(2);
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
    expect(easeOutCubic(2)).toBe(1);
  });
});

describe('copia de seguridad cifrada (AES-GCM)', () => {
  it('ida y vuelta, contraseña incorrecta y manipulación', async () => {
    const env = await encryptText('{"secreto":"ñandú"}', 'contraseña-larga', 100_000);
    expect(isEncryptedEnvelope(env)).toBe(true);
    expect(env).not.toContain('ñandú');
    expect(await decryptText(env, 'contraseña-larga')).toBe('{"secreto":"ñandú"}');
    await expect(decryptText(env, 'otra-contraseña')).rejects.toThrow('Contraseña incorrecta');
    const j = JSON.parse(env) as { data: string };
    j.data = `${j.data.slice(0, -4)}AAAA`;
    await expect(decryptText(JSON.stringify(j), 'contraseña-larga')).rejects.toThrow();
    await expect(encryptText('x', '123')).rejects.toThrow('al menos 6');
  });
  it('cada cifrado usa sal e IV distintos', async () => {
    const a = JSON.parse(await encryptText('x', 'abcdef', 100_000)) as { salt: string; iv: string };
    const b = JSON.parse(await encryptText('x', 'abcdef', 100_000)) as { salt: string; iv: string };
    expect(a.salt).not.toBe(b.salt);
    expect(a.iv).not.toBe(b.iv);
  });
  it('exportBackup con contraseña no es legible y se restaura; sin contraseña falla con mensaje claro', async () => {
    await db.myCharacters.put(ch());
    const enc = await exportBackup('clave-secreta');
    expect(isEncryptedEnvelope(enc)).toBe(true);
    expect(enc).not.toContain('Elara');
    await db.myCharacters.clear();
    await expect(importBackup(enc)).rejects.toThrow('cifrada');
    await expect(importBackup(enc, 'mal')).rejects.toThrow();
    expect(await importBackup(enc, 'clave-secreta')).toBeGreaterThan(0);
    expect((await db.myCharacters.get('c1'))?.name).toBe('Elara');
    const plain = await exportBackup();
    expect(isEncryptedEnvelope(plain)).toBe(false);
    expect(await importBackup(plain)).toBeGreaterThan(0);
  });
});

describe('ramas What-If', () => {
  beforeEach(async () => {
    await Promise.all([db.campaigns, db.characters, db.messages, db.clocks, db.entities].map((t) => t.clear()));
  });
  it('utilidades puras', () => {
    const ms = [msg(1), msg(2, { role: 'player' }), msg(3)];
    expect(sliceUntil(ms, 'm2').map((m) => m.id)).toEqual(['m1', 'm2']);
    expect(() => sliceUntil(ms, 'nope')).toThrow();
    expect(branchPoints(ms).map((m) => m.id)).toEqual(['m3', 'm1']);
    expect(branchTitle('Posada', 2)).toBe('Posada (rama 2)');
    expect(branchTitle('Posada (rama 2)', 3)).toBe('Posada (rama 3)');
    const tree = branchTree([{ id: 'a' }, { id: 'b', branchOf: 'a' }, { id: 'c', branchOf: 'a' }, { id: 'd' }]);
    expect(tree).toHaveLength(2);
    expect(tree[0]!.children.map((n) => n.row.id)).toEqual(['b', 'c']);
  });
  it('ramificar copia hasta la escena y deja la original intacta; rebobinar borra lo posterior', async () => {
    const cfg = CampaignConfig.parse({ title: 'Posada', settingId: 's', tone: TONE, narrationModel: 'a', fastModel: 'b' });
    await db.campaigns.put({ id: 'orig', config: cfg, mode: 'solo', playerIds: ['d'], updatedAt: 1 });
    await db.characters.put({ ...ch(), campaignId: 'orig' });
    await db.messages.bulkPut([1, 2, 3, 4].map((i) => ({ ...msg(i), id: `o${i}`, campaignId: 'orig' })));
    const id = await branchCampaign('orig', 'o2');
    const row = await db.campaigns.get(id);
    expect(row).toMatchObject({ branchOf: 'orig' });
    expect(row?.config.title).toBe('Posada (rama 1)');
    expect(await db.messages.where('campaignId').equals(id).count()).toBe(2);
    expect(await db.messages.where('campaignId').equals('orig').count()).toBe(4);
    expect(await db.characters.where('campaignId').equals(id).count()).toBe(1);
    await rewindCampaign('orig', 'o2');
    expect(await db.messages.where('campaignId').equals('orig').count()).toBe(2);
  });
});

describe('mecánicas narrativas', () => {
  it('negociación: grados mueven la barra, repetir cansa y se cierra con acuerdo o ruptura', () => {
    let s = startNegotiation('Brannoc', 'rebajar la deuda');
    expect(s.bar).toBe(30);
    s = applyArgument(s, 'razon', 'exito');
    expect(s.bar).toBe(52);
    s = applyArgument(s, 'razon', 'exito'); // fatiga -6
    expect(s.bar).toBe(52 + 22 - 6);
    s = applyArgument(s, 'emocion', 'critico');
    expect(s.outcome).toBe('acuerdo');
    expect(applyArgument(s, 'presion', 'fallo')).toBe(s); // cerrada: no cambia
    let r = startNegotiation('Sira', 'pasar');
    r = applyArgument(r, 'presion', 'pifia');
    expect(r).toMatchObject({ bar: 2, outcome: null });
    r = applyArgument(r, 'encanto', 'fallo');
    expect(r.outcome).toBe('ruptura');
    let t = startNegotiation('X', 'y', 2);
    t = applyArgument(t, 'razon', 'exito_coste');
    t = applyArgument(t, 'encanto', 'exito_coste');
    expect(t).toMatchObject({ bar: 50, outcome: 'ruptura' }); // fin de rondas con <60
    expect(negotiationSummary(s)).toContain('Brannoc');
    expect(ARGUMENTS).toHaveLength(4);
  });
  it('minijuegos: cerradura, cifrado y respiración', () => {
    expect(lockpick(0.5, 0.5, 0.2)).toBe('perfecto');
    expect(lockpick(0.58, 0.5, 0.2)).toBe('bien');
    expect(lockpick(0.7, 0.5, 0.2)).toBe('fallo');
    expect(markerAt(0)).toBe(0);
    expect(markerAt(909, 0.55)).toBeGreaterThan(0.9);
    const seq = cipherSequence(4, () => 0.5);
    expect(cipherCheck(seq, seq)).toBe('perfecto');
    expect(cipherCheck(seq, [seq[0]! + 1, ...seq.slice(1)])).toBe('bien');
    expect(cipherCheck(seq, [9, 9, 9, 9])).toBe('fallo');
    expect(cipherCheck(seq, seq.slice(0, 2))).toBe('fallo');
    const cycle = 6000;
    expect(breathScore([3000, 9000, 15000, 21000, 27000], cycle)).toBe('perfecto');
    expect(breathScore([0, 1000, 2000], cycle)).toBe('fallo');
    expect(breathScore([3000], cycle)).toBe('fallo');
    expect(calmRelief('perfecto')).toBeGreaterThan(calmRelief('bien'));
    expect(miniToDegree('perfecto')).toBe('exito');
    expect(miniToDegree('fallo')).toBe('fallo');
  });
  it('tiempo libre y hoguera', () => {
    const c = ch({ stress: 5 });
    expect(applyDowntime(c, 'descanso').character.stress).toBe(3);
    expect(applyDowntime(ch({ stress: 1 }), 'descanso').character.stress).toBe(0);
    expect(applyDowntime(c, 'proyecto', { text: 'reparar el arpa' }).character.milestones).toContain('Proyecto: reparar el arpa');
    expect(applyDowntime(c, 'investigar', { text: 'el sello roto' }).thread).toMatchObject({ kind: 'hilo', active: true });
    const v = applyDowntime(c, 'vinculo', { bond: 'Brannoc' }).character.bonds[0]!;
    expect([v.trust, v.affection]).toEqual([4, 4]);
    expect(() => applyDowntime(c, 'proyecto', {})).toThrow();
    expect(() => applyDowntime(c, 'vinculo', { bond: 'nadie' })).toThrow();
    expect(pickQuestions('semilla', 3)).toEqual(pickQuestions('semilla', 3));
    expect(new Set(pickQuestions('x', 3)).size).toBe(3);
    expect(FIRESIDE_QUESTIONS.length).toBeGreaterThanOrEqual(16);
  });
  it('Puntos de Destino: gasto real y sin saldo negativo', () => {
    useProfile.setState({ destiny: 2 });
    expect(useProfile.getState().spendDestiny()).toBe(true);
    expect(useProfile.getState().spendDestiny()).toBe(true);
    expect(useProfile.getState().spendDestiny()).toBe(false);
    expect(useProfile.getState().destiny).toBe(0);
  });
});

describe('estado derivado de los mensajes (se sincroniza vía meta)', () => {
  const ev = (events: object, i: number, chapter = 1) => msg(i, { chapter, meta: { events } });
  it('reputación con límites, reloj del mundo, evolución y línea temporal', () => {
    const ms = [
      ev({ reputation: [{ faction: 'Casa Valdor', delta: 4, rumor: 'pagó al cuervo' }], worldTime: { hours: 5, weather: 'lluvia' }, scars: [{ character: 'Elara', text: 'cojera' }] }, 1),
      ev({ reputation: [{ faction: 'Casa Valdor', delta: 9 }], worldTime: { hours: 3 }, milestones: [{ character: 'elara', text: 'salvó a Brannoc' }], titles: [{ character: 'Elara', title: 'La Cuervo' }] }, 2, 2),
      msg(3, { kind: 'summary', text: 'Resumen del capítulo 2', chapter: 2 }),
      msg(4, { role: 'player', authorName: 'Elara', text: 'Hablo con Brannoc' }),
      msg(5, { kind: 'roll', role: 'system', authorName: 'Elara', text: 'tirada' }),
    ];
    const rep = computeReputation(ms);
    expect(rep['Casa Valdor']).toEqual({ value: 10, rumors: ['pagó al cuervo'] });
    const clock = computeWorldClock(ms, { day: 1, hour: 20, weather: 'despejado' });
    expect(clock).toMatchObject({ day: 2, weather: 'lluvia' });
    expect(clock.hour).toBeCloseTo(4);
    expect(formatWorldClock(clock)).toBe('Día 2 · 04:00 (madrugada) · lluvia');
    const evo = buildEvolution(ms, 'Elara');
    expect(evo.map((c) => c.chapter)).toEqual([1, 2]);
    expect(evo[0]!.items[0]).toEqual({ kind: 'cicatriz', text: 'cojera' });
    expect(evo[1]).toMatchObject({ summary: 'Resumen del capítulo 2' });
    expect(evo[1]!.items.map((i) => i.kind)).toEqual(['hito', 'titulo']);
    expect(buildTimeline(ms, { chapter: 2 })).toHaveLength(2);
    expect(buildTimeline(ms, { kind: 'decision' })).toHaveLength(1);
    expect(buildTimeline(ms, { entity: 'brannoc' }).map((i) => i.id)).toEqual(['m4']);
    expect(buildTimeline([msg(9, { visibility: 'private' })])).toEqual([]);
  });
  it('votaciones (un voto por jugador), ayuda de compañero y escenas divididas', () => {
    const ms = [
      msg(1, { role: 'player', kind: 'system', channel: 'ooc', meta: { poll: { id: 'p', question: '¿Puerta?', options: ['Principal', 'Trasera'] } } }),
      msg(2, { authorId: 'a', meta: { vote: { pollId: 'p', option: 0 } } }),
      msg(3, { authorId: 'b', meta: { vote: { pollId: 'p', option: 1 } } }),
      msg(4, { authorId: 'a', meta: { vote: { pollId: 'p', option: 1 } } }), // a cambia su voto
      msg(5, { authorId: 'c', meta: { vote: { pollId: 'p', option: 9 } } }), // inválido
    ];
    expect(polls(ms)[0]).toMatchObject({ votes: [0, 2], voters: 2 });
    const help = [msg(1, { role: 'system', meta: { help: { to: 'Elara', from: 'Sira' } } })];
    expect(pendingHelpFor(help, 'elara')).toBe(true);
    expect(pendingHelpFor([...help, msg(2, { kind: 'roll', authorName: 'Elara' })], 'Elara')).toBe(false);
    expect(pendingHelpFor(help, 'Sira')).toBe(false);
    const split = [{ id: 'A', name: 'A', location: '', characterIds: ['c1'] }];
    expect(sceneFor(split, 'c1')).toBe('A');
    expect(sceneFor(split, 'x')).toBeUndefined();
  });
  it('applyTurn: cicatrices, hitos, títulos e hilos resueltos', () => {
    const base = { characters: [ch()], clocks: [], entities: [{ id: 'h', kind: 'hilo' as const, name: 'La deuda', summary: 's', active: true }] };
    const t = GeminiTurn.parse({ narration: 'x', scars: [{ character: 'Elara', text: 'cicatriz en la ceja' }], milestones: [{ character: 'Elara', text: 'primer duelo' }], titles: [{ character: 'Elara', title: 'Filo de Plata' }], resolvedThreads: ['la deuda'] });
    const after = applyTurn(base, t);
    expect(after.characters[0]).toMatchObject({ scars: ['cicatriz en la ceja'], milestones: ['primer duelo'], titles: ['Filo de Plata'] });
    expect(after.entities[0]!.active).toBe(false);
    expect(base.characters[0]!.scars).toEqual([]); // pura
    expect(applyTurn(after, t).characters[0]!.scars).toHaveLength(1); // idempotente
    expect(describeChanges(base, after).join(' | ')).toMatch(/cicatriz.*Hito.*título.*Hilo resuelto/s);
  });
});

describe('privacidad granular de la ficha', () => {
  it('lo privado no viaja en la fila pública y el dueño lo recupera', () => {
    const c = ch({ backstory: 'Huyó de casa', secret: 'Es la heredera', privacy: { backstory: true, dilemmas: false, bonds: true, compass: false } });
    const pub = publicView(c);
    expect(pub.backstory).toBe('');
    expect(pub.bonds).toEqual([]);
    expect(pub.secret).toBe('');
    expect(pub.name).toBe('Elara');
    const packed = packSecret(c);
    const { secret, hidden } = unpackSecret(packed);
    expect(secret).toBe('Es la heredera');
    expect(hidden.backstory).toBe('Huyó de casa');
    expect(hidden.bonds).toHaveLength(1);
    expect(packSecret(ch({ secret: 'solo' }))).toBe('solo'); // sin campos ocultos: texto plano (compatible)
    expect(unpackSecret('texto plano')).toEqual({ secret: 'texto plano', hidden: {} });
    expect(mergeHidden(pub, c).backstory).toBe('Huyó de casa'); // un evento Realtime no borra lo propio
    expect(mergeHidden(pub, undefined).backstory).toBe('');
  });
});

describe('guardarraíles del repositorio', () => {
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
  const files = walk('src').filter((f) => /\.tsx?$/.test(f));
  it('ningún useEffect con cuerpo de expresión devuelve algo que no sea una función de limpieza', () => {
    const bad: string[] = [];
    for (const f of files) {
      readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
        const m = /useEffect\(\(\) => (?!\{|\(\) =>|void |subscribe|Promise)/.exec(line);
        if (m) bad.push(`${f}:${i + 1}`);
      });
    }
    expect(bad).toEqual([]);
  });
  it('los módulos pesados se cargan de forma perezosa (Three.js, tablero, mapa, exportadores, galería)', () => {
    const eager = files.filter((f) => !f.includes('dice3d') && /from '(three|cannon-es)'/.test(readFileSync(f, 'utf8')));
    expect(eager.filter((f) => !f.includes('geometry') && !f.includes('focus') && !f.includes('effects'))).toEqual([]);
    const registry = readFileSync('src/features/actions/registry.tsx', 'utf8');
    expect(registry).toMatch(/lazy\(async \(\) => \{\s*const \{ InvestigationBoard \} = await import\('\.\/Board'\)/);
    expect(registry).not.toMatch(/^import .* from '\.\/(?!types)/m); // ninguna acción se carga con la partida
    const panels = readFileSync('src/features/session/panels.tsx', 'utf8');
    expect(panels).toMatch(/import\('\.\/panels2'\)/);
  });
  it('el roadmap tiene 100 filas, todas IMPLEMENTADO', () => {
    const rows = readFileSync('docs/ROADMAP_100.md', 'utf8').split('\n').filter((l) => /^\| \d+ \|/.test(l));
    expect(rows).toHaveLength(100);
    for (const r of rows) expect(r).toContain('`IMPLEMENTADO`');
  });
});
