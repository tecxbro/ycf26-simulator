import * as T from 'three';
import {
  COMPRESSOR_FOOTPRINT,
  HALL_BOUNDS,
  HALL_CAMERA_BOUNDS,
  HALL_ENTRY_PORTAL_ID,
  HALL_EXIT,
  HALL_EXIT_PORTAL_ID,
  HALL_LANDMARKS,
  HALL_SCENERY_OBSTACLES,
  HALL_SPAWN,
  type Bounds,
  type Obstacle,
  type Point,
} from './yc560-layout';

export type StreetEntrance = {
  address: string;
  architecture: string;
  door: Point;
  approach: Point;
  return: Point;
  outward: Point;
  halfWidth: number;
};

export type Yc560Scenery = {
  root: T.Group;
  obstacles: Obstacle[];
  bounds: Bounds;
  cameraBounds: Bounds;
  spawn: Point;
  exitPortal: { id: typeof HALL_EXIT_PORTAL_ID; position: Point; streetReturn: Point };
  entry: { id: typeof HALL_ENTRY_PORTAL_ID; street: StreetEntrance; interiorDoor: Point; halfWidth: number };
  landmarks: typeof HALL_LANDMARKS;
  dispose(): void;
};

export function createYc560Scenery({ streetEntrance }: { streetEntrance: StreetEntrance }): Yc560Scenery {
  const root = new T.Group();
  root.name = 'yc-580-compressor-hall';
  root.userData.venueId = 'yc-580';

  const geometries = new Set<T.BufferGeometry>();
  const materials = new Set<T.Material>();
  const palette = new Map<string, T.MeshStandardMaterial>();
  const unitBox = new T.BoxGeometry(1, 1, 1); geometries.add(unitBox);
  const unitCylinder = new T.CylinderGeometry(1, 1, 1, 20); geometries.add(unitCylinder);
  const unitSphere = new T.SphereGeometry(1, 10, 8); geometries.add(unitSphere);

  function material(color: string, metalness = 0, roughness = .72) {
    const key = `${color}/${metalness}/${roughness}`;
    let value = palette.get(key);
    if (!value) {
      value = new T.MeshStandardMaterial({ color, metalness, roughness });
      palette.set(key, value);
      materials.add(value);
    }
    return value;
  }

  const iron = material('#343b3a', .68, .48);
  const steel = material('#66716e', .64, .42);
  const brass = material('#b27c28', .62, .4);
  const safetyYellow = material('#e5a51d', .32, .5);
  const brick = material('#a47861', 0, .9);
  const plaster = material('#e4ddcc', 0, .82);
  const floor = material('#a5a69a', 0, .74);
  const glass = new T.MeshPhysicalMaterial({ color: '#a9c7c9', roughness: .22, metalness: .08, transparent: true, opacity: .52, side: T.DoubleSide });
  materials.add(glass);
  const paper = material('#eee6d2', 0, .68);
  const charcoal = material('#414747', 0, .88);
  const upholstery = material('#626766', 0, .92);
  const wood = material('#98724e', 0, .75);
  const darkWood = material('#49382b', 0, .86);
  const rug = material('#716252', 0, .95);
  const rugAccent = material('#b29a76', 0, .92);
  const warmLight = new T.MeshBasicMaterial({ color: '#ffe9b4' }); materials.add(warmLight);

  function mesh(parent: T.Object3D, geometry: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, w: number, h: number, d: number, shadow = false) {
    const value = new T.Mesh(geometry, m);
    value.position.set(x, y, z);
    value.scale.set(w, h, d);
    value.castShadow = shadow;
    value.receiveShadow = true;
    parent.add(value);
    return value;
  }

  function box(parent: T.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, m: T.Material, shadow = false) {
    return mesh(parent, unitBox, m, x, y, z, w, h, d, shadow);
  }

  function round(parent: T.Object3D, x: number, y: number, z: number, radius: number, height: number, m: T.Material) {
    return mesh(parent, unitCylinder, m, x, y, z, radius, height, radius);
  }

  function beam(parent: T.Object3D, a: T.Vector3, b: T.Vector3, thickness: number, m: T.Material = iron) {
    const value = box(parent, 0, 0, 0, thickness, a.distanceTo(b), thickness, m);
    value.position.copy(a).add(b).multiplyScalar(.5);
    value.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    return value;
  }

  function archPane(width: number, straightHeight: number, crownHeight: number) {
    const shape = new T.Shape();
    shape.moveTo(-width / 2, 0);
    shape.lineTo(-width / 2, straightHeight);
    shape.quadraticCurveTo(-width / 2, straightHeight + crownHeight, 0, straightHeight + crownHeight);
    shape.quadraticCurveTo(width / 2, straightHeight + crownHeight, width / 2, straightHeight);
    shape.lineTo(width / 2, 0);
    shape.closePath();
    const geometry = new T.ShapeGeometry(shape);
    geometries.add(geometry);
    return geometry;
  }

  const windowWidth = 7.6;
  const windowStraight = 6.2;
  const windowCrown = 3.2;
  const windowGeometry = archPane(windowWidth, windowStraight, windowCrown);

  function archedWindow(side: -1 | 1, z: number) {
    const frame = new T.Group();
    frame.name = 'arched-window';
    frame.position.set(side * 23.45, 4.1, z);
    frame.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    root.add(frame);
    const pane = new T.Mesh(windowGeometry, glass);
    frame.add(pane);
    box(frame, -windowWidth / 2, windowStraight / 2, 0, .14, windowStraight, .18, iron);
    box(frame, windowWidth / 2, windowStraight / 2, 0, .14, windowStraight, .18, iron);
    box(frame, 0, .06, 0, windowWidth + .2, .16, .2, iron);
    for (const x of [-2.45, 0, 2.45]) box(frame, x, 4.4, 0, .1, 8.8, .12, steel);
    box(frame, 0, 4.3, .03, windowWidth, .12, .16, steel);
    for (let i = 0; i < 12; i++) {
      const x0 = -windowWidth / 2 + windowWidth * i / 12;
      const x1 = -windowWidth / 2 + windowWidth * (i + 1) / 12;
      const y0 = windowStraight + windowCrown * Math.sqrt(Math.max(0, 1 - (x0 / (windowWidth / 2)) ** 2));
      const y1 = windowStraight + windowCrown * Math.sqrt(Math.max(0, 1 - (x1 / (windowWidth / 2)) ** 2));
      beam(frame, new T.Vector3(x0, y0, .02), new T.Vector3(x1, y1, .02), .12, iron);
    }
  }

  function archFrame(parent: T.Object3D, halfWidth: number, top: number, z: number, m: T.Material) {
    box(parent, -halfWidth, top / 2, z, .2, top, .28, m);
    box(parent, halfWidth, top / 2, z, .2, top, .28, m);
    const radius = halfWidth;
    const centerY = top;
    for (let i = 0; i < 12; i++) {
      const a0 = Math.PI - Math.PI * i / 12;
      const a1 = Math.PI - Math.PI * (i + 1) / 12;
      beam(parent,
        new T.Vector3(Math.cos(a0) * radius, centerY + Math.sin(a0) * radius, z),
        new T.Vector3(Math.cos(a1) * radius, centerY + Math.sin(a1) * radius, z),
        .18, m);
    }
  }

  function batchPrimitives(parent: T.Object3D) {
    for (const child of [...parent.children]) batchPrimitives(child);
    const buckets = new Map<string, T.Mesh[]>();
    for (const child of [...parent.children]) {
      if (!(child instanceof T.Mesh) || child instanceof T.InstancedMesh ||
          ![unitBox, unitCylinder, unitSphere].includes(child.geometry) || Array.isArray(child.material)) continue;
      const key = `${child.geometry.uuid}/${child.material.uuid}/${child.castShadow}/${child.receiveShadow}`;
      const list = buckets.get(key) ?? [];
      list.push(child);
      buckets.set(key, list);
    }
    for (const meshes of buckets.values()) {
      if (meshes.length < 2) continue;
      const first = meshes[0];
      const instances = new T.InstancedMesh(first.geometry, first.material, meshes.length);
      instances.castShadow = first.castShadow;
      instances.receiveShadow = first.receiveShadow;
      meshes.forEach((value, index) => {
        value.updateMatrix();
        instances.setMatrixAt(index, value.matrix);
        parent.remove(value);
      });
      instances.instanceMatrix.needsUpdate = true;
      parent.add(instances);
    }
  }

  // 48 × 72 game units; this is original reference-informed scenery, not a survey.
  box(root, 0, -.19, -18, 48, .35, 72, floor);
  for (let z = -54; z <= 18; z += 6) box(root, 0, -.008, z, 48, .006, .025, material('#888b82'));
  for (let x = -24; x <= 24; x += 6) box(root, x, -.008, -18, .025, .006, 72, material('#888b82'));

  // Warm brick piers and white infill frame tall arched factory windows.
  for (const side of [-1, 1] as const) {
    box(root, side * 23.7, 1.4, -18, .6, 2.8, 72, brick);
    box(root, side * 23.7, 15.7, -18, .6, 2.3, 72, plaster);
    for (const z of [-44, -28, -12, 4]) archedWindow(side, z);
    for (const z of [-52, -36, -20, -4, 12]) {
      box(root, side * 23, 8, z, 1.1, 15, 1.1, iron, true);
      box(root, side * 23, 15.4, z, 1.7, .35, 1.4, steel);
    }
  }
  box(root, 0, 5.8, -54, 48, 11.6, .6, brick);
  box(root, 0, 14.6, -54, 48, 5.2, .6, plaster);
  const doorwayHalfWidth = Math.max(.75, Math.min(3, streetEntrance.halfWidth));
  const sideWallWidth = 24 - doorwayHalfWidth;
  const sideWallCenter = (24 + doorwayHalfWidth) / 2;
  box(root, -sideWallCenter, 5.1, 18, sideWallWidth, 10.2, .6, brick);
  box(root, sideWallCenter, 5.1, 18, sideWallWidth, 10.2, .6, brick);
  box(root, 0, 15, 18, 48, 4, .6, plaster);
  archFrame(root, doorwayHalfWidth, 3.8, 17.65, brass);
  box(root, 0, 6.5, 17.7, doorwayHalfWidth * 2 + .5, 1.8, .12, material('#61716a'));

  // Steel trusses, open skylight and the amber overhead crane rail.
  for (const z of [-48, -36, -24, -12, 0, 12]) {
    beam(root, new T.Vector3(-23, 15.4, z), new T.Vector3(0, 19.6, z), .2, iron);
    beam(root, new T.Vector3(0, 19.6, z), new T.Vector3(23, 15.4, z), .2, iron);
    for (let x = -22; x < 22; x += 5.5) {
      const roofY = (v: number) => 19.6 - Math.abs(v) * 4.2 / 23;
      beam(root, new T.Vector3(x, roofY(x), z), new T.Vector3(x + 2.75, roofY(x + 2.75), z), .09, steel);
      beam(root, new T.Vector3(x + 2.75, roofY(x + 2.75), z), new T.Vector3(x + 5.5, roofY(x + 5.5), z), .09, steel);
    }
    box(root, 0, 15.3, z, 44, .16, .2, steel);
  }
  box(root, -19, 12.5, -18, .55, .55, 72, safetyYellow);
  box(root, 19, 12.5, -18, .55, .55, 72, safetyYellow);
  box(root, 0, 19.85, -18, 10, .12, 72, material('#b7d0ce', .05, .3));
  for (const x of [-5, 5]) box(root, x, 19.1, -18, .1, 1.4, 72, steel);

  // Landmark compressor: pressure cylinder, crank housing, orange wheel and guard rail.
  const compressor = new T.Group();
  compressor.name = 'compressor-landmark';
  compressor.position.set(COMPRESSOR_FOOTPRINT.x, 0, COMPRESSOR_FOOTPRINT.z);
  compressor.userData.footprint = { ...COMPRESSOR_FOOTPRINT };
  root.add(compressor);
  box(compressor, 0, .45, 0, 17, .9, 17, iron, true);
  box(compressor, .5, 1.5, 0, 8.6, 1.3, 6.2, steel, true);
  box(compressor, .5, 2.45, 0, 7.4, .7, 5.2, iron, true);
  const barrel = round(compressor, 3.2, 4.1, 0, 1.75, 8.2, steel);
  barrel.rotation.z = Math.PI / 2;
  for (const x of [-.9, 7.3]) {
    const flange = round(compressor, x, 4.1, 0, 2.15, .35, brass);
    flange.rotation.z = Math.PI / 2;
    box(compressor, x, 4.1, 0, .5, .5, .5, iron);
  }
  const flywheel = new T.Group();
  flywheel.name = 'orange-compressor-flywheel';
  flywheel.position.set(-4.8, 3.8, 0);
  flywheel.rotation.y = Math.PI / 2;
  compressor.add(flywheel);
  const wheelGeometry = new T.TorusGeometry(3.05, .34, 10, 32); geometries.add(wheelGeometry);
  mesh(flywheel, wheelGeometry, safetyYellow, 0, 0, 0, 1, 1, 1, true);
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI * 2 / 10;
    beam(flywheel, new T.Vector3(0, 0, 0), new T.Vector3(Math.cos(angle) * 2.82, Math.sin(angle) * 2.82, 0), .19, safetyYellow);
  }
  const hub = round(flywheel, 0, 0, 0, .66, .75, brass);
  hub.rotation.x = Math.PI / 2;
  const crank = box(compressor, -2.7, 4.1, 0, 2.3, .5, .65, brass, true);
  crank.rotation.z = -.16;
  beam(compressor, new T.Vector3(-4.6, 3.8, 0), new T.Vector3(-1.3, 3.8, 0), .35, brass);
  for (const z of [-2.1, 2.1]) {
    const pipe = round(compressor, 1.2, 6, z, .22, 3.1, brass);
    box(compressor, 1.2, 7.6, z, .6, .2, .6, iron);
    pipe.rotation.z = Math.PI / 2;
  }
  for (const x of [-8.7, 8.7]) {
    for (const z of [-8.7, 8.7]) box(compressor, x, .9, z, .16, 1.8, .16, safetyYellow);
    box(compressor, x, 1.55, 0, .16, .12, 17.4, safetyYellow);
  }
  for (const z of [-8.7, 8.7]) box(compressor, 0, 1.55, z, 17.4, .12, .16, safetyYellow);
  const overheadHoist = box(root, 8, 11.8, -18, 2.1, .6, 1.4, safetyYellow, true);
  overheadHoist.name = 'compressor-hoist';
  box(root, 8, 10.3, -18, .1, 2.4, .1, iron);

  // Secondary matcha counter, kept to the east wing and clear of the compressor.
  const cafe = new T.Group(); cafe.name = 'matcha-cafe'; root.add(cafe);
  cafe.position.z = -16;
  box(cafe, 17.2, .02, -27, 11.8, .04, 22, material('#d5d0b9'));
  box(cafe, 17.5, 1.25, -30, 9, 2.5, 1.6, material('#435c43'), true);
  box(cafe, 17.5, 2.55, -30, 9.4, .18, 2, paper, true);
  box(cafe, 17.5, 3.25, -34.5, 10.2, 6.5, .22, wood);
  for (let x = 12.6; x < 22.5; x += .4) box(cafe, x, 3.25, -34.32, .08, 6.2, .08, iron);
  box(cafe, 21.5, 1.1, -32.5, 1, 2.2, 4, wood);
  for (const x of [14, 15.2, 18.8, 20]) {
    round(cafe, x, 2.92, -29.65, .18, .55, paper);
    round(cafe, x, 3.12, -29.65, .183, .16, material('#75834a'));
    round(cafe, x, 3.38, -29.65, .025, .55, wood);
  }
  for (const z of [-24, -18]) {
    round(cafe, 18.5, 1, z, 1, .12, wood);
    round(cafe, 18.5, .5, z, .1, 1, iron);
    round(cafe, 18.5, .06, z, .6, .1, iron);
    for (const dx of [-1, 1]) {
      const chair = new T.Group(); chair.position.set(18.5 + dx * 1.1, 0, z); cafe.add(chair);
      round(chair, 0, .6, 0, .32, .12, upholstery);
      box(chair, 0, 1, -.26, .58, .9, .12, upholstery);
      for (const lx of [-.2, .2]) box(chair, lx, .3, 0, .06, .6, .06, iron);
    }
  }

  // Modest lounge: charcoal seating, a patterned rug and paper pendant light.
  const lounge = new T.Group(); lounge.name = 'quiet-lounge'; root.add(lounge);
  lounge.position.z = -10;
  box(lounge, -16, .03, -35, 11, .06, 14, darkWood);
  const patternedRug = new T.Group(); patternedRug.name = 'patterned-lounge-rug'; lounge.add(patternedRug);
  box(patternedRug, -16, .09, -35, 8, .06, 10, rug);
  for (const x of [-19.8, -12.2]) box(patternedRug, x, .135, -35, .1, .02, 9.6, rugAccent);
  for (const z of [-39.8, -30.2]) box(patternedRug, -16, .135, z, 7.7, .02, .1, rugAccent);
  for (const x of [-18.4, -16.8, -15.2, -13.6]) box(patternedRug, x, .135, -35, .08, .02, 9.2, rugAccent);
  for (const z of [-38.2, -36.4, -34.6, -32.8]) box(patternedRug, -16, .135, z, 7.2, .02, .08, rugAccent);
  const loungeWall = new T.Group(); loungeWall.name = 'white-lounge-wall'; lounge.add(loungeWall);
  box(loungeWall, -16, 2.8, -39, 8, 5.6, .18, plaster);
  for (const x of [-19, -13]) {
    const chair = new T.Group(); chair.position.set(x, 0, -35.8); lounge.add(chair);
    box(chair, 0, .72, 0, 2.1, .35, 1.8, charcoal, true);
    box(chair, 0, 1.32, -.72, 2.1, 1.1, .32, charcoal, true);
    box(chair, -1.12, .85, -.15, .3, .85, 1.5, charcoal);
    box(chair, 1.12, .85, -.15, .3, .85, 1.5, charcoal);
    box(chair, 0, 1.02, .12, 1.35, .28, 1.1, paper);
    for (const lx of [-.8, .8]) for (const lz of [-.7, .55]) box(chair, lx, .24, lz, .08, .48, .08, wood);
  }
  const coffeeTable = new T.Group(); coffeeTable.name = 'round-wood-coffee-table'; lounge.add(coffeeTable);
  round(coffeeTable, -16, .84, -35.8, 1.05, .16, wood);
  round(coffeeTable, -16, .42, -35.8, .17, .7, wood);
  round(coffeeTable, -16, .07, -35.8, .54, .12, wood);
  const pendant = new T.Group(); pendant.name = 'paper-pendant'; pendant.position.set(-16, 12.4, -35); lounge.add(pendant);
  box(pendant, 0, 1.8, 0, .04, 3.6, .04, iron);
  const lantern = new T.Mesh(new T.SphereGeometry(1, 12, 8), paper); geometries.add(lantern.geometry);
  lantern.position.y = -.25; lantern.scale.set(1.8, .72, 1.1); pendant.add(lantern);
  round(pendant, 0, -.9, 0, .22, .06, warmLight);

  // Simple presentation dais at the far end; no company or roster signage.
  const stage = new T.Group(); stage.name = 'presentation-stage'; root.add(stage);
  box(stage, 0, .25, -46, 17, .5, 5, material('#555a52'));
  box(stage, 0, 4.2, -49, 16, 6.8, .2, material('#435c43'));
  box(stage, 0, 4.2, -48.8, 12, 4.8, .06, material('#2d3837'));
  for (const x of [-6, 6]) box(stage, x, 1.3, -45.4, .8, 1.9, .8, wood, true);

  // Perimeter columns and small planters leave the two compressor bypasses open.
  for (const x of [-19.5, 19.5]) {
    const z = 15;
    round(root, x, .42, z, .7, .8, material('#a5967d'));
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3;
      const leaf = mesh(root, unitSphere, material('#65773c'), x + Math.cos(angle) * .35, 1.25 + i % 2 * .3, z + Math.sin(angle) * .35, .22, .8, .22);
      leaf.rotation.z = Math.cos(angle) * .35;
    }
  }

  batchPrimitives(root);

  let disposed = false;
  return {
    root,
    obstacles: HALL_SCENERY_OBSTACLES.map(obstacle => ({ ...obstacle })),
    bounds: { ...HALL_BOUNDS },
    cameraBounds: { ...HALL_CAMERA_BOUNDS },
    spawn: { ...HALL_SPAWN },
    exitPortal: { id: HALL_EXIT_PORTAL_ID, position: { ...HALL_EXIT }, streetReturn: { ...streetEntrance.return } },
    entry: { id: HALL_ENTRY_PORTAL_ID, street: { ...streetEntrance, door: { ...streetEntrance.door }, approach: { ...streetEntrance.approach }, return: { ...streetEntrance.return }, outward: { ...streetEntrance.outward } }, interiorDoor: { x: 0, z: 18 }, halfWidth: doorwayHalfWidth },
    landmarks: HALL_LANDMARKS,
    dispose() {
      if (disposed) return;
      disposed = true;
      root.removeFromParent();
      root.traverse(object => { if (object instanceof T.InstancedMesh) object.dispose(); });
      for (const value of materials) value.dispose();
      for (const geometry of geometries) geometry.dispose();
      root.clear();
    },
  };
}
