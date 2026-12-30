import type { Circle, Point } from './layout.ts';

const BODY = 0.4;
const CELL = 0.5;

/** Moves from a point, sliding along whatever is in the way. */
export function step(from: Point, dx: number, dz: number, obstacles: Circle[], limit: number): Point {
  let x = from.x + dx;
  let z = from.z + dz;
  for (const o of obstacles) {
    const ox = x - o.x;
    const oz = z - o.z;
    const d = Math.hypot(ox, oz);
    const min = o.r + BODY;
    if (d < min) {
      x = d ? o.x + (ox / d) * min : o.x + min;
      z = d ? o.z + (oz / d) * min : o.z;
    }
  }
  const out = Math.hypot(x, z);
  return out > limit ? { x: (x / out) * limit, z: (z / out) * limit } : { x, z };
}

/** The points to walk through to get somewhere, or to the closest free spot. */
export function route(from: Point, to: Point, obstacles: Circle[], limit: number): Point[] {
  const free = (p: Point) =>
    Math.hypot(p.x, p.z) <= limit && obstacles.every((o) => Math.hypot(p.x - o.x, p.z - o.z) >= o.r + BODY);
  const clear = (a: Point, b: Point) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1);
    for (let i = 1; i <= n; i++) {
      if (!free({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n })) return false;
    }
    return true;
  };
  if (clear(from, to)) return [to];

  const half = Math.ceil(limit / CELL);
  const size = half * 2 + 1;
  const point = (i: number): Point => ({ x: ((i % size) - half) * CELL, z: (Math.floor(i / size) - half) * CELL });
  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

  // Breadth first over the grid, starting from the free cells around the hero.
  const previous = new Map<number, number>();
  const queue: number[] = [];
  for (let i = 0; i < size * size; i++) {
    const p = point(i);
    if (distance(p, from) < CELL * 2 && free(p)) {
      previous.set(i, -1);
      queue.push(i);
    }
  }
  let best = queue[0];
  if (best === undefined) return [];
  for (const cell of queue) {
    if (distance(point(cell), to) < distance(point(best), to)) best = cell;
    const col = cell % size;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const next = cell + dc + dr * size;
      if (col + dc < 0 || col + dc >= size || next < 0 || next >= size * size) continue;
      if (previous.has(next) || !free(point(next))) continue;
      previous.set(next, cell);
      queue.push(next);
    }
  }

  const cells: Point[] = free(to) ? [to] : [];
  for (let i = best; i >= 0; i = previous.get(i) ?? -1) cells.unshift(point(i));

  // Cut the corners the grid added.
  const path: Point[] = [];
  let at = from;
  for (let i = 0; i < cells.length; ) {
    let far = i;
    for (let j = cells.length - 1; j > i; j--) {
      if (clear(at, cells[j]!)) {
        far = j;
        break;
      }
    }
    at = cells[far]!;
    path.push(at);
    i = far + 1;
  }
  return path;
}
