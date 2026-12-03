import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { createDogpatchStreet, STREET_ENTRANCES } from '../src/dogpatch-street';

test('The low 580 YC panel uses the official mark and stays left of the doorway approach', () => {
  const street = createDogpatchStreet({ textured: false, labels: false });
  const sign = street.group.getObjectByName('YC 580 low street sign');
  assert.ok(sign instanceof T.Group);
  sign.updateWorldMatrix(true, false);
  const center = sign.getWorldPosition(new T.Vector3());
  assert.equal(sign.userData.markAsset, '/assets/yc560/yc-logo-official.png');
  assert.equal(sign.userData.panelWidth, 1.4);
  assert.equal(sign.userData.panelHeight, .45);
  assert.equal(sign.userData.wordmark, 'Combinator');
  assert.ok(center.x + sign.userData.panelWidth / 2 < STREET_ENTRANCES.yc580.door.x - 1.55);
  assert.ok(Math.abs(center.z - STREET_ENTRANCES.yc580.door.z - .95) < .001);
  assert.ok(Math.abs(center.x - STREET_ENTRANCES.yc580.approach.x) > sign.userData.panelWidth / 2 + STREET_ENTRANCES.yc580.halfWidth);
  let markSurface = false;
  street.group.traverse(object => {
    if (!(object instanceof T.Mesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    if (materials.some(material => material.userData.surface === 'sign')) markSurface = true;
  });
  assert.ok(markSurface, 'official mark plane remains in the static street surfaces');
  street.dispose();
});
