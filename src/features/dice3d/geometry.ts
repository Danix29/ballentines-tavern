import * as THREE from 'three';

export type DieType = 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20';
export const DIE_SIDES: Record<DieType, number> = { d4: 4, d6: 6, d8: 8, d10: 10, d12: 12, d20: 20 };

export interface Face {
  /** Vértices ordenados en sentido antihorario visto desde fuera. */
  verts: THREE.Vector3[];
  normal: THREE.Vector3;
  center: THREE.Vector3;
  value: number;
  /** Radio aproximado de la cara (para escalar el número). */
  size: number;
}
export interface DieShape {
  type: DieType;
  faces: Face[];
  geometry: THREE.BufferGeometry;
  radius: number;
}

const key = (v: THREE.Vector3) => `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;

function orderFace(points: THREE.Vector3[], normal: THREE.Vector3): THREE.Vector3[] {
  const c = points.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(points.length);
  const ref = points[0]!.clone().sub(c).normalize();
  const side = new THREE.Vector3().crossVectors(normal, ref);
  return points
    .map((p) => {
      const d = p.clone().sub(c);
      return { p, a: Math.atan2(d.dot(side), d.dot(ref)) };
    })
    .sort((a, b) => a.a - b.a)
    .map((x) => x.p);
}

function makeFace(points: THREE.Vector3[]): Omit<Face, 'value'> {
  const center = points.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(points.length);
  const n0 = new THREE.Vector3().crossVectors(points[1]!.clone().sub(points[0]!), points[2]!.clone().sub(points[0]!)).normalize();
  const normal = n0.dot(center) < 0 ? n0.negate() : n0;
  const verts = orderFace(points, normal);
  const size = Math.max(...verts.map((v) => v.distanceTo(center)));
  return { verts, normal, center, size };
}

/** Agrupa los triángulos coplanares (mismo plano, no solo misma normal) de una geometría en caras poligonales. */
function facesFromGeometry(g: THREE.BufferGeometry): Omit<Face, 'value'>[] {
  const ni = g.index ? g.toNonIndexed() : g;
  const pos = ni.getAttribute('position');
  const groups: { n: THREE.Vector3; d: number; pts: Map<string, THREE.Vector3> }[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    const a = new THREE.Vector3().fromBufferAttribute(pos, i);
    const b = new THREE.Vector3().fromBufferAttribute(pos, i + 1);
    const c = new THREE.Vector3().fromBufferAttribute(pos, i + 2);
    const n = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
    const d = n.dot(a);
    let grp = groups.find((x) => x.n.dot(n) > 0.9995 && Math.abs(x.d - d) < 1e-3);
    if (!grp) {
      grp = { n, d, pts: new Map() };
      groups.push(grp);
    }
    for (const v of [a, b, c]) grp.pts.set(key(v), v);
  }
  const faces = groups.map((x) => makeFace([...x.pts.values()]));
  if (ni !== g) ni.dispose();
  g.dispose();
  return faces;
}

/** Trapezoedro pentagonal (d10): 10 caras en cometa. */
function d10Faces(r: number): Omit<Face, 'value'>[] {
  const z0 = r / 9.4721; // altura de anillo para que las caras sean planas
  const ring = (k: number) => {
    const ang = (k % 10) * (Math.PI / 5);
    return new THREE.Vector3(Math.cos(ang) * r, Math.sin(ang) * r, k % 2 === 0 ? z0 : -z0);
  };
  const T = new THREE.Vector3(0, 0, r);
  const B = new THREE.Vector3(0, 0, -r);
  const out: Omit<Face, 'value'>[] = [];
  for (let j = 0; j < 5; j++) {
    out.push(makeFace([T, ring(2 * j), ring(2 * j + 1), ring(2 * j + 2)]));
    out.push(makeFace([B, ring(2 * j + 1), ring(2 * j + 2), ring(2 * j + 3)]));
  }
  return out;
}

/** Asigna valores 1..n con caras opuestas sumando n+1 (d4 correlativo). */
function assignValues(faces: Omit<Face, 'value'>[], sides: number): Face[] {
  const out: Face[] = faces.map((f) => ({ ...f, value: 0 }));
  if (sides === 4) {
    out.forEach((f, i) => (f.value = i + 1));
    return out;
  }
  let next = 1;
  for (const f of out) {
    if (f.value) continue;
    f.value = next;
    const opp = out.find((o) => !o.value && o.normal.dot(f.normal) < -0.99);
    if (opp) opp.value = sides + 1 - next;
    next++;
    while (out.some((o) => o.value === next)) next++;
  }
  return out;
}

function buildGeometry(faces: Face[]): THREE.BufferGeometry {
  const p: number[] = [];
  const uv: number[] = [];
  for (const [k, f] of faces.entries()) {
    // UV planas por cara, giradas y desplazadas para que el patrón no se repita igual en todas.
    const u = f.verts[0]!.clone().sub(f.center).normalize().applyAxisAngle(f.normal, k * 2.4);
    const w = new THREE.Vector3().crossVectors(f.normal, u);
    const off = ((k * 0.37) % 1) * 0.25 - 0.125;
    for (let i = 1; i < f.verts.length - 1; i++) {
      for (const v of [f.verts[0]!, f.verts[i]!, f.verts[i + 1]!]) {
        p.push(v.x, v.y, v.z);
        const d = v.clone().sub(f.center);
        uv.push(0.5 + off + (d.dot(u) / f.size) * 0.36, 0.5 - off + (d.dot(w) / f.size) * 0.36);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

export function createDieShape(type: DieType, radius = 1): DieShape {
  let raw: Omit<Face, 'value'>[];
  switch (type) {
    case 'd4': raw = facesFromGeometry(new THREE.TetrahedronGeometry(radius)); break;
    case 'd6': raw = facesFromGeometry(new THREE.BoxGeometry(radius * 1.2, radius * 1.2, radius * 1.2)); break;
    case 'd8': raw = facesFromGeometry(new THREE.OctahedronGeometry(radius)); break;
    case 'd10': raw = d10Faces(radius); break;
    case 'd12': raw = facesFromGeometry(new THREE.DodecahedronGeometry(radius)); break;
    case 'd20': raw = facesFromGeometry(new THREE.IcosahedronGeometry(radius)); break;
  }
  const faces = assignValues(raw, DIE_SIDES[type]);
  return { type, faces, geometry: buildGeometry(faces), radius };
}

/** Dirección "arriba" del numeral: hacia un vértice, salvo en el d6, que queda recto apuntando a una arista. */
export function faceUpAxis(f: Face): THREE.Vector3 {
  const tip = f.verts.length === 4 && Math.abs(f.verts[0]!.distanceTo(f.verts[1]!) - f.verts[1]!.distanceTo(f.verts[2]!)) < 1e-3 ? f.verts[0]!.clone().add(f.verts[1]!).multiplyScalar(0.5) : f.verts[0]!.clone();
  return tip.sub(f.center).normalize();
}

/** Cara ganadora en el mundo (d4: la cara contra el suelo). */
export function readTopFace(shape: DieShape, quaternion: THREE.Quaternion): Face {
  const up = new THREE.Vector3(0, 1, 0);
  const sign = shape.type === 'd4' ? -1 : 1;
  let best = shape.faces[0]!;
  let bestDot = -Infinity;
  for (const f of shape.faces) {
    const d = f.normal.clone().applyQuaternion(quaternion).dot(up) * sign;
    if (d > bestDot) {
      bestDot = d;
      best = f;
    }
  }
  return best;
}

/** Valor de la cara superior en el mundo (d4: cara contra el suelo). */
export const readTopValue = (shape: DieShape, quaternion: THREE.Quaternion): number => readTopFace(shape, quaternion).value;

/** d100 = decenas (d10 con valor 10→00) + unidades (10→0); 00+0 = 100. */
export function combineD100(tensFace: number, unitsFace: number): number {
  const tens = (tensFace % 10) * 10;
  const units = unitsFace % 10;
  const total = tens + units;
  return total === 0 ? 100 : total;
}
