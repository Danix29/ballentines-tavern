/** Resumen para el bloque plegado de claves: "3/4 activas" o "Sin claves". */
export function keySummary(ring: { list(): { id: string }[]; status(id: string): string }): string {
  const keys = ring.list();
  return keys.length ? `${keys.filter((k) => ring.status(k.id) === 'activa').length}/${keys.length} activas` : 'Sin claves';
}

export interface StoredKey {
  id: string;
  label: string;
  key: string;
  /** Ausente en datos antiguos = activa. */
  enabled?: boolean;
  /** Rechazada por Gemini (401/403): no se usa hasta que "Probar clave" la valide de nuevo. */
  invalid?: boolean;
}
export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}
export type KeyUsage = 'text' | 'image';
/** Cubo de cuota: el audio (TTS) agota su límite por separado y nunca pausa texto ni imágenes. */
export type KeyScope = KeyUsage | 'tts';
const slot = (id: string, scope: KeyScope): string => (scope === 'tts' ? `tts:${id}` : id);
const modelSlot = (id: string, model: string): string => `${id}@${model}`;
export type KeyStatus = 'activa' | 'pausa' | 'invalida' | 'desactivada';
export interface KeyAssignment {
  /** Clave preferida para narración y texto (null = automática por prioridad). */
  text: string | null;
  /** Clave preferida para imágenes (null = la misma que texto). */
  image: string | null;
}

const STORAGE_KEY = 'bt.gemini.keys';
const COOLDOWN_KEY = 'bt.gemini.cooldowns';
const ASSIGN_KEY = 'bt.gemini.assign';
const DEFAULT_COOLDOWN_MS = 60_000;

/**
 * Anillo local de API Keys de Gemini (BYOK): las claves jamás salen del dispositivo.
 * Orden de la lista = prioridad. Una clave con límite (429) entra en enfriamiento con cuenta atrás
 * (persistida, sobrevive a un reinicio) y la rotación pasa sola a la siguiente clave activa.
 */
export class KeyRing {
  private cooldown = new Map<string, number>();
  constructor(
    private readonly kv: KV,
    private readonly now: () => number = Date.now,
  ) {
    try {
      const raw = JSON.parse(kv.getItem(COOLDOWN_KEY) ?? '{}') as Record<string, number>;
      for (const [id, until] of Object.entries(raw)) if (until > now()) this.cooldown.set(id, until);
    } catch {
      /* sin cooldowns previos */
    }
  }

