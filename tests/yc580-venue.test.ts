import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import * as T from 'three';
import {
  YC580_HOTSPOTS,
  YC580_PARTNERS,
  YC580_VENUE,
  YC580_UPSTAIRS_LAYOUT,
  canStandAt,
  createYC580Interior,
  emitYC580PortalTransition,
  findYC580Hotspot,
  floorHeightAt,
  moveYC580Position,
  resolveYC580Action,
} from '../src/venues/yc580';
import type { Point2, VenueObstacle } from '../src/venues/yc580';

const interior = createYC580Interior();

function reachesHotspot(start: Point2, target: Point2, radius: number, obstacles: VenueObstacle[]): boolean {
  const step = 0.25;
  const offsets = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((z) => [x, z] as const)).filter(([x, z]) => x !== 0 || z !== 0);
  const key = (point: Point2) => `${Math.round(point.x * 4)}:${Math.round(point.z * 4)}`;
  const queue = [start];
  const visited = new Set([key(start)]);
  for (let head = 0; head < queue.length; head += 1) {
    const point = queue[head];
    if (Math.hypot(point.x - target.x, point.z - target.z) <= Math.min(radius * 0.65, 0.65)) return true;
    for (const [dx, dz] of offsets) {
      const next = moveYC580Position(point, dx * step, dz * step, obstacles);
      if (Math.hypot(next.x - point.x, next.z - point.z) < step * 0.7) continue;
      const nextKey = key(next);
      if (visited.has(nextKey)) continue;
      visited.add(nextKey);
      queue.push(next);
    }
  }
  return false;
}

test('exports the corrected 560 street anchor and portal transition events', () => {
  assert.deepEqual(YC580_VENUE.exterior.center, { x: 14, z: -12 });
  assert.deepEqual(YC580_VENUE.exterior.physicalDoor, { x: 3.1, z: -11.2 });
  assert.deepEqual(YC580_VENUE.exterior.entryApproach, { x: 3.1, z: -8.8 });
  assert.deepEqual(YC580_VENUE.exterior.safeReturn, { x: 3.1, z: -7.2 });
  assert.deepEqual(YC580_VENUE.exterior.outward, { x: 0, z: 1 });
  assert.deepEqual(YC580_VENUE.exterior.inward, { x: 0, z: -1 });
  assert.equal(YC580_VENUE.exterior.halfWidth, 1.25);
  assert.deepEqual(YC580_VENUE.exterior.streetMovementBounds, { minX: -54, maxX: 54, minZ: -9.4, maxZ: 9.3 });
  const events: unknown[] = [];
  emitYC580PortalTransition('yc-560-entry', (event) => events.push(event));
  emitYC580PortalTransition('yc-560-exit', (event) => events.push(event));
  assert.deepEqual(events, [
    { venueId: 'yc-560', spawn: { x: 0, z: 12.2 }, portalId: 'yc-560-entry' },
    { venueId: 'street', spawn: { x: 3.1, z: -7.2 }, portalId: 'yc-560-exit' },
  ]);
});

test('exposes a stable venue and hotspot schema for integration', () => {
  assert.deepEqual(Object.keys(YC580_VENUE).sort(), [
    'cameraBounds', 'displayName', 'exit', 'exterior', 'groundExhibit', 'movementBounds', 'portalIds', 'portals', 'spawn', 'surface', 'venueId',
  ]);
  assert.deepEqual(YC580_VENUE.portalIds, { entry: 'yc-560-entry', exit: 'yc-560-exit' });
  assert.deepEqual(YC580_HOTSPOTS.map((hotspot) => hotspot.id), [
    'yc580-partner-gustaf-alstromer', 'yc580-partner-diana-hu', 'yc580-partner-tom-blomfield', 'yc580-interview-simulator', 'yc580-devin-dash',
  ]);
  for (const hotspot of YC580_HOTSPOTS) {
    assert.deepEqual(Object.keys(hotspot).sort(), ['actionId', 'id', 'label', 'position', 'radius']);
    assert.ok(hotspot.radius > 0);
    assert.ok(Number.isFinite(hotspot.position.x) && Number.isFinite(hotspot.position.y) && Number.isFinite(hotspot.position.z));
    assert.notEqual(resolveYC580Action(hotspot.actionId).kind, 'unknown-action');
  }
  const simulator = resolveYC580Action('interview-simulator');
  assert.equal(simulator.kind, 'external-link');
  if (simulator.kind === 'external-link') assert.equal(simulator.label, 'YC Partner Simulator');
  assert.equal(resolveYC580Action('devin-dash').kind, 'devin-info');
});

