export type HumanBodyFootprint = Readonly<{ centerX: number; centerZ: number; width: number; depth: number }>;

export const FOUNDER_BODY_FOOTPRINT: HumanBodyFootprint = Object.freeze({
  centerX: 0,
  centerZ: 0,
  width: 0.65,
  depth: 0.36,
});

export function streetBodyFootprint(scale: number): HumanBodyFootprint {
  return { centerX: 0, centerZ: 0, width: 0.5 * scale, depth: 0.3 * scale };
}

export type HumanBodyObstacle = { x: number; z: number; w: number; d: number };

export function humanBodyObstacle(position: { x: number; z: number }, yaw = 0, footprint: HumanBodyFootprint = FOUNDER_BODY_FOOTPRINT): HumanBodyObstacle {
  const cosine = Math.cos(yaw), sine = Math.sin(yaw);
  return {
    x: position.x + cosine * footprint.centerX + sine * footprint.centerZ,
    z: position.z - sine * footprint.centerX + cosine * footprint.centerZ,
    w: Math.abs(cosine) * footprint.width + Math.abs(sine) * footprint.depth,
    d: Math.abs(sine) * footprint.width + Math.abs(cosine) * footprint.depth,
  };
}
