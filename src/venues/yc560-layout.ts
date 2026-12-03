export type Point = { x: number; z: number };
export type Obstacle = { x: number; z: number; w: number; d: number };
export type Bounds = { x: number; minZ: number; maxZ: number };

export const HALL_SHELL_BOUNDS = { minX: -24, maxX: 24, minZ: -54, maxZ: 18 };
export const HALL_BOUNDS: Bounds = { x: 23, minZ: -52, maxZ: 16 };
export const HALL_CAMERA_BOUNDS: Bounds = { x: 23.3, minZ: -52.3, maxZ: 16.3 };
export const HALL_SPAWN: Point = { x: 0, z: 11 };
export const HALL_EXIT: Point = { x: 0, z: 13 };
export const HALL_ENTRY_PORTAL_ID = 'yc-580-entry' as const;
export const HALL_EXIT_PORTAL_ID = 'yc-580-exit' as const;

export const COMPRESSOR_FOOTPRINT: Obstacle = { x: 0, z: -18, w: 18, d: 18 };

export const HALL_LANDMARKS = {
  compressor: { x: 0, z: -18 },
  cafe: { x: 17.5, z: -46 },
  lounge: { x: -16, z: -45 },
  stage: { x: 0, z: -46 },
};

export const HALL_SCENERY_OBSTACLES: Obstacle[] = [
  COMPRESSOR_FOOTPRINT,
  { x: 17.5, z: -46, w: 9, d: 1.6 },
  { x: 21.5, z: -48.5, w: 1, d: 4 },
  { x: 17, z: -50.5, w: 10.2, d: .3 },
  { x: 0, z: -46, w: 17, d: 5 },
  { x: 0, z: -49, w: 16, d: .3 },
  { x: -16, z: -45.8, w: 8.54, d: 2.1 },
  { x: -16, z: -49, w: 8, d: .18 },
  ...[-40, -34].map(z => ({ x: 18.5, z, w: 2.7, d: 2.7 })),
  ...[-52, -36, -20, -4, 12].flatMap(z => [-23, 23].map(x => ({ x, z, w: 1.1, d: 1.1 }))),
  ...[-19.5, 19.5].map(x => ({ x, z: 15, w: 1.8, d: 1.8 })),
];