test('exports the single upstairs company-hall geometry contract', () => {
  const layout = YC580_UPSTAIRS_LAYOUT;
  assert.equal(layout.floorY, 3.2);
  assert.deepEqual(layout.companyHall.walkableBounds, { minX: -44, maxX: -14, minZ: -13, maxZ: 13 });
  assert.deepEqual(layout.companyHall.entranceApproach, { x: -16, y: 3.2, z: 1.2 });
  assert.deepEqual(layout.companyHall.entranceDoorway, { minX: -14.3, maxX: -13.9, minZ: -0.5, maxZ: 2.9 });
  assert.deepEqual(layout.companyHall.slotGrid.columns, [-42.7, -39.9, -37.1, -34.3, -28.7, -25.9, -23.1, -20.3]);
  assert.deepEqual(layout.companyHall.slotGrid.rows, [-10.4, -5.8, -1.2, 3.4, 8]);
  assert.equal(layout.companyHall.slotGrid.columns.length * layout.companyHall.slotGrid.rows.length, 40);
  assert.deepEqual(layout.companyHall.placementKeepouts, [
    { x: -16, z: 0, w: 4, d: 26 },
    { x: -30, z: 11.5, w: 28, d: 3 },
    { x: -31.5, z: 0, w: 3.6, d: 26 },
  ]);
  assert.deepEqual(layout.safeConnectors.stairToCompanyHall.at(-1), layout.companyHall.entranceApproach);
  assert.deepEqual(layout.safeConnectors.companyHallToCentralAisle[0], layout.companyHall.entranceApproach);
  assert.deepEqual(layout.stair.waypoints, [
    { x: 0, y: 0, z: 10 }, { x: 0, y: 1.6, z: 6 }, { x: 0, y: 3.2, z: 2 },
  ]);
  assert.ok(layout.companyHall.staticObstacles.some((wall) => wall.x === -14.15 && wall.z === -6.75));
  assert.ok(layout.companyHall.staticObstacles.some((wall) => wall.x === -14.15 && wall.z === 7.95));
});

test('provides floor-aware movement and camera bounds with a continuous walkable stair run', () => {
  const { movementBounds, cameraBounds, spawn, exit, surface } = YC580_VENUE;
  assert.equal(movementBounds.minX, -44);
  assert.equal(movementBounds.maxX, 9.05);
  assert.equal(cameraBounds.maxX, 11.05);
  assert.ok(spawn.x >= movementBounds.minX && spawn.x <= movementBounds.maxX);
  assert.ok(spawn.z >= movementBounds.minZ && spawn.z <= movementBounds.maxZ);
  assert.ok(exit.x >= movementBounds.minX && exit.x <= movementBounds.maxX);
  assert.ok(exit.z >= movementBounds.minZ && exit.z <= movementBounds.maxZ);
  assert.ok(cameraBounds.minX < movementBounds.minX && cameraBounds.maxX > movementBounds.maxX);
  assert.ok(cameraBounds.minZ < movementBounds.minZ && cameraBounds.maxZ > movementBounds.maxZ);
  assert.equal(floorHeightAt(spawn.x, spawn.z), surface.lowerY);
  assert.equal(floorHeightAt(0, surface.stairBottomZ), surface.lowerY);
  assert.equal(floorHeightAt(0, surface.stairTopZ), surface.upperY);
  assert.equal(floorHeightAt(0, -15), null);
  assert.equal(floorHeightAt(0, -20), null);
  assert.equal(floorHeightAt(-30, 0), surface.upperY);
  assert.equal(floorHeightAt(-16, 1.2), surface.upperY);
  assert.equal(floorHeightAt(-31.5, 11.5), surface.upperY);
  assert.equal(floorHeightAt(surface.stairHalfWidth + 0.2, 6), null);
  const stepHeights = [10, 8, 6, 4, 2].map((z) => floorHeightAt(0, z));
  const expectedHeights = [0, 0.8, 1.6, 2.4, 3.2];
  assert.ok(stepHeights.every((height, index) => height !== null && Math.abs(height - expectedHeights[index]) < 1e-9));
  const step = moveYC580Position({ x: 0, z: 5 }, 0, -0.25, interior.obstacles);
  assert.ok(step.z < 5);
  assert.ok((floorHeightAt(step.x, step.z) ?? 0) > (floorHeightAt(0, 5) ?? 0));
});

