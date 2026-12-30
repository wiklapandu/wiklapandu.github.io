/** The adventurers. All of them look towards +z and stand on y = 0. */
import { Group, Mesh, SphereGeometry, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ball, baked, box, cone, group, paint, pole, put, tube } from './kit.ts';

interface Look {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  long?: boolean;
  ears?: 'elf' | 'goblin';
  cape?: string;
  beard?: string;
  /** Worn instead of the hair on top. */
  cap?: string;
  glasses?: boolean;
  /** Short sleeves and shorts. */
  bare?: boolean;
  sit?: boolean;
}

export interface Folk {
  root: Group;
  head: Group;
  /** Left leg, right leg, left arm, right arm. */
  limbs: Group[];
}

function head(look: Look): Group {
  const g = new Group();
  const skin = paint(look.skin);
  const hair = paint(look.hair);
  put(g, ball(0.54), skin, [0, 0, 0], [0, 0, 0], [1, 0.92, 0.94]);
  for (const side of [-1, 1]) {
    put(g, box(0.13, 0.24, 0.1), paint('#1d1620'), [side * 0.2, -0.04, 0.47]);
    put(g, box(0.06, 0.08, 0.04), paint('#ffffff'), [side * 0.2 + 0.03, 0.03, 0.52]);
    if (look.ears) {
      const long = look.ears === 'goblin' ? 0.55 : 0.32;
      put(g, cone(0.13, long, 4), skin, [side * (0.5 + long / 3), 0, 0], [0, 0, side * -1.35]);
    } else {
      put(g, ball(0.12), skin, [side * 0.53, -0.05, 0]);
    }
  }
  if (look.cap) {
    const cap = paint(look.cap);
    put(g, ball(0.5), hair, [0, 0.02, -0.12], [0, 0, 0], [1.1, 0.9, 1]);
    put(g, new SphereGeometry(0.62, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), cap, [0, 0.16, -0.05], [-0.36, 0, 0]);
    // Short and tipped up: the camera looks down, a real brim would hide the face.
    put(g, tube(0.4, 0.4, 0.08, 12), paint('#3a3944'), [0, 0.36, 0.42], [-0.15, 0, 0], [1.05, 1, 0.55]);
    put(g, box(0.18, 0.16, 0.06), paint('#f1e7cb'), [0, 0.52, 0.47], [-0.6, 0, 0]);
    put(g, box(0.24, 0.05, 0.07), paint('#ffd24a'), [0, 0.62, 0.42], [-0.6, 0, 0]);
  } else if (look.ears !== 'goblin') {
    put(g, new SphereGeometry(0.61, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.52), hair, [0, 0.03, -0.03], [-0.42, 0, 0]);
    for (const [x, y, tilt] of [[-0.3, 0.4, 0.5], [0, 0.45, 0.1], [0.28, 0.41, -0.5]] as const) {
      put(g, cone(0.17, 0.34, 4), hair, [x, y, 0.43], [2.7, 0, tilt]);
    }
    put(g, cone(0.16, 0.4, 4), hair, [0.1, 0.62, -0.12], [-0.5, 0, -0.3]);
  }
  if (look.long) put(g, ball(0.42), hair, [0, -0.32, -0.34], [0, 0, 0], [1.15, 1.35, 0.6]);
  if (look.beard) put(g, ball(0.3), paint(look.beard), [0, -0.36, 0.3], [0, 0, 0], [1.1, 0.9, 0.7]);
  if (look.glasses) {
    const frame = paint('#6b4630');
    for (const side of [-1, 1]) {
      put(g, new TorusGeometry(0.17, 0.03, 4, 10), frame, [side * 0.21, -0.05, 0.54]);
      put(g, box(0.03, 0.03, 0.45), frame, [side * 0.42, 0, 0.34], [0, side * -0.35, 0]);
    }
    put(g, box(0.08, 0.04, 0.04), frame, [0, -0.03, 0.55]);
    put(g, box(0.16, 0.04, 0.05), paint('#8a4a3a'), [0, -0.29, 0.43]);
  }
  return g;
}

export function folk(look: Look, extra?: (body: Group) => void): Folk {
  const root = new Group();
  const lift = look.sit ? -0.28 : 0;

  const body = new Group();
  put(body, tube(0.22, 0.34, 0.62), paint(look.shirt), [0, 0.68 + lift, 0]);
  put(body, tube(0.35, 0.35, 0.1), paint('#4a3023'), [0, 0.42 + lift, 0]);
  if (look.cape) put(body, tube(0.2, 0.5, 0.85, 8), paint(look.cape), [0, 0.62 + lift, -0.16], [0.16, 0, 0]);
  extra?.(body);
  root.add(baked(body));

  const limbs: Group[] = [];
  for (const side of [-1, 1]) {
    const leg = new Group();
    put(leg, box(0.2, look.bare ? 0.22 : 0.36, 0.22), paint(look.pants), [0, look.bare ? -0.09 : -0.16, 0]);
    if (look.bare) put(leg, box(0.17, 0.16, 0.19), paint(look.skin), [0, -0.27, 0]);
    put(leg, box(0.22, 0.12, 0.3), paint('#2c1d18'), [0, -0.34, 0.04]);
    const placed = baked(leg);
    placed.position.set(side * 0.17, 0.4 + lift, 0);
    if (look.sit) placed.rotation.x = -1.3;
    limbs.push(placed);
  }
  for (const side of [-1, 1]) {
    const arm = new Group();
    put(arm, box(0.16, look.bare ? 0.18 : 0.36, 0.18), paint(look.shirt), [0, look.bare ? -0.05 : -0.14, 0]);
    if (look.bare) put(arm, box(0.12, 0.22, 0.13), paint(look.skin), [0, -0.24, 0]);
    put(arm, ball(0.1), paint(look.skin), [0, -0.36, 0]);
    const placed = baked(arm);
    placed.position.set(side * 0.34, 0.9 + lift, 0);
    placed.rotation.z = side * 0.3;
    if (look.sit) placed.rotation.x = -0.8;
    limbs.push(placed);
  }

  const top = baked(head(look));
  top.position.y = 1.42 + lift;
  root.add(...limbs, top);
  return { root, head: top, limbs };
}

