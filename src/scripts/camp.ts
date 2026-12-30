/** Everything that stands still: ground, tents, props, trees. */
import {
  Group,
  InstancedMesh,
  Mesh,
  Object3D,
  PlaneGeometry,
  type Texture,
} from 'three';
import type { Forest } from '../data/seasons.ts';
import { CAMP_RADIUS, stations, type TentId } from './layout.ts';
import {
  bake, ball, box, cone, fringe, group, lump, paint, pixelTexture, pixels, pole, put, seeded, shade, sheet, toon, tube,
  type V3,
} from './kit.ts';

const dice = { seed: 7 };
const random = seeded(dice);
const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;

// Grey textures: the part's own colour tints them.
const grey = (v: number) => `rgb(${v},${v},${v})`;
const wood = pixels(16, 16, (_, y) => grey(y % 5 === 0 ? 165 : random() < 0.2 ? 205 : 255));
const cloth = pixels(32, 32, (x, y) => {
  const fold = Math.sin(x * 0.8 + Math.sin(y * 0.18) * 1.4);
  return grey(fold > 0.72 ? 255 : fold < -0.78 ? 195 : 232);
});
const stone = pixels(16, 16, () => grey(pick([255, 255, 232, 205])));
// Light, middle or dark, per pixel. The season gives the colours.
const leafSpots = Array.from({ length: 32 * 32 }, (_, i) => {
  const x = i % 32;
  const y = Math.floor(i / 32);
  const v = Math.sin(x * 1.3 + y * 0.6) + Math.sin(y * 1.7 - x * 0.5) + random() * 1.5;
  return v > 1.3 ? 0 : v > 0 ? 1 : 2;
});
const stripes = (a: string, b: string, count: number) =>
  pixels(64, 32, (x, y) => {
    const fold = Math.sin(x * 0.7 + y * 0.05) > 0.8 ? 0.8 : 1;
    return shade(Math.floor((x / 64) * count) % 2 ? b : a, fold);
  });

const WOOD = paint('#8a5533', wood);
const DARK_WOOD = paint('#5f3828', wood);
const ROCK = paint('#a2957c', stone);
const DARK_ROCK = paint('#75675a', stone);
const SACK = paint('#a59078', cloth);
const IRON = paint('#6d7890');
const GOLD = paint('#e0a94c');

// ---------- Ground

function noise(size: number): (x: number, y: number) => number {
  const grid = Array.from({ length: size * size }, random);
  const wrap = (v: number) => ((v % size) + size) % size;
  return (x, y) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const left = wrap(x0);
    const right = wrap(x0 + 1);
    const above = wrap(y0) * size;
    const below = wrap(y0 + 1) * size;
    const top = grid[above + left]! + (grid[above + right]! - grid[above + left]!) * (x - x0);
    const low = grid[below + left]! + (grid[below + right]! - grid[below + left]!) * (x - x0);
    return top + (low - top) * (y - y0);
  };
}

