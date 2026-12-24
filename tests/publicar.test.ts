import { describe, expect, it, vi } from 'vitest';
import { LICENSES, STORIES_REPO, issueUrl, withLicense } from '@/core/stories/publish';
import { newStory } from '@/core/stories/edit';
import { parseAndValidateCartridge } from '@/core/schemas/story';
import { castNames } from '@/features/session/cast';
import { consumeLaunch, usePwa } from '@/services/pwa';

describe('publicar una historia', () => {
  const cart = newStory('El faro & la niebla', 'taberna-medieval', 'Dani', 'id-1');
  it('cambia «Uso privado» por una licencia abierta sin tocar el borrador', () => {
    const c = withLicense(cart, LICENSES[0]!);
    expect(c.credits.license).toBe(LICENSES[0]);
    expect(cart.credits.license).toBe('Uso privado');
  });
  it('una historia corta viaja entera en el aviso y vuelve a leerse igual', () => {
    const { url, embedded } = issueUrl(withLicense(cart, LICENSES[0]!));
    const u = new URL(url);
    expect(`${u.origin}${u.pathname}`).toBe(`https://github.com/${STORIES_REPO}/issues/new`);
    expect(u.searchParams.get('title')).toContain('El faro & la niebla');
    expect(embedded).toBe(true);
    const json = /```json\n([\s\S]*)\n```/.exec(u.searchParams.get('body')!)![1]!;
    expect(parseAndValidateCartridge(json).title).toBe(cart.title);
  });
  it('una larga no cabe en la dirección: pide pegarla', () => {
    const long = { ...cart, summary: 'á'.repeat(300), nodes: { ...cart.nodes, inicio: { ...cart.nodes.inicio!, text: 'ñ'.repeat(7000) } } };
    const { url, embedded } = issueUrl(long);
    expect(embedded).toBe(false);
    expect(url.length).toBeLessThan(8000);
    expect(new URL(url).searchParams.get('body')).toContain('Pega aquí');
  });
});

describe('abrir un archivo en el escritorio', () => {
  it('guarda el texto para el importador y avisa si es demasiado grande', async () => {
    let run: (p: unknown) => Promise<void> = async () => undefined;
    consumeLaunch({ setConsumer: (f) => { run = f as typeof run; } });
    const file = (size: number) => ({ files: [{ getFile: async () => ({ size, text: async () => '{"a":1}' }) }] });
    await run({ files: [] });
    expect(usePwa.getState().openedFile).toBeNull();
    await run(file(7));
    expect(usePwa.getState().openedFile).toBe('{"a":1}');
    usePwa.setState({ openedFile: null });
    const text = vi.fn();
    await run({ files: [{ getFile: async () => ({ size: 9e8, text }) }] });
    expect(text).not.toHaveBeenCalled();
    expect(usePwa.getState().openedFile).toBeNull();
  });
});

describe('quién puede hablar', () => {
  it('PNJ y personajes, sin lugares ni repetidos', () => {
    expect(castNames({ entities: [{ kind: 'npc', name: 'Marta' }, { kind: 'lugar', name: 'Faro' }, { kind: 'npc', name: 'Bruno' }], characters: [{ name: 'Bruno' }] } as never)).toEqual(['Marta', 'Bruno']);
  });
});
