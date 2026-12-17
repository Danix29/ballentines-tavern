/** Entorno procedural (reflejos) y sol con sombras suaves (desactivadas en modo ahorro). */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { ResourceBin } from './resources';

export function buildLights(scene: THREE.Scene, renderer: THREE.WebGLRenderer, saver: boolean, bin: ResourceBin): void {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = bin.track(pmrem.fromScene(room, 0.04)).texture;
  scene.environmentIntensity = 0.55;
  room.dispose();
  pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xfff1dd, 0x20222c, 0.75));
  const sun = new THREE.DirectionalLight(0xfff0d8, 1.9);
  sun.position.set(3.5, 9, 3);
  if (!saver) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.radius = 4;
    sun.shadow.bias = -0.0006;
    const c = sun.shadow.camera;
    [c.left, c.right, c.top, c.bottom] = [-6, 6, 6, -6];
    bin.track({ dispose: () => sun.shadow.dispose() });
  }
  scene.add(sun);
}
