import type { Scene } from 'three';
import { createYc560Scenery, type StreetEntrance } from './yc560-scenery';

export function attachYc560Demo(scene: Scene, streetEntrance: StreetEntrance) {
  const scenery = createYc560Scenery({ streetEntrance });
  scene.add(scenery.root);
  return scenery;
}