/** Wikla: black cap, round glasses, green shirt and black shorts. */
export function hero(): Folk {
  const wikla = folk(
    { skin: '#c98f68', hair: '#1c1a20', shirt: '#3f8068', pants: '#26252c', cap: '#26252c', glasses: true, bare: true },
    (body) => {
      // Print on the shirt
      put(body, box(0.3, 0.07, 0.06), paint('#e6ebe0'), [0, 0.82, 0.25], [-0.2, 0, 0]);
      put(body, box(0.2, 0.05, 0.06), paint('#e6ebe0'), [0.03, 0.73, 0.27], [-0.2, 0, 0]);
    },
  );
  wikla.head.rotation.x = -0.3; // looks up a little, so the face shows from above
  return wikla;
}

export interface Placed extends Folk {
  phase: number;
}

/** Everyone else in the camp. */
export function crowd(parent: Group): Placed[] {
  const people: Placed[] = [];
  const place = (someone: Folk, x: number, y: number, z: number, turn: number) => {
    someone.root.position.set(x, y, z);
    someone.root.rotation.y = turn;
    parent.add(someone.root);
    people.push({ ...someone, phase: people.length * 1.7 });
  };

  const bard = folk({ skin: '#f0bd94', hair: '#d9541e', shirt: '#2e7d4a', pants: '#3f8f57', ears: 'elf', sit: true }, (body) => {
    const lute = group(body, [0, 0.42, 0.42]);
    lute.rotation.set(0, 0, 0.35);
    put(lute, ball(0.3), paint('#a8642c'), [0.12, 0, 0], [0, 0, 0], [1.1, 0.85, 0.45]);
    put(lute, box(0.75, 0.08, 0.08), paint('#5a3421'), [-0.45, 0, 0.04]);
    put(lute, box(0.14, 0.14, 0.06), paint('#2c1a14'), [0.12, 0, 0.12]);
  });
  place(bard, -0.9, 0.42, -2.75, 0.1);
  place(folk({ skin: '#eeb68c', hair: '#8c2f1d', shirt: '#355c94', pants: '#3a3f55', sit: true }), 1, 0.42, -2.75, -0.2);
  place(folk({ skin: '#e6a67c', hair: '#3b231d', shirt: '#7d2439', pants: '#39507c', cape: '#9c2c45', long: true, sit: true }), -3, 0.42, 0.3, 1.5);
  place(folk({ skin: '#9dbb45', hair: '#000000', shirt: '#6b3527', pants: '#7b4a8c', ears: 'goblin', sit: true }), -0.6, 0.42, 3, Math.PI);

  const cook = folk({ skin: '#4aa564', hair: '#1d2a24', shirt: '#efe9d8', pants: '#b8392f', ears: 'goblin' }, (body) => {
    pole(body, [-0.3, 0.85, 0.3], [0.1, 1.5, 0.95], 0.05, paint('#7a7fb8'));
  });
  cook.limbs[2]!.rotation.x = cook.limbs[3]!.rotation.x = -1.4;
  place(cook, 1.75, 0, -0.7, -1.2);

  place(folk({ skin: '#8d5a3c', hair: '#dfe3ea', shirt: '#8d4aa5', pants: '#a8683c', sit: true }), 1.5, 0.62, -5.75, 0.1);
  place(folk({ skin: '#f3c79c', hair: '#e9b23e', shirt: '#c24a3a', pants: '#3563a3', long: true, sit: true }), 6.5, 0.2, -2.1, -0.9);
  place(folk({ skin: '#eab88e', hair: '#94592a', shirt: '#5b6b4a', pants: '#5a4433', beard: '#7c4822', long: true, sit: true }), -6.6, 0.2, -2.3, 0.9);

  const smith = folk({ skin: '#7a4a31', hair: '#231a1c', shirt: '#e6dcc6', pants: '#a13247' }, (body) => {
    pole(body, [-0.1, 0.8, 0.45], [-1.3, 1.25, 0.6], 0.07, paint('#8fb4e6'));
  });
  smith.limbs[2]!.rotation.x = smith.limbs[3]!.rotation.x = -1.2;
  place(smith, 4.7, 0, 8.2, -1.5);

  // Only the heads move, so everything else is one draw instead of five per person.
  // shortcut: assumes these parts have no texture (one shared material); group by material if one gets one.
  parent.updateMatrixWorld(true);
  const still: Mesh[] = [];
  for (const p of people) {
    p.root.traverse((o) => {
      if (o instanceof Mesh && o.parent !== p.head) still.push(o);
    });
  }
  const fused = new Mesh(mergeGeometries(still.map((m) => m.geometry.applyMatrix4(m.matrixWorld))), still[0]!.material);
  fused.castShadow = fused.receiveShadow = true;
  for (const m of still) {
    m.removeFromParent();
    m.geometry.dispose();
  }
  parent.add(fused);
  return people;
}
