import { test } from 'node:test';
import assert from 'node:assert/strict';
import { companies, collides, HALL_EXIT, HALL_SPAWN, movePosition } from '../src/data';
import { HALL_BOUNDS, HALL_LANDMARKS, HALL_STAGE, HALL_SCENERY_OBSTACLES } from '../src/hall-layout';

const positionedCompanies = companies.filter(c => typeof c.x === 'number' && typeof c.z === 'number') as Array<(typeof companies)[number] & { x: number; z: number }>;
const obstacles = [
  ...HALL_SCENERY_OBSTACLES,
  ...positionedCompanies.flatMap(c => [{ x: c.x, z: c.z, w: 6, d: 1.7 }, { x: c.x, z: c.z - 1.05, w: 6, d: .2 }]),
];

test('the enlarged hall leaves a continuous central aisle and both transition points clear', () => {
  assert.equal(HALL_BOUNDS.x, 23);
  assert.ok(HALL_BOUNDS.maxZ - HALL_BOUNDS.minZ > 60);
  for (let z = HALL_STAGE.z + 4; z <= 16; z += .25) assert.equal(collides(0, z, obstacles), false, `aisle blocked at ${z}`);
  for (const p of [HALL_SPAWN, HALL_EXIT]) assert.equal(collides(p.x, p.z, obstacles), false);
});

test('all positioned sample founder approaches, lounge, stage and cafe are walkable from the original spawn', () => {
  // Flood-fill the actual collision model rather than testing coordinates alone.
  const queue = [{ ...HALL_SPAWN }], visited = new Set<string>([`${HALL_SPAWN.x},${HALL_SPAWN.z}`]);
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = movePosition(p, dx, dz, obstacles, HALL_BOUNDS), key = `${n.x},${n.z}`;
      if (!visited.has(key)) { visited.add(key); queue.push(n); }
    }
  }
  for (const p of [HALL_EXIT, ...Object.values(HALL_LANDMARKS), ...positionedCompanies.map(c => ({ x: c.x, z: c.z + 3 }))]) {
    assert.equal(collides(p.x, p.z, obstacles), false, `target inside solid: ${JSON.stringify(p)}`);
    assert.ok(queue.some(q => Math.hypot(q.x - p.x, q.z - p.z) <= .75), `unreachable: ${JSON.stringify(p)}`);
  }
});

test('hall walls constrain movement and furniture blocks walking through solids', () => {
  assert.deepEqual(movePosition({ x: 0, z: HALL_BOUNDS.minZ }, 0, -10, [], HALL_BOUNDS), { x: 0, z: HALL_BOUNDS.minZ });
  assert.deepEqual(movePosition({ x: 23, z: 0 }, 4, 0, [], HALL_BOUNDS), { x: 23, z: 0 });
  assert.equal(collides(0, HALL_STAGE.z, obstacles), true);
  assert.equal(collides(-19, -27, obstacles), true);
});
