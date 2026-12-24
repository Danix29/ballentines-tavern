/** Medición manual: npx vitest run --config scripts/bench.config.ts */
import { it } from 'vitest';
import { buildSections } from '@/core/memory/memory';
import { computeWorldClock, polls } from '@/core/derive';
import { countReactions } from '@/core/shared';
import { newMessages } from '../tests/helpers/bigCampaign';

const time = (name: string, fn: () => unknown) => {
  for (let i = 0; i < 20; i++) fn();
  const t0 = performance.now();
  for (let i = 0; i < 50; i++) fn();
  console.log(`${name}: ${((performance.now() - t0) / 50).toFixed(3)} ms`);
};
it('mide', () => {
  const messages = newMessages(3000);
  time('buildSections', () => buildSections({ messages, entities: [], recentTurns: 12 }, {} as never, [], []));
  time('reloj', () => computeWorldClock(messages));
  time('votos', () => polls(messages));
  time('reacciones', () => countReactions(messages));
  time('busquedas al reves x4', () => { for (let i = 0; i < 4; i++) [...messages].reverse().find((m) => m.role === 'narrator'); });
});