function ground(forest: Forest): Mesh {
  const UNITS = 64;
  const PER_UNIT = 12;
  const size = UNITS * PER_UNIT;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const big = noise(32);
  const fine = noise(64);
  const cobble = noise(48);
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const grass = forest.grass.map(rgb);
  const dirt = ['#a07c55', '#ae8a60', '#b9966a'].map(rgb);

  const image = ctx.createImageData(size, size);
  const edges: [number, number][] = [];
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const x = px / PER_UNIT - UNITS / 2;
      const z = py / PER_UNIT - UNITS / 2;
      const out = Math.hypot(x * 0.92, z) - 9.4;
      const off = z > 0 ? Math.abs(x - 1.5 - Math.sin(z * 0.2) * 3) - 2 : 9;
      let isDirt = false;
      // The wobble stays within 3.1, so further out than this it is grass without working it out.
      if (out < 3.6 || off < 1.4) {
        const wobble = (big(x * 0.4 + 40, z * 0.4 + 40) - 0.5) * 5 + (fine(x * 1.6, z * 1.6) - 0.5) * 1.2;
        const depth = Math.min(out + wobble, z > 0 ? off + wobble * 0.3 : off);
        isDirt = depth < 0;
        if (Math.abs(depth) < 0.45 && random() < 0.05) edges.push([px, py]);
      }
      const tone = isDirt ? cobble(x * 1.1, z * 1.1) : big(x * 0.7, z * 0.7);
      const c = (isDirt ? dirt : grass)[tone < 0.36 ? 0 : tone < 0.66 ? 1 : 2]!;
      const i = (py * size + px) * 4;
      image.data[i] = c[0]!;
      image.data[i + 1] = c[1]!;
      image.data[i + 2] = c[2]!;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  const tuft = (x: number, y: number, light: string) => {
    ctx.fillStyle = forest.tuftShadow;
    ctx.fillRect(x - 1, y + 2, 4, 2);
    ctx.fillStyle = light;
    ctx.fillRect(x - 2, y - 1, 1, 3);
    ctx.fillRect(x - 1, y + 1, 1, 2);
    ctx.fillRect(x + 1, y - 3, 1, 5);
    ctx.fillRect(x + 3, y - 1, 1, 3);
  };
  for (const [x, y] of edges) tuft(x, y, pick(forest.tufts));
  for (let i = 0; i < 1300; i++) {
    const x = Math.floor(random() * size);
    const y = Math.floor(random() * size);
    if (Math.hypot(x - size / 2, y - size / 2) > 11.5 * PER_UNIT) tuft(x, y, pick(forest.tufts));
  }

  const mesh = new Mesh(new PlaneGeometry(UNITS, UNITS), toon(pixelTexture(canvas)).clone());
  mesh.material.vertexColors = false;
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return mesh;
}

// ---------- Tents. Each one opens towards +z.

/** Four-sided pavilion: the cream tent and the big red one. */
function pavilion(
  t: Object3D,
  o: { w: number; d: number; wall: number; top: number; roof: ReturnType<typeof paint>; side: ReturnType<typeof paint>; inside: ReturnType<typeof paint>; trim: ReturnType<typeof paint>; under: ReturnType<typeof paint>; teeth: number },
): void {
  const { w, d, wall, top } = o;
  const e = 0.4;
  const eave = wall - 0.15;
  const peak: V3 = [0, top, 0];
  const roof: V3[] = [[-w - e, eave, d + e], [w + e, eave, d + e], [w + e, eave, -d - e], [-w - e, eave, -d - e]];
  for (let i = 0; i < 4; i++) {
    const a = roof[i]!;
    const b = roof[(i + 1) % 4]!;
    put(t, sheet(peak, peak, b, a, 0.35), o.roof);
    put(t, fringe(a, b, o.teeth, 0.75), o.trim);
    put(t, fringe([a[0] * 1.01, a[1] - 0.02, a[2] * 1.01], [b[0] * 1.01, b[1] - 0.02, b[2] * 1.01], o.teeth, 0.5), o.under);
  }
  const base: V3[] = [[-w, 0, d], [-w, 0, -d], [w, 0, -d], [w, 0, d]];
  for (let i = 0; i < 3; i++) {
    const a = base[i]!;
    const b = base[i + 1]!;
    put(t, sheet([a[0], wall, a[2]], [b[0], wall, b[2]], b, a, 0, 2), o.side);
  }
  // Dark inside, and curtains tied to the sides.
  put(t, box(w * 1.96, wall, 0.1), o.inside, [0, wall / 2, -d + 0.15]);
  put(t, box(w * 1.96, 0.08, d * 1.96), o.inside, [0, 0.05, 0]);
  for (const s of [-1, 1]) {
    put(t, sheet([s * w, wall, d], [s * w * 0.1, wall, d], [s * w * 0.72, 0, d + 0.1], [s * w, 0, d], 0, 1), o.side);
    pole(t, [s * w, 0, d], [s * w, wall, d], 0.09, DARK_WOOD);
  }
  put(t, ball(0.18), GOLD, [0, top + 0.1, 0]);
}

