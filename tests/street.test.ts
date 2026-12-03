import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import * as T from 'three';
import { createDogpatchStreet, MICHIGAN, SOUTH_FRONTAGES, STREET_SOLIDS, STREET_ENTRANCES, yc580FacadeFit, raycastYc580SurfaceZ } from '../src/dogpatch-street';
import { collides, movePosition, STREET_DOOR, STREET_SPAWN } from '../src/data';
import { INITIAL_STREET_VIEW } from '../src/navigation';

test('Michigan is a real gap, while the remaining building footprints stay solid', () => {
  for (let z = 10; z <= 24; z++) assert.equal(collides(MICHIGAN.x, z, STREET_SOLIDS), false);
  for (const { x, width } of SOUTH_FRONTAGES) {
    assert.equal(collides(x, 14, STREET_SOLIDS), true);
    assert.ok(x + width / 2 <= -46 || x - width / 2 >= -34);
  }
  assert.equal(collides(STREET_SPAWN.x, STREET_SPAWN.z, STREET_SOLIDS), false);
  assert.equal(collides(STREET_DOOR.x, STREET_DOOR.z, STREET_SOLIDS), false);
  assert.equal(collides(14, -16, STREET_SOLIDS), true);
});

test('Street resources are instanced, independently owned and released once', () => {
  const street = createDogpatchStreet({ textured: false, labels: false });
  const resources = new Set<T.BufferGeometry | T.Material>(); let instances = 0, visibleMeshes = 0;
  street.group.traverse(o => {
    if (!(o instanceof T.Mesh)) return;
    visibleMeshes++;
    if (o instanceof T.InstancedMesh) instances += o.count;
    resources.add(o.geometry);
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) resources.add(m);
    assert.ok(Number.isFinite(o.position.length()));
  });
  assert.ok(instances > 1500, 'repeated masonry, frames and curb details are instanced');
  assert.ok(visibleMeshes < 80, 'static surfaces and repeated details are batched across facades');
  const released = new Map<object, number>();
  for (const resource of resources) resource.addEventListener('dispose', () => released.set(resource, (released.get(resource) ?? 0) + 1));
  street.dispose(); street.dispose();
  assert.equal(street.group.children.length, 0);
  for (const resource of resources) assert.equal(released.get(resource), 1);
  const next = createDogpatchStreet({ textured: false, labels: false });
  assert.ok(next.group.children.length > 0, 'returning from hall builds a fresh street'); next.dispose();
});

test('The portal center exposes glazing, not an opaque plaster backing', () => {
  const street = createDogpatchStreet({ textured: false, labels: false });
  street.group.updateMatrixWorld(true);
  const ray = new T.Raycaster(new T.Vector3(STREET_ENTRANCES.ironworks555.door.x + .3, 7.7, 0), new T.Vector3(0, 0, 1));
  const hit = ray.intersectObject(street.group, true)[0];
  assert.ok(hit, 'central arched opening is visible from the public street');
  assert.equal(((hit.object as T.Mesh).material as T.Material).userData.surface, 'glass');
  street.dispose();
});

test('Near and far Michigan windows remain in front of adjoining factory solids', () => {
  const street = createDogpatchStreet({ textured: false, labels: false });
  street.group.updateMatrixWorld(true);
  for (const side of [-1, 1]) for (const z of [13.1, 29.5]) {
    const ray = new T.Raycaster(new T.Vector3(MICHIGAN.x, 4.7, z), new T.Vector3(side, 0, 0));
    const hit = ray.intersectObject(street.group, true)[0];
    assert.ok(hit);
    assert.equal(((hit.object as T.Mesh).material as T.Material).userData.surface, 'glass');
  }
  street.dispose();
});

test('All three game entrances have distinct reachable approaches and preserve their rendered thresholds', () => {
  const street = createDogpatchStreet({ textured: false, labels: false });
  street.group.updateMatrixWorld(true);
  assert.deepEqual(STREET_ENTRANCES.ironworks555.approach, STREET_DOOR, 'legacy hall approach alias follows the corrected Iron Works portal');
  assert.equal(new Set(Object.values(STREET_ENTRANCES).map(e => `${e.approach.x}:${e.approach.z}`)).size, 3);
  for (const entry of Object.values(STREET_ENTRANCES)) {
    assert.equal(collides(entry.approach.x, entry.approach.z, STREET_SOLIDS), false, `${entry.address} approach is outside collision solids`);
    const bounds = { x: 54, minZ: -9.4, maxZ: 9.3 };
    assert.equal(collides(entry.return.x, entry.return.z, STREET_SOLIDS), false, 'safe return stays outside solids');
    let position: { x: number; z: number } = { ...entry.return };
    const steps = Math.round(Math.abs(entry.approach.z - entry.return.z) / .1);
    for (let i = 0; i < steps; i++) position = movePosition(position, 0, -entry.outward.z * .1, STREET_SOLIDS, bounds);
    assert.ok(Math.abs(position.z - entry.approach.z) < .001, `${entry.address} trigger is reachable from safe return under snapshot movement bounds`);
    if (entry.address === '580') {
      assert.deepEqual(entry.door, { x: -15, z: -11.6 });
      assert.deepEqual(entry.approach, { x: -15, z: -8.8 });
      assert.deepEqual(entry.return, { x: -15, z: -7.2 });
      continue;
    }
    // Offset from the center mullion: an arriving player sees glazing, not a wall over the door.
    const ray = new T.Raycaster(new T.Vector3(entry.approach.x + .5, 1.8, entry.approach.z), new T.Vector3(-entry.outward.x, 0, -entry.outward.z));
    const hit = ray.intersectObject(street.group, true)[0];
    assert.ok(hit, `${entry.address} door is visible`);
    assert.equal(((hit.object as T.Mesh).material as T.Material).userData.surface, 'glass', `${entry.address} door exposes its glazing`);
    assert.ok(Math.abs(hit.point.z - entry.door.z) < .01, `${entry.address} rendered threshold matches integration anchor`);
  }
  street.dispose();
});

