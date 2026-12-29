/** Fuentes de historias: la oficial viene precargada y el usuario puede desactivarla. */
export const OFFICIAL_SOURCE = {
  name: 'Catálogo oficial',
  url: 'https://raw.githubusercontent.com/Danix29/ballentines-stories/main/catalog.json',
};

const normalize = (url: string): string => {
  try {
    return new URL(url.trim()).href;
  } catch {
    return url.trim();
  }
};

export const VERIFIED_LABEL = 'Fuente oficial verificada (ML-DSA-44)';
export const UNSIGNED_LABEL = 'Fuente externa sin firmar';
export const ORIGIN_LABEL = { oficial: VERIFIED_LABEL, integrada: 'Incluida en la app', externa: UNSIGNED_LABEL } as const;

export const isOfficial = (url: string): boolean => normalize(url) === OFFICIAL_SOURCE.url;

/** Fuentes del usuario sin la oficial: si la había pegado a mano, queda fundida con ella. */
export const userSources = (custom: readonly string[] = []): string[] => [...new Set(custom.filter((u) => !isOfficial(u)).map(normalize))];

/** Lo que se consulta de verdad: la oficial (salvo que se haya desactivado) y las del usuario. */
export const activeSources = (custom: readonly string[] | undefined, officialOff: boolean | undefined): string[] => [
  ...(officialOff ? [] : [OFFICIAL_SOURCE.url]),
  ...userSources(custom),
];
