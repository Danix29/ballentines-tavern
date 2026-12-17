/** Mundo físico de la bandeja y cuerpo de cada dado (cannon-es). */
import * as CANNON from 'cannon-es';
import type { DieShape } from './geometry';

export function createWorld(halfW: number, halfD: number): { world: CANNON.World; dieMaterial: CANNON.Material } {
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -45, 0) });
  world.allowSleep = true;
  const die = new CANNON.Material('die');
  const tray = new CANNON.Material('tray');
  world.addContactMaterial(new CANNON.ContactMaterial(die, tray, { friction: 0.35, restitution: 0.32 }));
  world.addContactMaterial(new CANNON.ContactMaterial(die, die, { friction: 0.2, restitution: 0.3 }));
  // Suelo, techo y cuatro paredes.
  const planes: [number, number, number, number, number][] = [
    [0, 0, 0, -Math.PI / 2, 0],
    [0, 8, 0, Math.PI / 2, 0],
    [-halfW, 0, 0, 0, Math.PI / 2],
    [halfW, 0, 0, 0, -Math.PI / 2],
    [0, 0, -halfD, 0, 0],
    [0, 0, halfD, 0, Math.PI],
  ];
  for (const [x, y, z, rx, ry] of planes) {
    const body = new CANNON.Body({ mass: 0, shape: new CANNON.Plane(), material: tray });
    body.position.set(x, y, z);
    body.quaternion.setFromEuler(rx, ry, 0);
    world.addBody(body);
  }
  return { world, dieMaterial: die };
}

/** Cuerpo convexo lanzado desde el borde cercano de la bandeja. `power` 0..1. */
export function throwBody(shape: DieShape, material: CANNON.Material, index: number, total: number, power: number, halfD: number): CANNON.Body {
  const verts: CANNON.Vec3[] = [];
  const idx = new Map<string, number>();
  const faces: number[][] = shape.faces.map((f) =>
    f.verts.map((v) => {
      const k = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
      if (!idx.has(k)) {
        idx.set(k, verts.length);
        verts.push(new CANNON.Vec3(v.x, v.y, v.z));
      }
      return idx.get(k) as number;
    }),
  );
  const body = new CANNON.Body({ mass: 1, material, sleepSpeedLimit: 0.15, sleepTimeLimit: 0.4, angularDamping: 0.15, linearDamping: 0.05 });
  body.addShape(new CANNON.ConvexPolyhedron({ vertices: verts, faces }));
  const spread = (index - (total - 1) / 2) * Math.min(1.7, 5 / Math.max(1, total - 1));
  body.position.set(spread + (Math.random() - 0.5), 3.5 + index * 0.4, halfD - 1.2);
  body.quaternion.setFromEuler(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
  body.velocity.set((Math.random() - 0.5) * 5, -2 - 4 * power, -(8 + 8 * power));
  const spin = () => (Math.random() - 0.5) * 30 * (0.6 + power);
  body.angularVelocity.set(spin(), spin(), spin());
  return body;
}
