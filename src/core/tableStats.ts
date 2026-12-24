/** Resumen de las tiradas registradas en el relato, por personaje. */
export interface CharacterRolls { name: string; rolls: number; average: number; best: number; crits: number; fumbles: number; successes: number }

const LINE = /^(.*?) — .*?: \[.*\] [+-]?-?\d+ = (-?\d+) · (.*?) \(/s;

export function rollSummary(messages: readonly { kind: string; text: string }[]): CharacterRolls[] {
  const by = new Map<string, { totals: number[]; degrees: string[] }>();
  for (const m of messages) {
    if (m.kind !== 'roll') continue;
    const r = LINE.exec(m.text);
    if (!r) continue;
    const entry = by.get(r[1]!) ?? { totals: [], degrees: [] };
    entry.totals.push(Number(r[2]));
    entry.degrees.push(r[3]!);
    by.set(r[1]!, entry);
  }
  return [...by.entries()]
    .map(([name, { totals, degrees }]) => ({
      name,
      rolls: totals.length,
      average: Math.round((totals.reduce((a, b) => a + b, 0) / totals.length) * 10) / 10,
      best: Math.max(...totals),
      crits: degrees.filter((d) => d === 'CRÍTICO').length,
      fumbles: degrees.filter((d) => d === 'PIFIA').length,
      successes: degrees.filter((d) => d === 'Éxito' || d === 'CRÍTICO' || d === 'Éxito con coste').length,
    }))
    .sort((a, b) => b.rolls - a.rolls || a.name.localeCompare(b.name));
}