test('walks the hall egress route and the landing-to-lounge-to-cafeteria sequence', () => {
  const { spawn } = YC580_VENUE;
  let position = { ...spawn };
  const walkTo = (target: Point2) => {
    let steps = 0;
    while (Math.hypot(position.x - target.x, position.z - target.z) > 1e-8) {
      assert.ok(steps < 2000, `route stalled at ${position.x},${position.z}`);
      const dx = Math.abs(target.x - position.x) > 1e-8 ? Math.sign(target.x - position.x) * Math.min(0.25, Math.abs(target.x - position.x)) : 0;
      const dz = dx === 0 ? Math.sign(target.z - position.z) * Math.min(0.25, Math.abs(target.z - position.z)) : 0;
      const next = moveYC580Position(position, dx, dz, interior.obstacles);
      assert.notDeepEqual(next, position, `blocked at ${position.x},${position.z} toward ${target.x},${target.z}`);
      position = next;
      steps += 1;
    }
  };

  const hallRoute = [
    ...YC580_UPSTAIRS_LAYOUT.stair.waypoints.slice(1),
    ...YC580_UPSTAIRS_LAYOUT.safeConnectors.stairToCompanyHall.slice(1),
    ...YC580_UPSTAIRS_LAYOUT.safeConnectors.companyHallToCentralAisle.slice(1),
  ];
  for (const point of hallRoute) walkTo(point);
  for (const point of [...hallRoute.slice(0, -1)].reverse()) walkTo(point);
  walkTo({ x: 0, z: YC580_VENUE.surface.stairTopZ });
  for (const point of [
    ...YC580_UPSTAIRS_LAYOUT.safeConnectors.stairToLounge.slice(1),
    ...YC580_UPSTAIRS_LAYOUT.safeConnectors.loungeToCafeteria.slice(1),
  ]) walkTo(point);
  assert.equal(position.x, 5.7);
  assert.equal(position.z, -5.5);
});

test('keeps the company-hall, lounge and cafeteria doors clear and blocks the café bypasses', () => {
  assert.ok(canStandAt({ x: -14.15, z: 1.2 }, interior.obstacles));
  assert.ok(!canStandAt({ x: -14.15, z: -1.2 }, interior.obstacles));
  assert.ok(!canStandAt({ x: -14.15, z: 3.2 }, interior.obstacles));
  assert.ok(canStandAt({ x: 3, z: 0 }, interior.obstacles));
  assert.ok(canStandAt({ x: 3.6, z: -3.8 }, interior.obstacles));
  assert.ok(canStandAt({ x: 3.8, z: -3.8 }, interior.obstacles));
  assert.ok(canStandAt({ x: 3.6, z: -0.7 }, interior.obstacles));
  assert.ok(canStandAt({ x: 5.7, z: -5 }, interior.obstacles));
  assert.ok(!canStandAt({ x: 4, z: -5 }, interior.obstacles));
  assert.ok(!canStandAt({ x: 7.2, z: -5 }, interior.obstacles));
  assert.ok(!canStandAt({ x: 8.7, z: -5 }, interior.obstacles));
  assert.ok(canStandAt({ x: 5.7, z: -4.5 }, interior.obstacles));
  assert.ok(!canStandAt({ x: 5.7, z: -2.2 }, interior.obstacles));
  assert.ok(!canStandAt({ x: 5.7, z: -0.7 }, interior.obstacles));
  assert.ok(!canStandAt({ x: 4, z: -9.5 }, interior.obstacles));
  assert.ok(!canStandAt({ x: 7.4, z: -9.5 }, interior.obstacles));
  assert.ok(canStandAt({ x: 5.7, z: -9.5 }, interior.obstacles));
});

