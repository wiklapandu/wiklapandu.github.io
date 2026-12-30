/** Small kit for building low-poly props with pixel textures, merged into few draw calls. */
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  BoxGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  NearestFilter,
  RedFormat,
  RepeatWrapping,
  SRGBColorSpace,
  SphereGeometry,
  type Object3D,
  type Texture,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type V3 = [number, number, number];

/** Same camp on every visit. */
export function seeded(dice: { seed: number }): () => number {
  return () => {
    const seed = (dice.seed = (dice.seed + 0x6d2b79f5) | 0);
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pixels(w: number, h: number, colorAt: (x: number, y: number) => string): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      ctx.fillStyle = colorAt(x, y);
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return pixelTexture(canvas);
}

export function pixelTexture(canvas: HTMLCanvasElement): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.magFilter = texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

const swatches = new Map<string, MeshBasicMaterial>();
/** Colour and texture of a part. Lighting is added when the parts are merged. */
export function paint(color: string, map: Texture | null = null): MeshBasicMaterial {
  const key = color + (map?.uuid ?? '');
  let swatch = swatches.get(key);
  if (!swatch) swatches.set(key, (swatch = new MeshBasicMaterial({ color, map })));
  return swatch;
}

export function put(
  parent: Object3D,
  geometry: BufferGeometry,
  material: MeshBasicMaterial,
  at: V3 = [0, 0, 0],
  turn: V3 = [0, 0, 0],
  scale: V3 = [1, 1, 1],
): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(...at);
  mesh.rotation.set(...turn);
  mesh.scale.set(...scale);
  parent.add(mesh);
  return mesh;
}

export function group(parent: Object3D, at: V3 = [0, 0, 0], turn = 0): Group {
  const g = new Group();
  g.position.set(...at);
  g.rotation.y = turn;
  parent.add(g);
  return g;
}

// Four steps of light, like a small palette.
const steps = new DataTexture(new Uint8Array([105, 150, 215, 255]), 4, 1, RedFormat);
steps.minFilter = steps.magFilter = NearestFilter;
steps.needsUpdate = true;

const lit = new Map<Texture | null, MeshToonMaterial>();
export function toon(map: Texture | null): MeshToonMaterial {
  let material = lit.get(map);
  if (!material) {
    material = new MeshToonMaterial({ map, gradientMap: steps, vertexColors: true, side: DoubleSide });
    lit.set(map, material);
  }
  return material;
}

/** Merges the parts of an unplaced group into one lit mesh per texture. */
export function bake(source: Object3D): Mesh[] {
  source.updateMatrixWorld(true);
  const byMap = new Map<Texture | null, BufferGeometry[]>();
  source.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const { color, map } = o.material as MeshBasicMaterial;
    const g: BufferGeometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    const count = g.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
    g.setAttribute('color', new BufferAttribute(colors, 3));
    byMap.set(map, [...(byMap.get(map) ?? []), g]);
  });
  return [...byMap].map(([map, parts]) => {
    const mesh = new Mesh(mergeGeometries(parts), toon(map));
    mesh.castShadow = mesh.receiveShadow = true;
    for (const part of parts) part.dispose();
    return mesh;
  });
}

export function baked(source: Object3D): Group {
  return new Group().add(...bake(source));
}

// Shapes

export function flat(geometry: BufferGeometry): BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.computeVertexNormals();
  return g;
}

export const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
export const tube = (top: number, bottom: number, h: number, sides = 8) => new CylinderGeometry(top, bottom, h, sides);
export const cone = (r: number, h: number, sides = 6) => flat(new ConeGeometry(r, h, sides));
export const ball = (r: number) => new SphereGeometry(r, 12, 8);

/** A rough lump: rocks and leaves. */
export function lump(r: number, rough: number, random: () => number, detail = 1): BufferGeometry {
  const g = new IcosahedronGeometry(r, detail);
  const p = g.getAttribute('position');
  const seen = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((n) => n.toFixed(3)).join();
    let k = seen.get(key);
    if (k === undefined) seen.set(key, (k = 1 + (random() - 0.5) * rough));
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

/** A hanging piece of cloth between four corners (a-b on top, d-c below). */
export function sheet(a: V3, b: V3, c: V3, d: V3, sag = 0, repeat = 1): BufferGeometry {
  const n = 6;
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const v = j / n;
      for (let k = 0; k < 3; k++) {
        const top = a[k]! + (b[k]! - a[k]!) * u;
        const low = d[k]! + (c[k]! - d[k]!) * u;
        const drop = k === 1 ? sag * 16 * u * (1 - u) * v * (1 - v) : 0;
        position.push(top + (low - top) * v - drop);
      }
      uv.push(u * repeat, 1 - v);
      if (i < n && j < n) {
        const p = j * (n + 1) + i;
        index.push(p, p + n + 1, p + 1, p + 1, p + n + 1, p + n + 2);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Zigzag trim hanging from the edge a-b. */
export function fringe(a: V3, b: V3, teeth: number, drop: number, random?: () => number): BufferGeometry {
  const position: number[] = [];
  const at = (t: number, y: number) =>
    position.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - y, a[2] + (b[2] - a[2]) * t);
  for (let i = 0; i < teeth; i++) {
    const l = i / teeth;
    const r = (i + 1) / teeth;
    const low = drop * (random ? 0.4 + random() * 1.2 : 1);
    at(l, 0), at(l, drop * 0.4), at(r, 0);
    at(r, 0), at(l, drop * 0.4), at(r, drop * 0.4);
    at(l, drop * 0.4), at((l + r) / 2, low), at(r, drop * 0.4);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  g.computeVertexNormals();
  return g;
}

/** A pole between two points. */
export function pole(parent: Object3D, a: V3, b: V3, r: number, material: MeshBasicMaterial): void {
  const mesh = put(parent, tube(r, r, 1, 6), material);
  const from = mesh.position.clone().set(...a);
  const to = from.clone().set(...b);
  mesh.position.copy(from).lerp(to, 0.5);
  mesh.scale.y = from.distanceTo(to);
  mesh.quaternion.setFromUnitVectors(mesh.up.clone(), to.sub(from).normalize());
}

export const shade = (color: string, by: number) => `#${new Color(color).multiplyScalar(by).getHexString()}`;
