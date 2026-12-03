import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, MeshPhysicalMaterial, Scene } from 'three';
import { collides } from '../src/data';
import { attachYc560Demo } from '../src/venues/yc560-demo';
import { COMPRESSOR_FOOTPRINT, HALL_BOUNDS, HALL_CAMERA_BOUNDS, HALL_ENTRY_PORTAL_ID, HALL_EXIT, HALL_EXIT_PORTAL_ID, HALL_SCENERY_OBSTACLES, HALL_SHELL_BOUNDS, HALL_SPAWN } from '../src/venues/yc560-layout';
import type { StreetEntrance } from '../src/venues/yc560-scenery';

const streetEntrance: StreetEntrance = {
  address: '580 / YC',
  architecture: 'white frontage',
  door: { x: -15, z: -11.6 },
  approach: { x: -15, z: -8.8 },
  return: { x: -15, z: -7.2 },
  outward: { x: 0, z: 1 },
  halfWidth: 1.25,
};

test('YC 580 scenery is a separate environment and consumes the street entry contract', () => {
  const scene = new Scene();
  const hall = attachYc560Demo(scene, streetEntrance);
  assert.equal(scene.children[0], hall.root);
  assert.equal(hall.root.name, 'yc-580-compressor-hall');
  assert.equal(hall.root.userData.venueId, 'yc-580');
  assert.deepEqual(hall.entry.street, streetEntrance);
  assert.equal(hall.entry.id, HALL_ENTRY_PORTAL_ID);
  assert.deepEqual(hall.exitPortal.streetReturn, streetEntrance.return);
  assert.equal(hall.entry.halfWidth, streetEntrance.halfWidth);
  assert.deepEqual(hall.spawn, HALL_SPAWN);
  assert.deepEqual(hall.exitPortal.position, HALL_EXIT);
  assert.equal(hall.exitPortal.id, HALL_EXIT_PORTAL_ID);
  hall.dispose();
});

test('compressor footprint is a real exclusion with walkable bypasses on both sides', () => {
  const hall = attachYc560Demo(new Scene(), streetEntrance);
  assert.deepEqual(COMPRESSOR_FOOTPRINT, { x: 0, z: -18, w: 18, d: 18 });
  assert.ok(hall.obstacles.some(o => o.x === 0 && o.z === -18 && o.w === 18 && o.d === 18));
  assert.equal(collides(0, -18, hall.obstacles), true);
  assert.equal(collides(-12, -18, hall.obstacles), false);
  assert.equal(collides(12, -18, hall.obstacles), false);
  assert.equal(collides(HALL_SPAWN.x, HALL_SPAWN.z, hall.obstacles), false);
  assert.equal(collides(HALL_EXIT.x, HALL_EXIT.z, hall.obstacles), false);
  hall.dispose();
});

test('both sides of the compressor remain reachable from the entry spawn', () => {
  const hall = attachYc560Demo(new Scene(), streetEntrance);
  const step = .5;
  const start = { x: HALL_SPAWN.x, z: HALL_SPAWN.z };
  const queue = [start];
  const key = (x: number, z: number) => `${Math.round(x / step)},${Math.round(z / step)}`;
  const visited = new Set([key(start.x, start.z)]);
  for (let i = 0; i < queue.length; i++) {
    const point = queue[i];
    for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      const x = point.x + dx, z = point.z + dz;
      if (x < -HALL_BOUNDS.x || x > HALL_BOUNDS.x || z < HALL_BOUNDS.minZ || z > HALL_BOUNDS.maxZ || collides(x, z, hall.obstacles)) continue;
      const nextKey = key(x, z);
      if (!visited.has(nextKey)) { visited.add(nextKey); queue.push({ x, z }); }
    }
  }
  assert.ok(visited.has(key(-12, -18)), 'west bypass is reachable');
  assert.ok(visited.has(key(12, -18)), 'east bypass is reachable');
  hall.dispose();
});

test('YC 580 movement, camera and physical room bounds retain the contracted envelope', () => {
  const hall = attachYc560Demo(new Scene(), streetEntrance);
  assert.deepEqual(hall.bounds, { x: 23, minZ: -52, maxZ: 16 });
  assert.deepEqual(hall.cameraBounds, { x: 23.3, minZ: -52.3, maxZ: 16.3 });
  assert.deepEqual(HALL_SHELL_BOUNDS, { minX: -24, maxX: 24, minZ: -54, maxZ: 18 });
  assert.deepEqual(HALL_BOUNDS, hall.bounds);
  assert.deepEqual(HALL_CAMERA_BOUNDS, hall.cameraBounds);
  assert.equal(HALL_SCENERY_OBSTACLES.length > 10, true);
  const names: string[] = [];
  hall.root.traverse(object => { if (object.name) names.push(object.name.toLowerCase()); });
  for (const landmark of ['compressor-landmark', 'orange-compressor-flywheel', 'arched-window', 'matcha-cafe', 'quiet-lounge', 'patterned-lounge-rug', 'white-lounge-wall', 'round-wood-coffee-table', 'paper-pendant', 'presentation-stage']) {
    assert.ok(names.includes(landmark), `missing named landmark ${landmark}`);
  }
  assert.equal(names.some(name => /booth|company|founder|fixture-company-140|preload|polemos/.test(name)), false);
  hall.dispose();
});

test('scenery colliders match perimeter columns and lounge furniture', () => {
  const hall = attachYc560Demo(new Scene(), streetEntrance);
  for (const z of [-52, -36, -20, -4, 12]) {
    for (const x of [-23, 23]) {
      assert.ok(hall.obstacles.some(o => o.x === x && o.z === z && o.w === 1.1 && o.d === 1.1));
    }
  }
  assert.ok(hall.obstacles.some(o => o.x === -16 && o.z === -49 && o.w === 8 && o.d === .18));
  assert.ok(hall.obstacles.some(o => o.x === -16 && o.z === -45.8 && o.w === 8.54 && o.d === 2.1));
  hall.dispose();
});

test('scenery disposal is safe when called repeatedly', () => {
  const scene = new Scene();
  const hall = attachYc560Demo(scene, streetEntrance);
  const glassMaterials = new Set<MeshPhysicalMaterial>();
  hall.root.traverse(object => {
    if (object instanceof Mesh && object.material instanceof MeshPhysicalMaterial) glassMaterials.add(object.material);
  });
  assert.equal(glassMaterials.size, 1);
  let glassDisposeEvents = 0;
  for (const material of glassMaterials) material.addEventListener('dispose', () => glassDisposeEvents++);
  hall.dispose();
  hall.dispose();
  assert.equal(glassDisposeEvents, 1);
  assert.equal(scene.children.length, 0);
  assert.equal(hall.root.children.length, 0);
});
