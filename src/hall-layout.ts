import type { Obstacle } from './data';
import { IRON_WORKS_MOVEMENT_MIN_Z } from './exhibition-module/layout';

// Invented game coordinates, not a survey or a real-world floor plan.
export const HALL_BOUNDS = { x: 23, minZ: IRON_WORKS_MOVEMENT_MIN_Z, maxZ: 16 };
// Rear length is configured once in HALL_BOUNDS.minZ; rendering, stage,
// collision and camera follow it while entrance/café coordinates stay fixed.
export const HALL_ROOM = {
  minZ: HALL_BOUNDS.minZ - 2, maxZ: HALL_BOUNDS.maxZ + 2,
  centerZ: (HALL_BOUNDS.minZ + HALL_BOUNDS.maxZ) / 2,
  depth: HALL_BOUNDS.maxZ - HALL_BOUNDS.minZ + 4,
};
export const HALL_CAMERA_BOUNDS = { x: 23.3, minZ: HALL_BOUNDS.minZ - .3, maxZ: 16.3 };
export const HALL_STRUCTURE_BAYS = [14, ...Array.from({ length: Math.floor((4 - HALL_BOUNDS.minZ) / 12) + 1 }, (_, i) => 4 - i * 12)].sort((a, b) => a - b);
export const HALL_STAGE = { z: HALL_ROOM.minZ + 8, backdropZ: HALL_ROOM.minZ + 5 };
export const HALL_STAGE_PLACEMENT_EXCLUSION = { x: 0, z: HALL_ROOM.minZ + 8.5, w: 20, d: 11 };
export const HALL_STAGE_CHAIRS = [3.2, 4.6].flatMap(offset =>
  [-6.3, -5.25, -4.2, 4.2, 5.25, 6.3].map(x => ({ x, z: HALL_STAGE.z + offset, w: .68, d: .68 })),
);
export const HALL_LIGHTING = {
  hemisphereColor: '#d9e4eb', hemisphereIntensity: 1.15, sunIntensity: 2.1, exposure: 1.05,
  targetZ: HALL_ROOM.centerZ, sunDistanceScale: (HALL_ROOM.depth / 2 + 42) / Math.hypot(20, 35, 15),
  shadowExtent: Math.max(45, HALL_ROOM.depth / 2 + 26), shadowFar: HALL_ROOM.depth + 90,
};
export const HALL_LANDMARKS = {
  cafe: { x: 16, z: 6 }, // reserved approach; separate café module owns its room
  lounge: { x: -16, z: -27 },
  stage: { x: 0, z: HALL_STAGE.z + 3 },
};
export const HALL_SCENERY_OBSTACLES: Obstacle[] = [
  { x: 0, z: HALL_STAGE.z, w: 17, d: 5 }, // presentation dais
  { x: 0, z: HALL_STAGE.backdropZ, w: 16, d: .3 }, // presentation backdrop
  ...HALL_STAGE_CHAIRS,
  { x: -19, z: -27, w: 1.8, d: 8 }, // lounge banquette
  ...[-31, -24].map(z => ({ x: -15, z, w: 3, d: 2 })),
  ...HALL_STRUCTURE_BAYS.flatMap(z => [-21.8, 21.8].map(x => ({ x, z, w: .8, d: .8 }))),
  ...[-19.5, 19.5].flatMap(x => [HALL_ROOM.minZ + 14, 10].filter(z => x < 0 || z < 0).map(z => ({ x, z, w: 1.8, d: 1.8 }))),
];