function cushion(t: Object3D, color: string, at: V3, s = 1): void {
  put(t, ball(0.5), paint(color, cloth), at, [0.4, random() * 3, 0.2], [s, s * 0.45, s * 0.85]);
}

function book(t: Object3D, color: string, at: V3, turn = 0): void {
  put(t, box(0.75, 0.2, 0.55), paint(color), at, [0, turn, 0]);
  put(t, box(0.7, 0.12, 0.56), paint('#f1e7cb'), [at[0] + 0.05, at[1], at[2] + 0.03], [0, turn, 0]);
}

function sack(t: Object3D, x: number, z: number, s = 1, fill?: string): void {
  put(t, ball(0.55), SACK, [x, 0.45 * s, z], [0, 0, 0], [s, s * 0.95, s]);
  put(t, tube(0.36, 0.26, 0.3), SACK, [x, 1.02 * s, z], [0, 0, 0], [s, s, s]);
  if (!fill) return;
  for (let i = 0; i < 5; i++) {
    put(t, lump(0.15, 0.3, random, 0), paint(fill), [x + (random() - 0.5) * 0.4 * s, 1.18 * s, z + (random() - 0.5) * 0.4 * s]);
  }
}

function barrel(t: Object3D, x: number, z: number): void {
  put(t, tube(0.42, 0.42, 1.1, 10), WOOD, [x, 0.55, z]);
  put(t, tube(0.5, 0.5, 0.5, 10), WOOD, [x, 0.55, z]);
  for (const y of [0.22, 0.88]) put(t, tube(0.47, 0.47, 0.1, 10), IRON, [x, y, z]);
}

function crate(t: Object3D, x: number, z: number, turn: number, fill: string): void {
  const c = group(t, [x, 0, z], turn);
  put(c, box(1.3, 0.75, 1), WOOD, [0, 0.38, 0]);
  put(c, box(1.4, 0.12, 1.1), DARK_WOOD, [0, 0.72, 0]);
  for (let i = 0; i < 7; i++) {
    const h = 0.8 + random() * 0.9;
    const color = random() < 0.4 ? shade(fill, 1.7) : fill;
    put(c, cone(0.2, h, 5), paint(color), [(random() - 0.5) * 0.9, 0.7 + h / 2, (random() - 0.5) * 0.6], [(random() - 0.5) * 0.5, 0, (random() - 0.5) * 0.7]);
  }
}

function skull(t: Object3D, at: V3, turn: number, s: number): void {
  const k = group(t, at, turn);
  k.scale.setScalar(s);
  const bone = paint('#ece6d6');
  put(k, ball(0.5), bone, [0, 0.5, 0]);
  put(k, box(0.5, 0.35, 0.6), bone, [0, 0.25, 0.4]);
  for (const x of [-1, 1]) {
    put(k, box(0.2, 0.22, 0.12), paint('#3a2b2b'), [x * 0.22, 0.52, 0.46]);
    put(k, cone(0.13, 0.7, 5), bone, [x * 0.55, 0.9, 0], [0, 0, x * -0.7]);
  }
}

