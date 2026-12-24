import { Suspense, createElement as h, type ComponentType } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { screen } from '@/ui/screen';

const load = () => Promise.resolve((p: { n: string }) => h('p', null, `Hola ${p.n}`));
const draw = (S: ComponentType<{ n: string }>) => renderToString(h(Suspense, { fallback: h('i', null, 'Cargando') }, h(S, { n: 'Vera' })));

it('una pantalla ya descargada se pinta a la primera, sin pasar por «Cargando»', async () => {
  const S = screen(load);
  await S.preload();
  expect(draw(S)).toContain('Vera');
  expect(draw(S)).not.toContain('Cargando');
});
it('sin descargar, enseña el aviso de carga', () => expect(draw(screen(load))).toContain('Cargando'));
it('precargar dos veces descarga una; un fallo se puede reintentar', async () => {
  const ok = vi.fn(load);
  const S = screen(ok);
  await Promise.all([S.preload(), S.preload()]);
  expect(ok).toHaveBeenCalledTimes(1);
  const flaky = vi.fn(load).mockRejectedValueOnce(new Error('sin red'));
  const T = screen(flaky);
  await expect(T.preload()).rejects.toThrow('sin red');
  await T.preload();
  expect(draw(T)).toContain('Vera');
});
