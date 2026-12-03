import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { collides, companies, HALL_EXIT, HALL_SPAWN, movePosition, type Obstacle } from '../src/data';
import { createIronWorksCafe, type IronWorksCafeObstacle } from '../src/ironWorksCafe';

const hallBounds = { x: 23, minZ: -52, maxZ: 16 };
const positionedCompanies = companies.filter(company => typeof company.x === 'number' && typeof company.z === 'number') as Array<(typeof companies)[number] & { x: number; z: number }>;
const boothObstacles: Obstacle[] = positionedCompanies.flatMap(company => [
  { x: company.x, z: company.z, w: 6, d: 1.7 },
  { x: company.x, z: company.z - 1.05, w: 6, d: .2 },
]);
const planterObstacles: Obstacle[] = [-12, 12].flatMap(x => [11, -20].map(z => ({ x, z, w: 2.5, d: 2.2 })));
const columnObstacle: Obstacle = { x: 21.8, z: 4, w: .8, d: .8 };

function walkPath(points: Array<{ x: number; z: number }>, obstacles: Obstacle[], label: string) {
  for (let i = 1; i < points.length; i++) {
    const start = points[i - 1];
    const end = points[i];
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    assert.ok(dx === 0 || dz === 0, `${label} path segments must be axis-aligned`);
    const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / .1);
    let position = { ...start };
    for (let step = 1; step <= steps; step++) {
      const target = {
        x: start.x + dx * step / steps,
        z: start.z + dz * step / steps,
      };
      position = movePosition(position, target.x - position.x, target.z - position.z, obstacles, hallBounds);
      assert.ok(Math.abs(position.x - target.x) < 1e-8 && Math.abs(position.z - target.z) < 1e-8,
        `${label} blocked at (${position.x.toFixed(2)}, ${position.z.toFixed(2)})`);
    }
  }
}

function overlaps(a: IronWorksCafeObstacle, b: IronWorksCafeObstacle) {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.z - b.z) < (a.d + b.d) / 2;
}

test('café scene and collision bounds stay inside the reserved hall footprint', () => {
  const cafe = createIronWorksCafe();
  assert.equal(cafe.root.name, 'iron-works-cafe');
  assert.ok(cafe.obstacles.length >= 8);
  for (const obstacle of cafe.obstacles) {
    assert.ok(Number.isFinite(obstacle.x) && Number.isFinite(obstacle.z));
    assert.ok(obstacle.w > 0 && obstacle.d > 0);
    assert.ok(obstacle.x - obstacle.w / 2 >= 11.3 && obstacle.x + obstacle.w / 2 <= 23);
    assert.ok(obstacle.z - obstacle.d / 2 >= .1 && obstacle.z + obstacle.d / 2 <= 11.9);
    assert.equal(overlaps(obstacle, columnObstacle), false, 'the existing column base must remain clear');
  }

  const bounds = new THREE.Box3().setFromObject(cafe.root);
  assert.ok(bounds.min.x >= 11.3 && bounds.max.x <= 23);
  assert.ok(bounds.min.z >= .1 && bounds.max.z <= 11.9);
  assert.ok(bounds.max.y < 7.4, 'keep the gallery and fixed camera view clear');
  assert.ok(cafe.root.getObjectByName('service-countertop'));
  assert.ok(cafe.root.getObjectByName('jar-display-shelf'));
  assert.ok(cafe.root.getObjectByName('order-tablet-body'));
  assert.ok(!cafe.root.getObjectByName('cafe-floor'), 'the hall reflector remains the main floor');

  let broadFloorOrRoof = false;
  cafe.root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    assert.notEqual(object.geometry.type, 'PlaneGeometry');
    const meshBounds = new THREE.Box3().setFromObject(object);
    const size = meshBounds.getSize(new THREE.Vector3());
    if (size.x > 6 && size.z > 6 && size.y < .5) broadFloorOrRoof = true;
  });
  assert.equal(broadFloorOrRoof, false, 'do not cover the reflector or close the open overhead');
  cafe.dispose();
});

test('entry plaque stays beside the north pier and outside the counter sightline', () => {
  const cafe = createIronWorksCafe();
  const plaque = cafe.root.getObjectByName('entry-logo-plaque');

  assert.ok(plaque instanceof THREE.Mesh);
  assert.deepEqual(plaque.position.toArray(), [11.38, 3.55, 3.35]);
  assert.deepEqual(plaque.scale.toArray(), [.1, .74, .86]);
  assert.ok(plaque.position.x - plaque.scale.x / 2 > 11.3, 'keep the plaque inside the café wall line');
  assert.ok(plaque.position.z + plaque.scale.z / 2 < 4, 'keep the plaque outside the west entrance corridor');
  assert.ok(plaque.position.y + plaque.scale.y / 2 < 7.4, 'keep the plaque below the gallery clearance');
  assert.equal(cafe.obstacles.length, 12, 'the decorative plaque must not add a movement blocker');
  assert.deepEqual(cafe.interactions.find(interaction => interaction.id === 'order-tablet')?.approach, { x: 17.02, z: 6 });
  cafe.dispose();
});