const tents: Record<TentId, (t: Object3D) => void> = {
  portfolio(t) {
    const red = '#c4452f';
    pavilion(t, {
      w: 2.7, d: 2, wall: 2.9, top: 5.4, teeth: 9,
      roof: paint('#ffffff', stripes('#cf4b33', '#efcf8c', 5)),
      side: paint('#ffffff', stripes('#b53a30', red, 6)),
      inside: paint('#4a5284'), trim: paint('#fff3d2'), under: paint(red),
    });
    for (const s of [-1, 1]) {
      put(t, sheet([s * 2.3, 2.9, 2.05], [s * 0.2, 2.9, 2.05], [s * 1.5, 0.1, 2.2], [s * 2.2, 0.1, 2.1], 0, 1), paint('#e8c791', cloth));
    }
    cushion(t, '#3b6fc4', [-0.5, 0.5, 0.9], 1.1);
    cushion(t, '#cdbf9b', [-1.3, 0.5, 2.6]);
    cushion(t, '#8d3f9f', [-2.4, 0.4, 2.9], 1.1);
    put(t, ball(0.95), paint('#1f7a4c', cloth), [1.5, 0.3, 2.4], [0, 0, 0], [1.15, 0.5, 1.05]);
    put(t, tube(0.16, 0.2, 0.7), paint('#9ed6e6'), [-2.7, 0.35, 3.7]);
    put(t, tube(0.18, 0.22, 0.8), paint('#2f7a5b'), [-3.2, 0.4, 3.3]);
  },

  medium(t) {
    pavilion(t, {
      w: 2.4, d: 2.1, wall: 2.5, top: 5.6, teeth: 8,
      roof: paint('#efe9d6', cloth), side: paint('#ddd3bd', cloth),
      inside: paint('#34509c'), trim: paint('#6f9fe0'), under: paint('#2c4ba0'),
    });
    ['#2f7a5b', '#b8392f', '#2f7a5b', '#d6603a'].forEach((c, i) => book(t, c, [2.6, 0.12 + i * 0.21, 3], i * 0.3));
    const open = group(t, [0.9, 0.25, 3.7], 0.3);
    for (const s of [-1, 1]) {
      put(open, box(0.55, 0.08, 0.75), paint('#fbf4dd'), [s * 0.27, 0, 0], [0, 0, s * 0.25]);
      for (const z of [-0.2, 0, 0.2]) put(open, box(0.35, 0.02, 0.05), paint('#8a7f8f'), [s * 0.27, 0.06, z], [0, 0, s * 0.25]);
    }
    // Travel chest
    const chest = group(t, [-3.4, 0, 2.2], 0.5);
    put(chest, box(2.4, 1, 1.3), DARK_WOOD, [0, 0.5, 0]);
    put(chest, tube(0.65, 0.65, 2.4, 10), WOOD, [0, 1, 0], [0, 0, Math.PI / 2]);
    for (const x of [-0.75, 0.75]) {
      put(chest, tube(0.69, 0.69, 0.22, 10), paint('#5b7fb8'), [x, 1, 0], [0, 0, Math.PI / 2]);
      put(chest, box(0.22, 1, 1.36), paint('#5b7fb8'), [x, 0.5, 0]);
    }
    put(chest, box(0.4, 0.5, 0.1), paint('#f1e7cb'), [0, 0.6, 0.68]);
  },

  linkedin(t) {
    const purple = paint('#7a3c9e', cloth);
    const [w, h, front, back] = [2.7, 4.6, 2.2, -2.2];
    for (const s of [-1, 1]) {
      put(t, sheet([0, h, front], [0, h, back], [s * w, 0, back], [s * w, 0, front], 0.35, 2), purple);
      // Gold hem and white lining along the opening
      pole(t, [0, h, front], [s * w, 0, front], 0.1, GOLD);
      pole(t, [0, h, back], [s * w, 0, back], 0.1, GOLD);
      pole(t, [s * w * 0.55, h * 0.47, front], [s * w * 0.55, h * 0.47, back], 0.07, GOLD);
      put(t, sheet([0, h, front], [s * 0.5, h - 0.85, front + 0.5], [s * (w + 0.4), 0, front + 0.8], [s * w, 0, front], 0, 1), paint('#e8e4f0', cloth));
    }
    put(t, tube(0.36, 0.36, 3.2, 10), paint('#a04cc4', cloth), [1.75, 2.25, 0], [Math.PI / 2, 0, 0]);
    put(t, sheet([0, h - 0.2, -1.6], [0.01, h - 0.2, -1.6], [w - 0.2, 0, -1.6], [-w + 0.2, 0, -1.6]), paint('#4a4470'));
    pole(t, [0, 0, front], [0, h + 0.3, front], 0.09, DARK_WOOD);
    put(t, box(2.6, 0.08, 1.7), paint('#a25c32', cloth), [-0.5, 0.08, 3.1], [0, 0.2, 0]);
    // Small white tent, pack and barrel
    put(t, cone(1.3, 3, 7), paint('#dcdae6', cloth), [3.8, 1.5, 0.8]);
    barrel(t, 3.4, -1.7);
    put(t, box(0.8, 0.9, 0.5), paint('#6b4a34'), [1.2, 0.5, 2.4], [0, -0.3, 0]);
    put(t, tube(0.2, 0.2, 0.9), paint('#5d8a5a'), [1.2, 1.05, 2.4], [0, 0, Math.PI / 2]);
    skull(t, [-2.8, 0, 3], 0.5, 0.8);
  },

  instagram(t) {
    const cover = paint('#ffffff', stripes('#7c8f3e', '#2c3a68', 6));
    put(t, sheet([-2.8, 3.8, 1.3], [2.8, 3.8, 1.3], [2.9, 0, -2.4], [-2.9, 0, -2.4], 0.5), cover);
    put(t, sheet([-2.8, 3.8, 1.3], [2.8, 3.8, 1.3], [3, 2.7, 2.7], [-3, 2.7, 2.7], 0.1), cover);
    put(t, fringe([-3, 2.7, 2.7], [3, 2.7, 2.7], 9, 0.45), paint('#7c8f3e'));
    for (const s of [-1, 1]) {
      pole(t, [s * 2.8, 0, 1.3], [s * 2.8, 4, 1.3], 0.1, DARK_WOOD);
      pole(t, [s * 2.95, 0, 2.7], [s * 2.95, 2.85, 2.7], 0.08, DARK_WOOD);
    }
    put(t, box(4.6, 0.06, 3), paint('#8c2c4a', cloth), [0, 0.05, 0.9]);
    crate(t, -1.5, 3.3, 0.15, '#2f6fd0');
    crate(t, 0.3, 2.9, -0.1, '#2f9e6a');
    sack(t, 2, 1.8, 0.9, '#8d3fc0');
    // A framed picture and a camera on its stand
    put(t, box(1.1, 0.9, 0.1), GOLD, [1.4, 1.5, -0.2], [-0.2, 0, 0]);
    put(t, box(0.9, 0.7, 0.1), paint('#7fc4e0'), [1.4, 1.5, -0.14], [-0.2, 0, 0]);
    put(t, cone(0.3, 0.45, 4), paint('#3f8f57'), [1.4, 1.42, -0.1], [-0.2, 0, 0], [1, 1, 0.3]);
    const stand: V3 = [3.4, 1.5, 3.2];
    for (const a of [0, 2.1, 4.2]) pole(t, stand, [3.4 + Math.cos(a) * 0.55, 0, 3.2 + Math.sin(a) * 0.55], 0.05, WOOD);
    put(t, box(0.65, 0.5, 0.45), paint('#5a3a2c'), [3.4, 1.75, 3.2]);
    put(t, tube(0.16, 0.2, 0.3), paint('#e0a94c'), [3.4, 1.75, 3.5], [Math.PI / 2, 0, 0]);
  },

  github(t) {
    const red = paint('#a82c42', cloth);
    const corner: V3[] = [[-2.7, 3, 2.1], [2.7, 3.2, 2.1], [2.7, 3.7, -2.1], [-2.7, 3.7, -2.1]];
    const peak: V3 = [0.2, 4.7, -0.4];
    corner.forEach((a, i) => {
      const b = corner[(i + 1) % 4]!;
      put(t, sheet(peak, peak, b, a, 0.7), red);
      put(t, fringe(a, b, 9, 0.8, random), paint(i ? '#8b2238' : '#b93148'));
      pole(t, [a[0], 0, a[2]], [a[0], a[1] + 0.2, a[2]], 0.1, DARK_WOOD);
    });
    put(t, box(1.1, 0.06, 0.8), paint('#8f8f9c', cloth), [0.9, 3.72, 0.95], [0.5, 0.2, -0.12]);
    // Workbench with an anvil, axe and shield
    put(t, box(2.4, 0.2, 1), WOOD, [-0.6, 1, -0.6]);
    for (const x of [-1.6, 0.4]) put(t, box(0.25, 1, 0.8), DARK_WOOD, [x, 0.5, -0.6]);
    put(t, box(0.6, 0.25, 0.3), paint('#c9c2b0'), [-1.1, 1.22, -0.5]);
    put(t, box(0.5, 0.12, 0.5), paint('#4f8fd0'), [-0.1, 1.16, -0.5], [0, 0.4, 0]);
    put(t, tube(0.45, 0.5, 0.6), DARK_WOOD, [1.3, 0.3, 0.8]);
    put(t, box(1, 0.3, 0.45), IRON, [1.3, 0.8, 0.8]);
    put(t, cone(0.2, 0.5, 5), IRON, [0.6, 0.82, 0.8], [0, 0, Math.PI / 2]);
    pole(t, [3.1, 0, 2.3], [3.5, 2.6, 1.9], 0.08, WOOD);
    put(t, tube(0.6, 0.6, 0.14, 3), paint('#7fa9e0'), [3.75, 2.2, 1.9], [Math.PI / 2, 0.4, 0]);
    put(t, tube(0.7, 0.7, 0.14, 12), paint('#3f6fb5'), [-3, 0.7, 0.2], [1.2, 0, 0]);
    put(t, ball(0.2), GOLD, [-3, 0.8, 0.3]);
    sack(t, 2, -1.2, 1);
    skull(t, [3.3, 0, 3], -0.4, 0.9);
  },
};