  list(): StoredKey[] {
    try {
      const raw = this.kv.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as StoredKey[]) : [];
    } catch {
      return [];
    }
  }
  private save(keys: StoredKey[]): void {
    this.kv.setItem(STORAGE_KEY, JSON.stringify(keys));
  }
  private patch(id: string, p: Partial<StoredKey>): void {
    this.save(this.list().map((k) => (k.id === id ? { ...k, ...p } : k)));
  }
  private persistCooldowns(): void {
    this.kv.setItem(COOLDOWN_KEY, JSON.stringify(Object.fromEntries(this.cooldown)));
  }

  add(key: string, label = ''): StoredKey {
    const clean = key.trim();
    if (clean.length < 20) throw new Error('La API Key parece demasiado corta');
    const keys = this.list();
    if (keys.some((k) => k.key === clean)) throw new Error('Esa clave ya está guardada');
    const entry: StoredKey = { id: crypto.randomUUID(), label: label.trim() || `Clave ${keys.length + 1}`, key: clean, enabled: true };
    this.save([...keys, entry]);
    return entry;
  }
  rename(id: string, label: string): void {
    const l = label.trim();
    if (l) this.patch(id, { label: l.slice(0, 40) });
  }
  setEnabled(id: string, enabled: boolean): void {
    this.patch(id, { enabled });
  }
  /** Sube (-1) o baja (+1) la prioridad de una clave. */
  move(id: string, dir: -1 | 1): void {
    const keys = this.list();
    const i = keys.findIndex((k) => k.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= keys.length) return;
    [keys[i], keys[j]] = [keys[j] as StoredKey, keys[i] as StoredKey];
    this.save(keys);
  }
  remove(id: string): void {
    this.save(this.list().filter((k) => k.id !== id));
    this.forget(id);
    const a = this.getAssignment();
    this.kv.setItem(ASSIGN_KEY, JSON.stringify({ text: a.text === id ? null : a.text, image: a.image === id ? null : a.image }));
  }

  markExhausted(id: string, ms = DEFAULT_COOLDOWN_MS, scope: KeyScope = 'text'): void {
    this.cooldown.set(slot(id, scope), this.now() + ms);
    this.persistCooldowns();
  }
  /** La cuota de Gemini va por modelo: la clave descansa solo para ese y sigue sirviendo a los demás. */
  pauseModel(id: string, model: string, ms = DEFAULT_COOLDOWN_MS): void {
    this.cooldown.set(modelSlot(id, model), this.now() + ms);
    this.persistCooldowns();
  }
  /** Modelos cuya cuota está agotada ahora mismo con esta clave. */
  pausedModels(id: string): string[] {
    const prefix = modelSlot(id, '');
    return [...this.cooldown].filter(([k, until]) => k.startsWith(prefix) && until > this.now()).map(([k]) => k.slice(prefix.length));
  }
  private forget(id: string): void {
    for (const k of [...this.cooldown.keys()]) if (k === id || k === slot(id, 'tts') || k.startsWith(modelSlot(id, ''))) this.cooldown.delete(k);
    this.persistCooldowns();
  }
  clearCooldown(id: string): void {
    this.forget(id);
  }
  markInvalid(id: string): void {
    this.patch(id, { invalid: true });
  }
  clearInvalid(id: string): void {
    this.patch(id, { invalid: false });
  }
  cooldownLeftMs(id: string): number {
    return Math.max(0, (this.cooldown.get(id) ?? 0) - this.now());
  }
  isCoolingDown(id: string): boolean {
    return this.cooldownLeftMs(id) > 0;
  }

  status(id: string): KeyStatus {
    const k = this.list().find((x) => x.id === id);
    if (!k || k.enabled === false) return 'desactivada';
    if (k.invalid) return 'invalida';
    return this.isCoolingDown(id) ? 'pausa' : 'activa';
  }

  getAssignment(): KeyAssignment {
    try {
      const a = JSON.parse(this.kv.getItem(ASSIGN_KEY) ?? '{}') as Partial<KeyAssignment>;
      return { text: a.text ?? null, image: a.image ?? null };
    } catch {
      return { text: null, image: null };
    }
  }
  setAssignment(usage: KeyUsage, id: string | null): void {
    this.kv.setItem(ASSIGN_KEY, JSON.stringify({ ...this.getAssignment(), [usage]: id }));
  }

  /** Claves utilizables ahora para un uso (y un modelo), en orden de intento: la preferida primero y el resto por prioridad. */
  available(usage: KeyScope = 'text', model = ''): StoredKey[] {
    const usable =
      usage === 'tts'
        ? this.list().filter((k) => k.enabled !== false && !k.invalid && (this.cooldown.get(slot(k.id, 'tts')) ?? 0) <= this.now())
        : this.list().filter((k) => this.status(k.id) === 'activa' && (this.cooldown.get(modelSlot(k.id, model)) ?? 0) <= this.now());
    const a = this.getAssignment();
    const preferred = usage === 'image' ? (a.image ?? a.text) : a.text;
    const first = usable.find((k) => k.id === preferred);
    return first ? [first, ...usable.filter((k) => k.id !== first.id)] : usable;
  }

  /** ¿Hay alguna clave que se pueda usar (activa y no inválida), aunque esté en pausa? */
  hasAny(): boolean {
    return this.list().some((k) => k.enabled !== false && !k.invalid);
  }

  static mask(key: string): string {
    return key.length > 8 ? `${key.slice(0, 4)}••••${key.slice(-4)}` : '••••';
  }
}