test('low side sills and the tablet assembly maintain customer-facing geometry', () => {
  const cafe = createIronWorksCafe();
  const northWall = cafe.root.getObjectByName('north-plaster-wall');
  const southWall = cafe.root.getObjectByName('south-plaster-wall');
  const assembly = cafe.root.getObjectByName('order-tablet-assembly');
  const body = cafe.root.getObjectByName('order-tablet-body');
  const screen = cafe.root.getObjectByName('order-tablet-screen');

  assert.ok(northWall instanceof THREE.Mesh && southWall instanceof THREE.Mesh);
  assert.equal(northWall.scale.y, .55);
  assert.equal(southWall.scale.y, .55);
  assert.equal(northWall.position.y, .275);
  assert.equal(southWall.position.y, .275);
  assert.equal(cafe.root.getObjectByName('north-oak-rail')?.position.y, .63);
  assert.equal(cafe.root.getObjectByName('south-oak-rail')?.position.y, .63);
  for (const x of [13.2, 15.4, 19.6, 21.7]) {
    assert.equal(cafe.root.getObjectByName(`north-wall-rib-${x}`), undefined);
    assert.equal(cafe.root.getObjectByName(`south-wall-rib-${x}`), undefined);
  }

  assert.ok(assembly instanceof THREE.Group);
  assert.ok(body instanceof THREE.Mesh);
  assert.ok(screen instanceof THREE.Mesh);
  assert.deepEqual(assembly.position.toArray(), [17.59, 1.75, 6]);
  assert.deepEqual([assembly.rotation.x, assembly.rotation.y, assembly.rotation.z], [0, Math.PI / 4, -.42]);
  assert.equal(body.parent, assembly);
  assert.equal(screen.parent, assembly);
  assert.deepEqual(body.position.toArray(), [0, 0, 0]);
  assert.deepEqual(body.scale.toArray(), [.12, .72, .48]);
  assert.deepEqual(screen.position.toArray(), [-.072, 0, 0]);
  assert.deepEqual(screen.scale.toArray(), [.02, .6, .4]);
  assert.ok(screen.position.x + screen.scale.x / 2 < body.position.x - body.scale.x / 2,
    'screen face must sit in front of, not intersect, the housing');
  const faceNormal = new THREE.Vector3(-1, 0, 0).applyQuaternion(assembly.quaternion);
  assert.ok(faceNormal.x < -.5 && faceNormal.y > .2 && faceNormal.z > .5,
    'rigid tablet assembly must face west, south, and upward');
  assert.deepEqual(cafe.root.getObjectByName('order-tablet-stand')?.position.toArray(), [17.62, 1.4, 6]);
  for (const name of [
    'order-tablet-ui-header',
    'order-tablet-ui-item-1',
    'order-tablet-ui-item-2',
    'order-tablet-ui-item-3',
    'order-tablet-ui-action',
  ]) {
    const bar = cafe.root.getObjectByName(name);
    assert.ok(bar instanceof THREE.Mesh, `missing procedural display element ${name}`);
    assert.equal(bar.parent, assembly);
    assert.ok(bar.position.x < screen.position.x, `${name} must sit on the display face`);
  }
  const screenMaterial = (screen as THREE.Mesh).material as THREE.MeshStandardMaterial;
  const header = cafe.root.getObjectByName('order-tablet-ui-header');
  assert.ok(header instanceof THREE.Mesh);
  const headerMaterial = header.material as THREE.MeshStandardMaterial;
  assert.equal(screenMaterial.color.getHexString(), '172025');
  assert.notEqual(headerMaterial.color.getHexString(), screenMaterial.color.getHexString());
  assert.equal(body.userData.interactionId, 'order-tablet');
  assert.deepEqual(cafe.obstacles, [
    { x: 17.5, z: .34, w: 10.2, d: .32 },
    { x: 17.5, z: 11.66, w: 10.2, d: .32 },
    { x: 22.72, z: 1.78, w: .34, d: 3.05 },
    { x: 22.72, z: 8.55, w: .34, d: 6.35 },
    { x: 11.55, z: 3.35, w: .3, d: .26 },
    { x: 11.55, z: 8.65, w: .3, d: .26 },
    { x: 13.08, z: 2.7, w: 1.42, d: 1.18 },
    { x: 14.8, z: 2.7, w: .58, d: .68 },
    { x: 13.08, z: 9.3, w: 1.42, d: 1.18 },
    { x: 14.8, z: 9.3, w: .58, d: .68 },
    { x: 18.48, z: 6, w: 1.46, d: 5.42 },
    { x: 22.52, z: 6.55, w: .28, d: 4.62 },
  ], 'art changes must not alter café movement blockers');
  assert.deepEqual(cafe.interactions.map(({ id, position, approach }) => ({ id, position, approach })), [
    { id: 'order-tablet', position: { x: 17.59, z: 6 }, approach: { x: 17.02, z: 6 } },
    { id: 'seat-north', position: { x: 14.8, z: 2.7 }, approach: { x: 15.58, z: 2.7 } },
    { id: 'seat-south', position: { x: 14.8, z: 9.3 }, approach: { x: 15.58, z: 9.3 } },
  ], 'art changes must not alter interaction objects or approaches');
  cafe.dispose();
});