// ---------- Middle of the camp

function log(t: Object3D, x: number, z: number, along: boolean): void {
  const l = group(t, [x, 0.32, z], along ? Math.PI / 2 : 0);
  put(l, tube(0.32, 0.32, 3.6, 8), DARK_WOOD, [0, 0, 0], [0, 0, Math.PI / 2]);
  for (const s of [-1, 1]) put(l, tube(0.24, 0.24, 0.06, 8), paint('#d9a660'), [s * 1.82, 0, 0], [0, 0, Math.PI / 2]);
}

function firePlace(t: Object3D): void {
  put(t, tube(1.45, 1.45, 0.06, 14), paint('#5a4538'), [0, 0.04, 0]);
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2;
    put(t, lump(0.33, 0.4, random, 0), i % 3 ? DARK_ROCK : ROCK, [Math.cos(a) * 1.45, 0.15, Math.sin(a) * 1.45]);
  }
  for (const a of [0.3, 1.4, 2.5]) put(t, tube(0.13, 0.13, 1.7, 6), DARK_WOOD, [0, 0.2, 0], [0, a, Math.PI / 2 - 0.15]);
  for (const s of [-1, 1]) pole(t, [s * 1.1, 0, 0], [s * 1.1, 2.3, 0], 0.07, DARK_WOOD);
  pole(t, [-1.3, 2.2, 0], [1.3, 2.2, 0], 0.07, DARK_WOOD);
  pole(t, [0, 1.6, 0], [0, 2.2, 0], 0.03, IRON);
  put(t, ball(0.62), paint('#3b4152'), [0, 1.2, 0], [0, 0, 0], [1, 0.8, 1]);
  put(t, tube(0.62, 0.62, 0.14, 12), paint('#59627a'), [0, 1.55, 0]);
  put(t, tube(0.52, 0.52, 0.04, 12), paint('#c9a13f'), [0, 1.64, 0]);
}

