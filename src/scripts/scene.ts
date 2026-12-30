import {
  AmbientLight,
  BasicShadowMap,
  BoxGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  OctahedronGeometry,
  OrthographicCamera,
  Plane,
  PointLight,
  RingGeometry,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  type MeshNormalMaterial,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPixelatedPass } from 'three/addons/postprocessing/RenderPixelatedPass.js';
import type { Forest } from '../data/seasons.ts';
import { buildCamp, pause } from './camp.ts';
import { crowd, hero as makeHero } from './folk.ts';
import { CAMP_RADIUS, START, obstacles, stations, type Point } from './layout.ts';
import { route, step } from './walk.ts';

const PITCH = 0.72;
const TURN_LIMIT = 0.8;
const SPEED = 5.2;
const NEAR_DOOR = 1.5;

const KEYS: Record<string, [number, number]> = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

interface Options {
  canvas: HTMLCanvasElement;
  forest: Forest;
  /** Name signs that follow the tents, by link id. */
  signs: Map<string, HTMLElement>;
  /** The hero arrived at a tent, or left it (null). */
  onStation(id: string | null): void;
  onFirstMove(): void;
}

interface Camp {
  highlight(id: string | null): void;
  setForest(next: Forest): Promise<void>;
}

export async function startCamp({ canvas, forest, signs, onStation, onFirstMove }: Options): Promise<Camp> {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' });
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = BasicShadowMap;
  // The pixel pass renders the scene twice; the shadows only need drawing once per frame.
  renderer.shadowMap.autoUpdate = false;

  const scene = new Scene();
  scene.add(new AmbientLight('#b9c4ff', 1.15));
  const sun = new DirectionalLight('#fff0cf', 2.5);
  sun.position.set(-14, 26, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 70 });
  sun.shadow.normalBias = 0.08;
  scene.add(sun);

  // Each season is built the first time it is shown, then kept.
  const camps = new Map<Forest, Group>();
  const show = async (next: Forest) => {
    let camp = camps.get(next);
    if (!camp) {
      camp = await buildCamp(next);
      camps.set(next, camp);
      scene.add(camp);
    }
    for (const other of camps.values()) other.visible = other === camp;
    scene.background = new Color(next.beyond);
  };
  let showing = show(forest);
  await showing;
  await pause();
  const cast = new Group();
  scene.add(cast);
  const people = crowd(cast);
  const hero = makeHero();
  hero.root.position.set(START.x, 0, START.z);
  const ringMark = new Mesh(new RingGeometry(0.55, 0.72, 16), new MeshBasicMaterial({ color: '#ffd24a' }));
  ringMark.rotation.x = -Math.PI / 2;
  ringMark.position.y = 0.05;
  hero.root.add(ringMark);
  scene.add(hero.root);

  // Fire: little cubes that rise and cool down.
  const FLAMES = 22;
  const flames = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial(), FLAMES);
  flames.frustumCulled = false;
  scene.add(flames);
  const heat = ['#fff2a8', '#ffc53d', '#f5822a', '#d8402c'].map((c) => new Color(c));
  const glow = new PointLight('#ff9a3d', 12, 9, 1.4);
  glow.position.set(0, 0.8, 1.5);
  scene.add(glow);
  const dummy = new Object3D();
  const burn = (t: number) => {
    for (let i = 0; i < FLAMES; i++) {
      const life = (t * (0.7 + (i % 5) * 0.12) + i * 0.37) % 1;
      const a = i * 2.4;
      const r = 0.75 * (1 - life * 0.6);
      dummy.position.set(Math.cos(a) * r, 0.25 + life * 1.1, Math.sin(a) * r);
      dummy.scale.setScalar(0.34 * (1 - life) + 0.05);
      dummy.updateMatrix();
      flames.setMatrixAt(i, dummy.matrix);
      flames.setColorAt(i, heat[Math.floor(life * heat.length)]!);
    }
    flames.instanceMatrix.needsUpdate = true;
    if (flames.instanceColor) flames.instanceColor.needsUpdate = true;
    glow.intensity = 12 + Math.sin(t * 11) * 2 + Math.sin(t * 17) * 1.5;
  };

  // A quest marker and a click area per tent.
  const markers = new Map<string, Mesh>();
  const areas: Mesh[] = [];
  const gem = new OctahedronGeometry(0.42);
  const gold = new MeshBasicMaterial({ color: '#ffd24a' });
  const hidden = new MeshBasicMaterial();
  for (const id of signs.keys()) {
    const s = stations[id];
    if (!s) continue;
    const marker = new Mesh(gem, gold);
    marker.position.set(s.tent.x, s.sign + 0.8, s.tent.z);
    markers.set(id, marker);
    const area = new Mesh(new BoxGeometry(s.tent.r * 1.7, s.sign, s.tent.r * 1.7), hidden);
    area.position.set(s.tent.x, s.sign / 2, s.tent.z);
    area.visible = false; // still found by the raycaster
    area.name = id;
    areas.push(area);
    scene.add(marker, area);
  }

  const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 140);
  const pixelPass = new RenderPixelatedPass(1, scene, camera, { normalEdgeStrength: 0.25, depthEdgeStrength: 0.55 });
  // Tent cloth has one side only; without this the outline pass sees through it.
  (pixelPass as unknown as { _normalMaterial: MeshNormalMaterial })._normalMaterial.side = DoubleSide;
  const composer = new EffectComposer(renderer);
  composer.addPass(pixelPass);
  composer.addPass(new OutputPass());

  // ---------- View

  let width = 1;
  let height = 1;
  let texel = 1; // world units per drawn pixel
  let follow = 0.5;
  let stale = true; // the canvas was cleared and needs a new picture
  const resize = () => {
    stale = true;
    width = innerWidth;
    height = innerHeight;
    // The scene is drawn small and enlarged by whole pixels: that is the pixel art.
    const zoom = Math.max(2, Math.round(Math.min(width * 1.4, height) / 300));
    const cols = Math.ceil(width / zoom);
    const rows = Math.ceil(height / zoom);
    renderer.setSize(cols, rows, false);
    composer.setSize(cols, rows);
    canvas.style.width = `${cols * zoom}px`;
    canvas.style.height = `${rows * zoom}px`;
    // Wide screens see the whole camp, narrow ones follow the hero.
    const tall = Math.min(25, Math.max(22, 19 / (width / height)));
    follow = width / height > 1.3 ? 0.25 : 0.85;
    texel = tall / rows;
    camera.top = tall / 2;
    camera.bottom = -tall / 2;
    camera.right = (tall / 2) * (cols / rows);
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
  };
  resize();
  addEventListener('resize', resize);

  let yaw = 0;
  const focus = new Vector3(START.x * follow, 0, START.z * follow);
  const right = new Vector3();
  const up = new Vector3();
  const back = new Vector3();
  const aim = () => {
    back.set(Math.sin(yaw) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(yaw) * Math.cos(PITCH));
    right.set(Math.cos(yaw), 0, -Math.sin(yaw));
    up.crossVectors(back, right);
    // Move by whole drawn pixels, or everything shimmers while walking.
    const x = Math.round(focus.dot(right) / texel) * texel;
    const y = Math.round((focus.dot(up) - 0.4) / texel) * texel;
    camera.position.set(0, 0, 0).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(back, 60);
    camera.rotation.set(-PITCH, yaw, 0, 'YXZ');
    camera.updateMatrixWorld();
  };

  // ---------- Control

  const held = new Set<string>();
  let path: Point[] = [];
  let moved = false;
  let station: string | null = null;
  let lit: string | null = null;
  const start = () => {
    if (!moved) onFirstMove();
    moved = true;
  };
  const goTo = (to: Point) => {
    start();
    path = route(hero.root.position, to, obstacles, CAMP_RADIUS);
  };

  addEventListener('keydown', (e) => {
    const onScene = document.activeElement === canvas || document.activeElement === document.body;
    if (!KEYS[e.code] || !onScene || renderer.getContext().isContextLost() || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    held.add(e.code);
    path = [];
    start();
  });
  addEventListener('keyup', (e) => {
    // macOS sends no keyup for a letter released while Cmd is down.
    if (e.key === 'Meta') held.clear();
    else held.delete(e.code);
  });
  addEventListener('blur', () => held.clear());

  const ray = new Raycaster();
  const floor = new Plane(new Vector3(0, 1, 0), 0);
  const pointer = new Vector2();
  const hit = new Vector3();
  const pointAt = (e: PointerEvent) => {
    pointer.set((e.clientX / width) * 2 - 1, 1 - (e.clientY / height) * 2);
    ray.setFromCamera(pointer, camera);
    return ray.intersectObjects(areas, false)[0]?.object.name ?? null;
  };

  let drag: { id: number; x: number; y: number; yaw: number; turned: boolean } | null = null;
  let hovered: string | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || drag) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw, turned: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.buttons === 0) drag = null; // the release happened elsewhere
    if (drag?.id === e.pointerId) {
      const dx = e.clientX - drag.x;
      if (Math.hypot(dx, e.clientY - drag.y) > 8) drag.turned = true;
      if (drag.turned) yaw = Math.max(-TURN_LIMIT, Math.min(TURN_LIMIT, drag.yaw - dx * 0.004));
    } else if (e.pointerType === 'mouse') {
      hovered = pointAt(e);
      canvas.style.cursor = hovered ? 'pointer' : '';
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    if (drag?.id !== e.pointerId) return;
    const { turned } = drag;
    drag = null;
    if (turned) return;
    const id = pointAt(e);
    if (id) goTo(stations[id]!.door);
    else if (ray.ray.intersectPlane(floor, hit)) goTo(hit);
  });
  canvas.addEventListener('pointercancel', () => (drag = null));
  canvas.addEventListener('pointerleave', () => (hovered = null));

  // ---------- Every frame

  const walkHero = (dt: number, t: number) => {
    const at = hero.root.position;
    let dx = 0;
    let dz = 0;
    for (const code of held) {
      dx += KEYS[code]![0];
      dz += KEYS[code]![1];
    }
    if (dx || dz) {
      const turned = Math.atan2(dx, dz) + yaw;
      dx = Math.sin(turned) * SPEED * dt;
      dz = Math.cos(turned) * SPEED * dt;
    } else if (path[0]) {
      dx = path[0].x - at.x;
      dz = path[0].z - at.z;
      const left = Math.hypot(dx, dz);
      const share = Math.min(1, (SPEED * dt) / (left || 1));
      if (left <= SPEED * dt) path.shift();
      dx *= share;
      dz *= share;
    }
    const walking = Math.hypot(dx, dz) > 0.0001;
    if (walking) {
      const next = step(at, dx, dz, obstacles, CAMP_RADIUS);
      at.x = next.x;
      at.z = next.z;
      const turn = Math.atan2(dx, dz) - hero.root.rotation.y;
      hero.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 14);
    }
    const swing = walking ? Math.sin(t * 13) * 0.75 : 0;
    const [legL, legR, armL, armR] = hero.limbs as [Group, Group, Group, Group];
    legL.rotation.x = armR.rotation.x = swing;
    legR.rotation.x = armL.rotation.x = -swing;
    at.y = walking && !calm.matches ? Math.abs(Math.sin(t * 13)) * 0.1 : 0;

    const near = markers.size
      ? [...markers.keys()].find((id) => Math.hypot(stations[id]!.door.x - at.x, stations[id]!.door.z - at.z) < NEAR_DOOR) ?? null
      : null;
    if (near !== station) onStation((station = near));
  };

  const spot = new Vector3();
  const placeSigns = () => {
    for (const [id, sign] of signs) {
      const s = stations[id];
      if (!s) continue;
      spot.set(s.tent.x, s.sign, s.tent.z).project(camera);
      sign.style.transform = `translate(${Math.round(((spot.x + 1) / 2) * width)}px, ${Math.round(((1 - spot.y) / 2) * height)}px) translate(-50%, -50%)`;
    }
  };

  // Compile off the main thread, into the kind of target the pixel pass draws to, or the first frame compiles again.
  aim();
  renderer.setRenderTarget(composer.readBuffer);
  const compiled = renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(null);
  await compiled;

  let last = 0;
  renderer.setAnimationLoop((ms) => {
    // Behind the photo dialog the last picture is enough.
    if (!stale && document.querySelector('dialog[open]')) return;
    stale = false;
    const t = ms / 1000;
    const dt = Math.min(0.05, t - last);
    last = t;

    walkHero(dt, t);
    if (!calm.matches || !flames.instanceColor) burn(t);
    const idle = calm.matches ? 0 : t;
    for (const p of people) {
      const breath = Math.round(Math.sin(idle * 2.2 + p.phase) * 1.4) / 1.4;
      p.head.position.y += (1.42 + (p.limbs[0]!.rotation.x ? -0.28 : 0) + breath * 0.035 - p.head.position.y) * 0.4;
      p.head.rotation.y = Math.sin(idle * 0.6 + p.phase * 2) * 0.25;
    }
    for (const [id, marker] of markers) {
      const on = id === lit || id === hovered || id === station;
      marker.rotation.y = idle * 2;
      marker.position.y = stations[id]!.sign + 1.2 + Math.sin(idle * 3) * 0.15;
      marker.scale.setScalar(on ? 1.5 : 1);
      signs.get(id)!.toggleAttribute('data-on', on);
    }

    const at = hero.root.position;
    const ease = calm.matches ? 1 : 1 - Math.exp(-dt * 4);
    focus.x += (at.x * follow - focus.x) * ease;
    focus.z += (at.z * follow - focus.z) * ease;
    aim();
    placeSigns();
    renderer.shadowMap.needsUpdate = true;
    composer.render(dt);
  });

  return {
    highlight: (id) => (lit = id),
    // One after the other, so quick changes never build two camps at once.
    setForest: (next) => (showing = showing.then(() => show(next))),
  };
}
