/** Ground plan of the camp. x goes right, z comes towards the viewer, 1 unit is about half a character. */
export interface Point {
  x: number;
  z: number;
}
export interface Circle extends Point {
  r: number;
}
export interface Station {
  tent: Circle;
  /** Turn of the tent so its opening faces the fire. */
  turn: number;
  /** Where the hero stands to visit. */
  door: Point;
  /** Height of the sign on the tent. */
  sign: number;
}

export const START: Point = { x: 1.6, z: 5.4 };
export const CAMP_RADIUS = 12.5;

const plan = {
  portfolio: { tent: { x: 0, z: -8, r: 2.9 }, turn: 0, door: { x: 0, z: -4.3 }, sign: 4.4 },
  medium: { tent: { x: -9, z: -4.8, r: 3.3 }, turn: 0.75, door: { x: -5.2, z: -2.4 }, sign: 3.9 },
  linkedin: { tent: { x: 9, z: -4.8, r: 3.2 }, turn: -0.7, door: { x: 5.2, z: -2.4 }, sign: 4.6 },
  instagram: { tent: { x: -8.6, z: 4.4, r: 2.9 }, turn: 0.7, door: { x: -5, z: 5.2 }, sign: 4.6 },
  github: { tent: { x: 8.6, z: 4.4, r: 2.9 }, turn: -0.35, door: { x: 5, z: 5.2 }, sign: 5 },
} satisfies Record<string, Station>;
export type TentId = keyof typeof plan;
export const stations: Record<string, Station> = plan;

/** Everything the hero walks around. */
export const obstacles: Circle[] = [
  ...Object.values(stations).map((s) => s.tent),
  { x: 0, z: 0, r: 1.7 }, // fire
  { x: -1.2, z: -2.9, r: 0.6 }, // back log
  { x: 0, z: -2.9, r: 0.6 },
  { x: 1.2, z: -2.9, r: 0.6 },
  { x: -3.1, z: -0.7, r: 0.6 }, // left log
  { x: -3.1, z: 0.7, r: 0.6 },
  { x: 3.1, z: -0.7, r: 0.6 }, // right log
  { x: 3.1, z: 0.7, r: 0.6 },
  { x: -1.2, z: 3, r: 0.6 }, // front log
  { x: 0, z: 3, r: 0.6 },
  { x: 1.2, z: 3, r: 0.6 },
  { x: 3.6, z: 8.2, r: 1 }, // grindstone
  { x: -3.4, z: 8.4, r: 0.8 }, // potion table
  { x: 4.1, z: -7.4, r: 0.5 }, // barrel
  { x: 4.4, z: -10, r: 0.5 }, // training dummy
];