test('generates a 3D scene with hotspot metadata and private-photo-free signs', () => {
  assert.equal(interior.scene.name, 'yc-560-interior');
  assert.ok(interior.scene.children.length > 100);
  assert.deepEqual(interior.scene.userData.hotspotIds, YC580_HOTSPOTS.map((hotspot) => hotspot.id));
  const labels: string[] = [];
  interior.scene.traverse((object) => {
    if (typeof object.userData.labelText === 'string') labels.push(object.userData.labelText);
  });
  assert.ok(!labels.includes('OFFICE HOURS SIMULATOR'));
  assert.ok(labels.includes('YC PARTNER SIMULATOR'));
  assert.ok(labels.includes('COMPANY HALL'));
  assert.ok(labels.includes('YC LOUNGE'));
  assert.ok(!labels.includes('YC'));
  assert.ok(labels.includes('CAFETERIA'));
  assert.ok(labels.includes('DEVIN DASH'));
  assert.ok(!labels.includes('PARTNER HALL'));
  assert.ok(!labels.includes('LEFT / PARTNER HALL'));
  assert.ok(!labels.includes('RIGHT / CAFETERIA'));
  assert.ok(!labels.includes('COMMUNAL DINING'));
  assert.ok(!labels.includes('EXHIBIT'));
  assert.ok(!labels.includes('EXHIBIT HALL'));
  assert.ok(!labels.includes('THE FOUNDERS ROOM'));
  assert.ok(!labels.includes('WINDOWS / ORANGE ACOUSTIC PANELS'));
  assert.ok(interior.obstacles.length > 30);
  assert.deepEqual(interior.scene.userData.roomSequence, ['Company Hall', 'YC Lounge', 'Cafeteria']);
  assert.equal(interior.scene.getObjectByName('company-hall-floor')?.position.y, 3);
  assert.equal(interior.scene.getObjectByName('yc580-company-exhibit-floor'), undefined);
  assert.ok(interior.scene.getObjectByName('yc560-lounge-sofa-fallback'));
  assert.ok(interior.scene.getObjectByName('yc560-lounge-coffee-table-fallback'));
  assert.equal(interior.scene.getObjectByName('entry-overhead-beam')?.userData.cameraOccluder, true);
  assert.ok(interior.scene.getObjectByName('yc560-coffee-machine-fallback'));
  assert.ok(interior.scene.getObjectByName('yc560-tray-return-fallback'));
  for (const name of ['office-hours-screen-bezel', 'office-hours-screen-display']) {
    const screenPart = interior.scene.getObjectByName(name);
    assert.ok(screenPart);
    assert.ok(Math.abs(screenPart.rotation.y - Math.PI / 2) < 1e-9);
  }
  let companyHallPlaque: T.Object3D | undefined;
  let loungePlaque: T.Object3D | undefined;
  let cafeteriaPlaque: T.Object3D | undefined;
  let loungeLogoBackdrop: T.Object3D | undefined;
  let loungeLogo: T.Object3D | undefined;
  let partnerSimulatorPlaque: T.Object3D | undefined;
  let interviewPlaque: T.Object3D | undefined;
  let blockedDoorwayPanels = 0;
  let exhibitRoofMeshes = 0;
  interior.scene.traverse((object) => {
    if (object.userData.labelText === 'COMPANY HALL') companyHallPlaque = object;
    if (object.userData.labelText === 'YC LOUNGE') loungePlaque = object;
    if (object.userData.labelText === 'CAFETERIA') cafeteriaPlaque = object;
    if (object.name === 'yc560-lounge-logo-backdrop') loungeLogoBackdrop = object;
    if (object.name === 'yc560-official-logo') loungeLogo = object;
    if (object.userData.labelText === 'YC PARTNER SIMULATOR') {
      if (object.position.x < 4) partnerSimulatorPlaque = object;
      else interviewPlaque = object;
    }
    if ((object.name === 'entry-acoustic-panel' || object.name === 'entry-acoustic-panel-rib') && object.position.x > 0 && object.position.z > 11.6 && object.position.z < 14) blockedDoorwayPanels += 1;
    if (object instanceof T.Mesh && object.position.y > 4.2 && object.scale.x >= 25 && object.scale.z >= 24) exhibitRoofMeshes += 1;
  });
  assert.ok(companyHallPlaque);
  assert.ok(Math.abs(companyHallPlaque.rotation.y - Math.PI / 2) < 1e-9);
  assert.ok(companyHallPlaque.position.x > -14);
  assert.ok(loungePlaque && loungePlaque.position.x < 2.88);
  assert.ok(cafeteriaPlaque && cafeteriaPlaque.position.z > -4.88);
  const loungeSofa = interior.scene.getObjectByName('yc560-lounge-sofa-fallback');
  assert.ok(loungeLogoBackdrop instanceof T.Mesh);
  assert.ok(loungeSofa);
  assert.ok(loungeLogo instanceof T.Mesh);
  assert.equal(loungeLogo.userData.assetPath, '/assets/yc560/yc-logo-official.png');
  assert.equal(loungeLogo.position.x, loungeSofa.position.x);
  assert.ok(loungeLogo.position.y > loungeSofa.position.y + 0.9);
  assert.ok(Math.abs(loungeLogoBackdrop.position.x - loungeSofa.position.x) < 1e-9);
  assert.ok(Math.abs(loungeLogoBackdrop.position.z - (loungeSofa.position.z - 0.55)) < 1e-9);
  assert.equal(loungeLogo.position.y, YC580_UPSTAIRS_LAYOUT.floorY + 1.85);
  assert.equal(loungeLogo.position.z, -2.5);
  assert.equal(loungeLogo.rotation.y, 0);
  assert.equal(loungeLogo.userData.sourceUrl, undefined);
  assert.ok(partnerSimulatorPlaque && partnerSimulatorPlaque.position.x > 3.12);
  assert.ok(interviewPlaque && interviewPlaque.position.x < 8.33);
  assert.equal(blockedDoorwayPanels, 0);
  assert.equal(exhibitRoofMeshes, 0);
});

