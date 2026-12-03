import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { createHallScenery } from '../src/hall-scenery';
import { collides } from '../src/data';
import { HALL_BOUNDS, HALL_STAGE_CHAIRS } from '../src/hall-layout';

test('hall scenery contains its landmarks and releases shared GPU resources exactly once', () => {
  const previousDocument = globalThis.document;
  // Canvas painting is visual-only; this test checks the actual scene graph and lifecycle.
  globalThis.document = { createElement: () => ({ width: 512, height: 512, getContext: () => ({ fillRect() {}, fillText() {}, createLinearGradient: () => ({ addColorStop() {} }) }) }) } as unknown as Document;
  try {
    const hall = createHallScenery();
    const parent = new T.Group(); parent.add(hall.root);
    for (const name of ['polished-concrete-reflections', 'heritage-crane', 'presentation-stage', 'demo-day-stage-sign', 'stage-seating']) assert.ok(hall.root.getObjectByName(name));
    assert.equal(HALL_STAGE_CHAIRS.length, 12);
    for (const chair of HALL_STAGE_CHAIRS) {
      assert.ok(collides(chair.x, chair.z, hall.obstacles));
      assert.ok(!collides(0, chair.z, hall.obstacles), 'the stage aisle stays clear');
    }
    const floorBox = new T.Box3().setFromObject(hall.root.getObjectByName('polished-concrete-reflections')!);
    assert.ok(floorBox.min.z < HALL_BOUNDS.minZ && floorBox.max.z > HALL_BOUNDS.maxZ, 'floor must cover the entire configured rear expansion, not leave walkable void');
    assert.ok(floorBox.min.x < -HALL_BOUNDS.x && floorBox.max.x > HALL_BOUNDS.x);
    const directory = hall.root.getObjectByName('hall-directory')!;
    const directoryBox = new T.Box3().setFromObject(directory);
    assert.ok(directoryBox.max.x < -23, 'directory must remain flush to the west wall, outside booth/camera lanes');
    const gallery = hall.root.getObjectByName('non-walkable-glazed-gallery')!;
    const galleryBox = new T.Box3().setFromObject(gallery);
    assert.ok(galleryBox.min.y > 7, 'scenic gallery must not obstruct ground-level circulation');
    const size = new T.Box3().setFromObject(hall.root).getSize(new T.Vector3());
    assert.ok(size.x >= 48 && size.z >= 72 && size.y >= 20);
    const resources = new Set<T.BufferGeometry | T.Material | T.Texture>();
    let meshes = 0;
    hall.root.traverse(o => {
      if (!(o instanceof T.Mesh)) return;
      meshes++; resources.add(o.geometry);
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of list) {
        resources.add(m);
        if ('map' in m && m.map instanceof T.Texture) {
          resources.add(m.map);
          if (m instanceof T.MeshBasicMaterial) assert.equal(m.side, T.FrontSide, 'sign text must not mirror through the back');
        }
      }
      if (o instanceof T.InstancedMesh) assert.ok(o.count <= o.instanceMatrix.count);
    });
    assert.ok(meshes < 150, `unexpected unbatched detail: ${meshes} meshes`);
    const disposals = new Map<object, number>();
    for (const r of resources) r.addEventListener('dispose', () => disposals.set(r, (disposals.get(r) || 0) + 1));
    hall.dispose(); hall.dispose();
    assert.equal(parent.children.length, 0);
    assert.equal(hall.root.children.length, 0);
    for (const r of resources) assert.equal(disposals.get(r), 1, 'resource leaked or disposed twice');
  } finally {
    globalThis.document = previousDocument;
  }
});