function props(t: Object3D): void {
  firePlace(t);
  log(t, 0, -2.9, false);
  log(t, 0, 3, false);
  log(t, -3.1, 0, true);
  log(t, 3.1, 0, true);

  // Grindstone
  const g = group(t, [3.6, 0, 8.2], 0.1);
  put(g, tube(0.8, 0.8, 0.28, 14), paint('#98a0b4', stone), [0, 0.95, 0], [Math.PI / 2, 0, 0]);
  put(g, tube(0.15, 0.15, 0.7, 6), DARK_WOOD, [0, 0.95, 0], [Math.PI / 2, 0, 0]);
  for (const z of [-0.35, 0.35]) {
    put(g, box(2, 0.16, 0.14), WOOD, [0, 0.75, z]);
    for (const x of [-0.8, 0.8]) put(g, box(0.16, 0.8, 0.14), DARK_WOOD, [x, 0.4, z]);
  }

  // Potion table
  put(t, tube(0.85, 0.7, 0.25, 12), WOOD, [-3.4, 0.6, 8.4]);
  put(t, tube(0.25, 0.4, 0.6, 8), DARK_WOOD, [-3.4, 0.3, 8.4]);
  (['#e8632c', '#48b4e0', '#c85ad0', '#7fd06a'] as const).forEach((c, i) => {
    const x = -3.4 + Math.cos(i * 1.6) * 0.42;
    const z = 8.4 + Math.sin(i * 1.6) * 0.42;
    put(t, ball(0.2), paint(c), [x, 0.9, z]);
    put(t, tube(0.07, 0.07, 0.25, 6), paint('#e4f3f5'), [x, 1.15, z]);
  });

  sack(t, -4.7, -0.9, 1.1, '#8d3fc0');
  sack(t, -11, 7.4, 1, '#d8402c');
  sack(t, -5.3, 7.6, 0.9);
  barrel(t, 4.1, -7.4);
  barrel(t, 12.2, 1.2);

  // Training dummy
  pole(t, [4.4, 0, -10], [4.4, 2.2, -10], 0.12, DARK_WOOD);
  pole(t, [3.6, 1.6, -10], [5.2, 1.6, -10], 0.1, WOOD);
  put(t, ball(0.55), paint('#cdb083', cloth), [4.4, 2.6, -10]);
  put(t, tube(0.45, 0.35, 0.9), paint('#b08a58', cloth), [4.4, 1.5, -10]);

  for (const [x, z, s] of [[-5.2, 1.1, 0.5], [2.4, -4.3, 0.55], [-2.8, -4.4, 0.45], [5.4, 0.6, 0.5], [0.4, 9.6, 0.75], [1.2, 9.9, 0.5], [12.6, 8.4, 0.9], [13.6, 7.6, 0.6], [-7.8, 9.8, 0.7]] as const) {
    put(t, lump(s, 0.5, random), random() < 0.4 ? paint('#8f9468', stone) : ROCK, [x, s * 0.45, z], [0, random() * 6, 0], [1.2, 0.8, 1]);
  }
  // Low rock wall behind the camp
  for (let i = 0; i < 44; i++) {
    const a = Math.PI * (1.02 + (i / 44) * 0.96);
    const r = 13.4 + (random() - 0.5) * 0.7;
    const s = 0.7 + random() * 0.6;
    put(t, lump(s, 0.4, random, 0), DARK_ROCK, [Math.cos(a) * r, s * 0.6, Math.sin(a) * r * 0.95], [0, random() * 6, 0], [1, 1.2, 1]);
  }
}