test('maps generated glyph top rows to the top of DataTexture pixels', () => {
  let partnerSign: T.Object3D | undefined;
  interior.scene.traverse((object) => {
    if (object.userData.labelText === 'YC PARTNER SIMULATOR') partnerSign = object;
  });
  assert.ok(partnerSign instanceof T.Mesh);
  const material = partnerSign.material as T.MeshBasicMaterial;
  const image = material.map!.image as { data: Uint8Array; width: number; height: number };
  assert.equal(material.map!.flipY, false);
  const firstGlyphPixels = (row: number) => {
    let active = 0;
    for (let x = 0; x < 5 * 8; x += 1) if (image.data[(row * image.width + x) * 4 + 3] > 0) active += 1;
    return active;
  };
  assert.equal(firstGlyphPixels(image.height - 1), 16);
  assert.equal(firstGlyphPixels(0), 8);
});

test('every partner, interview and Devin Dash interaction is in the cafeteria and reachable', () => {
  const cafeteria = YC580_UPSTAIRS_LAYOUT.cafeteria.bounds;
  for (const hotspot of YC580_HOTSPOTS) {
    assert.equal(floorHeightAt(hotspot.position.x, hotspot.position.z), YC580_VENUE.surface.upperY, `${hotspot.id} is not on the upstairs floor`);
    assert.ok(hotspot.position.x >= cafeteria.minX && hotspot.position.x <= cafeteria.maxX, `${hotspot.id} is outside the cafeteria bounds`);
    assert.ok(hotspot.position.z >= cafeteria.minZ && hotspot.position.z <= cafeteria.maxZ, `${hotspot.id} is outside the cafeteria bounds`);
    assert.ok(canStandAt({ x: hotspot.position.x, z: hotspot.position.z }, interior.obstacles), `${hotspot.id} overlaps a collision obstacle`);
    assert.ok(reachesHotspot(YC580_VENUE.spawn, hotspot.position, hotspot.radius, interior.obstacles), `${hotspot.id} is unreachable`);
  }
  for (const id of ['partner-gustaf-alstromer', 'partner-diana-hu', 'partner-tom-blomfield']) {
    const avatar = interior.scene.getObjectByName(id);
    assert.ok(avatar, `${id} avatar is missing`);
    assert.ok(!canStandAt({ x: avatar.position.x, z: avatar.position.z }, interior.obstacles), `${id} can be walked through`);
  }
  const loungeDoor = { x: 5.7, z: -5.5 };
  for (const id of ['yc580-interview-simulator', 'yc580-devin-dash']) {
    const hotspot = YC580_HOTSPOTS.find((candidate) => candidate.id === id)!;
    assert.ok(reachesHotspot(loungeDoor, hotspot.position, hotspot.radius, interior.obstacles), `${id} is unreachable after entering from the lounge`);
  }
});

