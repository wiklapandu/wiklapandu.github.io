import assert from 'node:assert/strict';
import { test } from 'node:test';
import { icons } from '../src/data/icons.ts';
import { links } from '../src/data/links.ts';
import { CAMP_RADIUS, START, obstacles, stations, type Point } from '../src/scripts/layout.ts';
import { route, step } from '../src/scripts/walk.ts';

const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/** Walks a route the way the scene does. */
function walk(from: Point, to: Point): Point {
  let p = from;
  for (const next of route(from, to, obstacles, CAMP_RADIUS)) {
    for (let i = 0; i < 600 && far(p, next) > 0.08; i++) {
      const d = far(p, next);
      p = step(p, ((next.x - p.x) / d) * 0.08, ((next.z - p.z) / d) * 0.08, obstacles, CAMP_RADIUS);
    }
  }
  return p;
}

test('every link has a tent and a 12 x 12 icon', () => {
  for (const { id } of links) {
    assert.ok(stations[id], id);
    assert.deepEqual(icons[id]?.map((row) => row.length), Array(12).fill(12), id);
  }
});

test('the hero reaches every tent from everywhere', () => {
  const doors = Object.values(stations).map((s) => s.door);
  const pocket = { x: 2.1, z: 2.1 }; // corner between the fire and two logs
  for (const from of [START, pocket, ...doors]) {
    for (const door of doors) assert.ok(far(walk(from, door), door) < 0.2, JSON.stringify({ from, door }));
  }
});

test('a click on a blocked spot ends next to it', () => {
  const fire = obstacles.find((o) => o.x === 0 && o.z === 0)!;
  const end = walk(START, fire);
  assert.ok(far(end, fire) > fire.r && far(end, fire) < fire.r + 1.2);
});

test('the hero never walks through things or out of the camp', () => {
  let p = START;
  for (let i = 0; i < 3000; i++) {
    const a = Math.floor(i / 60) * 2.4;
    p = step(p, Math.cos(a) * 0.08, Math.sin(a) * 0.08, obstacles, CAMP_RADIUS);
    assert.ok(Math.hypot(p.x, p.z) <= CAMP_RADIUS + 0.001);
    for (const o of obstacles) assert.ok(far(p, o) > o.r);
  }
});
