export interface StoredKey {
  id: string;
  label: string;
  key: string;
}
export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

const STORAGE_KEY = 'bt.gemini.keys';
const DEFAULT_COOLDOWN_MS = 60_000;

/**
 * Anillo local de API Keys de Gemini. Las claves jamás salen del dispositivo.
 * La clave "agotada" (429) entra en enfriamiento y se rota a la siguiente.
 */
export class KeyRing {
  private cooldown = new Map<string, number>();
  constructor(
    private readonly kv: KV,
    private readonly now: () => number = Date.now,
  ) {}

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

  add(key: string, label = ''): StoredKey {
    const clean = key.trim();
    if (clean.length < 20) throw new Error('La API Key parece demasiado corta');
    const keys = this.list();
    if (keys.some((k) => k.key === clean)) throw new Error('Esa clave ya está guardada');
    const entry = { id: crypto.randomUUID(), label: label.trim() || `Clave ${keys.length + 1}`, key: clean };
    this.save([...keys, entry]);
    return entry;
  }

  remove(id: string): void {
    this.save(this.list().filter((k) => k.id !== id));
    this.cooldown.delete(id);
  }

  markExhausted(id: string, ms = DEFAULT_COOLDOWN_MS): void {
    this.cooldown.set(id, this.now() + ms);
  }

  isCoolingDown(id: string): boolean {
    return (this.cooldown.get(id) ?? 0) > this.now();
  }

  /** Claves utilizables ahora, en orden (principal primero). */
  available(): StoredKey[] {
    return this.list().filter((k) => !this.isCoolingDown(k.id));
  }

  hasAny(): boolean {
    return this.list().length > 0;
  }

  static mask(key: string): string {
    return key.length > 8 ? `${key.slice(0, 4)}…${key.slice(-4)}` : '••••';
  }
}