// ---------- Plants

function tree(tone: string, leaves: Texture, snow?: string): Group {
  const t = new Group();
  const bark = paint('#7d4a35', wood);
  put(t, tube(0.4, 0.6, 2, 7), bark, [0, 1, 0]);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    pole(t, [Math.cos(a) * 0.3, 0.6, Math.sin(a) * 0.3], [Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3], 0.16, bark);
  }
  put(t, lump(1.9, 0.25, random, 2), paint(tone, leaves), [0, 3.6, 0]);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.3;
    const color = i % 2 ? (snow ?? shade(tone, 1.35)) : tone;
    put(t, lump(1.15 + random() * 0.3, 0.3, random, 1), paint(color, leaves), [Math.cos(a) * 1.5, 3 + random() * 1.4, Math.sin(a) * 1.5]);
  }
  put(t, lump(1.2, 0.25, random, 1), paint(snow ?? shade(tone, 1.5), leaves), [-0.3, 4.9, 0.3]);
  return t;
}

function bush(tone: string, leaves: Texture, snow?: string): Group {
  const t = new Group();
  put(t, lump(1, 0.35, random, 1), paint(tone, leaves), [0, 0.6, 0]);
  put(t, lump(0.7, 0.35, random, 1), paint(snow ?? shade(tone, 1.4), leaves), [0.6, 0.5, 0.3]);
  put(t, lump(0.65, 0.35, random, 1), paint(tone, leaves), [-0.7, 0.45, 0.2]);
  return t;
}

