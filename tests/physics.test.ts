import { describe, expect, it } from 'vitest';
import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { createDieShape, readTopValue, type DieType } from '@/features/dice3d/geometry';

/** Verifica que los poliedros convexos de cannon-es (orden de caras) reposan planos sobre el suelo. */
describe('física de dados (headless)', () => {
  const types: DieType[] = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20'];
  it.each(types)('%s reposa sobre una cara plana', (t) => {
    const shape = createDieShape(t, 0.9);
    const verts: CANNON.Vec3[] = [];
    const idx = new Map<string, number>();
    const faces = shape.faces.map((f) =>
      f.verts.map((v) => {
        const k = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
        if (!idx.has(k)) { idx.set(k, verts.length); verts.push(new CANNON.Vec3(v.x, v.y, v.z)); }
        return idx.get(k) as number;
      }),
    );
    const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -45, 0) });
    const floor = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() });
    floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    world.addBody(floor);
    const body = new CANNON.Body({ mass: 1, angularDamping: 0.15 });
    body.addShape(new CANNON.ConvexPolyhedron({ vertices: verts, faces }));
    body.position.set(0, 3, 0);
    body.quaternion.setFromEuler(1.1, 0.7, 2.3);
    body.angularVelocity.set(8, 5, 3);
    world.addBody(body);
    for (let i = 0; i < 60 * 8; i++) world.step(1 / 60);
    expect(body.position.y).toBeGreaterThan(0.2); // no atraviesa el suelo
    const q = new THREE.Quaternion(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
    // La cara que apunta hacia arriba (d4: hacia abajo) debe estar casi vertical → reposa plana.
    const sign = t === 'd4' ? -1 : 1;
    const best = Math.max(...shape.faces.map((f) => f.normal.clone().applyQuaternion(q).y * sign));
    expect(best).toBeGreaterThan(0.97);
    expect(readTopValue(shape, q)).toBeGreaterThanOrEqual(1);
  });
});