test('west entry, customer approach, both seats, and Mnemonic approach are walkable', () => {
  const cafe = createIronWorksCafe();
  const obstacles = [
    ...cafe.obstacles,
    ...boothObstacles,
    ...planterObstacles,
    columnObstacle,
  ];

  for (let z = 4; z <= 8; z += .1) {
    assert.equal(collides(11.55, Number(z.toFixed(1)), cafe.obstacles), false, `doorway pinched at z=${z.toFixed(1)}`);
  }
  for (let x = 9.3; x <= 11.3; x += .1) {
    for (let z = 4; z <= 8; z += .1) {
      assert.equal(collides(Number(x.toFixed(1)), Number(z.toFixed(1)), cafe.obstacles), false, 'placement-only approach corridor must remain free');
    }
  }
  assert.ok(cafe.interactions.some(interaction => interaction.id === 'order-tablet' && interaction.approach.x === 17.02));
  assert.deepEqual(cafe.interactions.filter(interaction => interaction.kind === 'seating').map(({ position, approach }) => [position, approach]), [
    [{ x: 14.8, z: 2.7 }, { x: 15.58, z: 2.7 }],
    [{ x: 14.8, z: 9.3 }, { x: 15.58, z: 9.3 }],
  ]);

  walkPath([
    HALL_SPAWN,
    { x: 10, z: 11 },
    { x: 10, z: 6 },
    { x: 16, z: 6 },
    { x: 17.02, z: 6 },
  ], obstacles, 'spawn to café order tablet');
  walkPath([
    { x: 16, z: 6 },
    { x: 15.58, z: 6 },
    { x: 15.58, z: 4 },
    { x: 15.58, z: 2.7 },
  ], obstacles, 'north seating');
  walkPath([
    { x: 16, z: 6 },
    { x: 15.58, z: 6 },
    { x: 15.58, z: 8 },
    { x: 15.58, z: 9.3 },
  ], obstacles, 'south seating');
  walkPath([
    { x: 16, z: 6 },
    { x: 11.3, z: 6 },
    { x: 6, z: 6 },
    { x: 6, z: 3.5 },
  ], obstacles, 'café return to Mnemonic approach');
  walkPath([
    { x: 11.3, z: 6 },
    { x: 9, z: 6 },
    { x: 9, z: 13 },
    HALL_EXIT,
  ], obstacles, 'café doorway to hall exit approach');
  cafe.dispose();
});

test('tablet and seats expose additive interaction metadata and dispose owned GPU resources once', () => {
  const cafe = createIronWorksCafe();
  assert.deepEqual(cafe.interactions.map(({ id, kind }) => [id, kind]), [
    ['order-tablet', 'ordering'],
    ['seat-north', 'seating'],
    ['seat-south', 'seating'],
  ]);
  for (const interaction of cafe.interactions) {
    const name = interaction.id === 'seat-north' ? 'north-chair-cushion'
      : interaction.id === 'seat-south' ? 'south-chair-cushion'
        : 'order-tablet-body';
    assert.equal(cafe.root.getObjectByName(name)?.userData.interactionId, interaction.id);
  }

  const parent = new THREE.Group();
  parent.add(cafe.root);
  const resources = new Set<THREE.BufferGeometry | THREE.Material | THREE.Texture>();
  cafe.root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    resources.add(object.geometry);
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      resources.add(material);
      const map = (material as THREE.Material & { map?: THREE.Texture | null }).map;
      if (map) resources.add(map);
    }
  });

  const disposalCounts = new Map<object, number>();
  for (const resource of resources) {
    resource.addEventListener('dispose', () => disposalCounts.set(resource, (disposalCounts.get(resource) || 0) + 1));
  }
  cafe.dispose();
  cafe.dispose();
  assert.equal(cafe.root.parent, null);
  assert.equal(cafe.root.children.length, 0);
  assert.equal(parent.children.length, 0);
  for (const resource of resources) assert.equal(disposalCounts.get(resource), 1, 'resource leaked or disposed more than once');
});