function grass(blades: Forest['blades']): Group {
  const t = new Group();
  for (let i = 0; i < 5; i++) {
    put(t, cone(0.13, 0.5 + random() * 0.35, 3), paint(pick(blades)), [(random() - 0.5) * 0.9, 0.25, (random() - 0.5) * 0.7], [(random() - 0.5) * 0.7, 0, (random() - 0.5) * 0.7]);
  }
  return t;
}

function scatter(place: Group, model: Group, count: number, spot: () => [number, number], min: number, max: number): void {
  const at = new Object3D();
  const spots = Array.from({ length: count }, () => {
    const [x, z] = spot();
    at.position.set(x, 0, z);
    at.rotation.y = random() * Math.PI * 2;
    at.scale.setScalar(min + random() * (max - min));
    at.updateMatrix();
    return at.matrix.clone();
  });
  for (const part of bake(model)) {
    const many = new InstancedMesh(part.geometry, part.material, count);
    spots.forEach((matrix, i) => many.setMatrixAt(i, matrix));
    many.castShadow = many.receiveShadow = true;
    place.add(many);
  }
}

/** A spot between two rings, away from the open front of the camp. */
const ring = (from: number, to: number, front: number) => (): [number, number] => {
  for (;;) {
    const a = random() * Math.PI * 2;
    const r = from + random() * (to - from);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (z < front || Math.abs(x) > 17) return [x, z];
  }
};

/** Lets a tap or a scroll in, so a slow phone is never stuck for the whole build. */
export const pause = () => new Promise<void>((done) => setTimeout(done));

const firstSeed = dice.seed;

/** The whole camp in one season. Every season gets the same layout. */
export async function buildCamp(forest: Forest): Promise<Group> {
  dice.seed = firstSeed;
  const place = new Group();
  place.add(ground(forest));
  await pause();
  const camp = new Group();
  for (const [id, { tent, turn }] of Object.entries(stations)) {
    tents[id as TentId](group(camp, [tent.x, 0, tent.z], turn));
    await pause();
  }
  props(camp);
  await pause();
  place.add(...bake(camp));
  await pause();

  const { snow, spots } = forest;
  const leaves = pixels(32, 32, (x, y) => ['#ffffff', ...spots][leafSpots[y * 32 + x]!]!);
  for (const tone of forest.trees) {
    scatter(place, tree(tone, leaves, snow), 20, ring(15.8, 28, 3), 0.85, 1.25);
    await pause();
  }
  for (const tone of forest.bushes) {
    scatter(place, bush(tone, leaves, snow), 16, ring(CAMP_RADIUS + 1.5, 24, 99), 0.7, 1.3);
    await pause();
  }
  scatter(place, grass(forest.blades), 170, ring(11.5, 24, 99), 0.7, 1.2);
  await pause();
  return place;
}