test('the authorized White 580 model ships with stable entry anchors', () => {
  assert.equal(existsSync(new URL('../public/assets/yc580/white580-successor-doorway-open-v01.glb', import.meta.url)), true);
  assert.equal(Object.keys(STREET_ENTRANCES).length, 3);
  assert.ok(Object.values(STREET_ENTRANCES).every(entry => entry.door && entry.approach));
});
test('Street addresses bind to their buildings and the 560 plaque clears doorway overlays in the narrow starting view', () => {
  const street = createDogpatchStreet({ textured: false, labels: false });
  const brown560 = street.group.getObjectByName('560 redbrick green-trim YC office');
  const white580 = street.group.getObjectByName('580 white machinery hall');
  assert.ok(brown560);
  assert.ok(white580);
  assert.equal(brown560.userData.address, STREET_ENTRANCES.yc560.address);
  assert.equal(white580.userData.address, STREET_ENTRANCES.yc580.address);
  assert.equal(brown560.userData.addressLabelY, 3.4, '560 door number remains beside the entrance');
  const plaque = brown560.userData.addressPlaque;
  assert.equal(plaque.width, 3.2);
  assert.equal(plaque.height, .68);
  assert.equal(plaque.background, '#f5ead1');
  assert.equal(plaque.foreground, '#17392f');
  assert.equal(plaque.fontWeight, 700);
  assert.equal(plaque.fontScale, .9);
  assert.equal(plaque.borderColor, '#17392f');
  assert.ok(plaque.z > .8 + 1.05 / 2, 'the front-facing plaque clears the full-depth doorway lintel');
  assert.ok(plaque.y - plaque.height / 2 > 4.8, 'the plaque sits above the door arch');
  assert.ok(plaque.y + plaque.height / 2 < 6.15 - .1 - .08, 'the plaque stays below the upper-window sill');
  const aspect = 500 / 740;
  const radius = Math.cos(INITIAL_STREET_VIEW.elevation) * INITIAL_STREET_VIEW.zoom;
  const camera = { x: STREET_SPAWN.x + Math.sin(INITIAL_STREET_VIEW.yaw) * radius, y: 1.8 + Math.sin(INITIAL_STREET_VIEW.elevation) * INITIAL_STREET_VIEW.zoom, z: STREET_SPAWN.z + Math.cos(INITIAL_STREET_VIEW.yaw) * radius };
  const forward = { x: STREET_SPAWN.x - camera.x, z: STREET_SPAWN.z - camera.z };
  const plaqueZ = brown560.position.z + plaque.z;
  const halfHorizontalFov = Math.atan(Math.tan(INITIAL_STREET_VIEW.fov * Math.PI / 360) * aspect);
  for (const targetX of [STREET_ENTRANCES.yc560.door.x - plaque.width / 2, STREET_ENTRANCES.yc560.door.x + plaque.width / 2]) {
    const sightline = { x: targetX - camera.x, z: plaqueZ - camera.z };
    const angle = Math.atan2(forward.x * sightline.z - forward.z * sightline.x, forward.x * sightline.x + forward.z * sightline.z);
    assert.ok(Math.abs(angle) < halfHorizontalFov, 'the full plaque width fits at 500×740');
  }
  const cameraPitch = Math.atan2(1.8 - camera.y, radius);
  const halfVerticalFov = INITIAL_STREET_VIEW.fov * Math.PI / 360;
  for (const targetY of [plaque.y - plaque.height / 2, plaque.y + plaque.height / 2]) {
    const plaquePitch = Math.atan2(targetY - camera.y, Math.hypot(STREET_ENTRANCES.yc560.door.x - camera.x, plaqueZ - camera.z));
    assert.ok(Math.abs(plaquePitch - cameraPitch) < halfVerticalFov, 'the full plaque height stays inside the initial frame');
  }
  street.dispose();
});

test('Every venue has a level sidewalk approach without exterior stairs or a raised entry plinth', () => {
  const street = createDogpatchStreet({ textured: false, labels: false });
  street.group.updateMatrixWorld(true);
  for (const entry of Object.values(STREET_ENTRANCES)) {
    for (const offset of [-.6, 0, .6]) {
      // Sample the walk surface all the way from safe return to just in front of the glass.
      for (let z = Math.min(entry.return.z, entry.door.z) + .1; z < Math.max(entry.return.z, entry.door.z) - .1; z += .1) {
        const hit = new T.Raycaster(new T.Vector3(entry.door.x + offset, 1, z), new T.Vector3(0, -1, 0)).intersectObject(street.group, true)[0];
        assert.ok(hit, `${entry.address} has continuous paving at ${z}`);
        // Paving joint lines sit 1 cm above the slab; architectural risers are not allowed.
        assert.ok(Math.abs(hit.point.y - .165) <= .011, `${entry.address} has no riser/plinth at ${z}: ${hit.point.y}`);
      }
    }
  }
  street.dispose();
});
