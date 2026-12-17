/** Recursos GPU de un tablero: todo lo registrado se libera una sola vez al desmontar. */
import * as THREE from 'three';
import { paintCanvas, type Painter } from './paint';

export class ResourceBin {
  private items = new Set<{ dispose(): void }>();
  private textures = new Map<string, THREE.CanvasTexture>();

  track<T extends { dispose(): void }>(item: T): T {
    this.items.add(item);
    return item;
  }

  /** Textura de un lienzo cacheado: el pintado se reutiliza entre tiradas y tableros. */
  texture(key: string, w: number, h: number, paint: Painter, color: boolean, create?: () => HTMLCanvasElement): THREE.CanvasTexture {
    const k = `${key}@${w}x${h}`;
    let t = this.textures.get(k);
    if (!t) {
      t = this.track(new THREE.CanvasTexture(paintCanvas(key, w, h, paint, create)));
      if (color) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      this.textures.set(k, t);
    }
    return t;
  }

  get size(): number {
    return this.items.size;
  }

  dispose(): void {
    for (const i of this.items) i.dispose();
    this.items.clear();
    this.textures.clear();
  }
}