test('public assets match the approved model, doorway, and station-art inventory and checksums', () => {
  const assets = new URL('../public/assets/', import.meta.url);
  assert.deepEqual(readdirSync(new URL('fal/', assets)).sort(), ['street-rosette.glb']);
  assert.deepEqual(readdirSync(new URL('station/', assets)).sort(), ['tbpn-logo.svg']);
  assert.deepEqual(readdirSync(new URL('yc560/', assets)).sort(), [
    'cafe-coffee-machine-portable.glb',
    'cafe-tray-return-portable.glb',
    'yc-logo-official.ico',
    'yc-logo-official.png',
    'yc560-coffee-table-fitted-v01.glb',
    'yc560-lounge-sofa-fitted-v01.glb',
  ]);
  assert.deepEqual(readdirSync(new URL('yc580/', assets)).sort(), ['white580-successor-doorway-open-v01.glb']);
  assert.equal(existsSync(new URL('yc560/asset-provenance.json', assets)), false);
  const retained = [
    ['fal/street-rosette.glb', 'd613c74aa404d2d3241d3fae6ba564c0e9600cdec2ddeff8e6cdbf1188180271'],
    ['station/tbpn-logo.svg', '1d1fca5d9592ce41189ed6e83950a712da7519f56e0a9ae02416064161a9835a'],
    ['yc560/cafe-coffee-machine-portable.glb', '0174fb2468a47da824a1b20fa57a34fbc7efcfb7e2a9f0852fb28460630d6280'],
    ['yc560/cafe-tray-return-portable.glb', '3829a0c5ec0c6a250340ac8fc8868b897e170ff0bfac8dc5da88e4e96dcb2668'],
    ['yc560/yc-logo-official.ico', '402519a37fed7880aea64ce37c210cd32c33be9b468fb2668ffcd6faec51260d'],
    ['yc560/yc-logo-official.png', '0d758a75fb08e21fbf29ef3acbd7c25d74d2670e9ea33eba7303f884bd3ea152'],
    ['yc560/yc560-coffee-table-fitted-v01.glb', 'afc3b78c61f44b17c2c0a61701a9c2368dcc1cfdf1fbf0ed0a2088eadfd41973'],
    ['yc560/yc560-lounge-sofa-fitted-v01.glb', 'b988c1c0bee30be0e2a15406d84548134ea7e3ed2f520c6338a842f0fa4f9ba2'],
    ['yc580/white580-successor-doorway-open-v01.glb', '2272964bd314b5b91c4aabb99c1a80fad44b10810d3111d42beda59b93a60364'],
  ];
  for (const [path, sha256] of retained) {
    const bytes = readFileSync(new URL(path, assets));
    if (path.endsWith('.glb')) {
      assert.equal(bytes.readUInt32LE(0), 0x46546c67);
      assert.equal(bytes.readUInt32LE(4), 2);
      assert.equal(bytes.readUInt32LE(8), bytes.length);
    }
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256);
  }
});

test('uses small verified current partner profiles without fictional dialogue', () => {
  assert.deepEqual(YC580_PARTNERS.map(({ name, role }) => [name, role]), [
    ['Gustaf Alströmer', 'General Partner'],
    ['Diana Hu', 'Managing Partner'],
    ['Tom Blomfield', 'General Partner'],
  ]);
  for (const profile of YC580_PARTNERS) {
    assert.match(profile.source, /^https:\/\/www\.ycombinator\.com\/people\//);
    assert.deepEqual(Object.keys(profile).sort(), ['id', 'name', 'role', 'source']);
  }
  const profile = resolveYC580Action('partner:diana-hu');
  assert.equal(profile.kind, 'partner-profile');
  if (profile.kind === 'partner-profile') assert.equal(profile.profile.name, 'Diana Hu');
});

test('labels the YC Partner Simulator and keeps Devin Dash informational', () => {
  const simulator = resolveYC580Action('interview-simulator');
  assert.equal(simulator.kind, 'external-link');
  if (simulator.kind === 'external-link') assert.equal(simulator.label, 'YC Partner Simulator');
  assert.deepEqual(resolveYC580Action('devin-dash'), {
    kind: 'devin-info', url: 'https://devin.ai/',
  });
  assert.equal(YC580_HOTSPOTS.find((hotspot) => hotspot.actionId === 'devin-dash')?.label, 'Learn about Devin at Devin Dash');
  const signText: string[] = [];
  interior.scene.traverse((object) => {
    if (typeof object.userData.labelText === 'string') signText.push(object.userData.labelText);
  });
  assert.ok(signText.includes('MEET DEVIN'));
  assert.ok(!signText.includes('PICK A SNACK'));
});

test('chooses Tom and Devin Dash by distance when their interaction ranges overlap', () => {
  assert.equal(findYC580Hotspot({x:4.65,y:3.2,z:-11.2})?.actionId, 'partner:tom-blomfield');
  assert.equal(findYC580Hotspot({x:5.7,y:3.2,z:-11.6})?.actionId, 'devin-dash');
  assert.equal(findYC580Hotspot({x:5.7,y:0,z:-11.6}), undefined);
});

test('disposes module-owned geometry, generated textures, and materials', () => {
  interior.dispose();
  assert.equal(interior.scene.children.length, 0);
});
