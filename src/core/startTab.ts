/** Pestaña con la que arranca la app: la del acceso directo (`?tab=`) y, si no, la última usada. */
export function pickStartTab<T extends string>(tabs: readonly T[], search: string, saved: string | null): T {
  const find = (value: string | null | undefined) => tabs.find((t) => t.toLowerCase() === value?.trim().toLowerCase());
  return find(new URLSearchParams(search).get('tab')) ?? find(saved) ?? (tabs[0] as T);
}
