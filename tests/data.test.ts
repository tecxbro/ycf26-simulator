import assert from 'node:assert/strict';
import test from 'node:test';
import { collides, companies, HALL_EXIT, movePosition, searchCompanies, STREET_DOOR, STREET_SPAWN } from '../src/data';

test('public directory uses an empty data fallback without changing navigation geometry', () => {
  assert.deepEqual(companies, []);
  assert.deepEqual(searchCompanies('fixture'), []);
  assert.deepEqual(STREET_SPAWN, { x: 14, z: -7 });
  assert.deepEqual(STREET_DOOR, { x: 15, z: 8.4 });
  assert.deepEqual(HALL_EXIT, { x: 0, z: 13 });
});

test('movement remains bounded and collision-aware without roster data', () => {
  const obstacles = [{ x: 1, z: 0, w: 1, d: 1 }];
  assert.equal(collides(1, 0, obstacles), true);
  assert.equal(collides(-1, 0, obstacles), false);
  assert.deepEqual(movePosition({ x: 0, z: 0 }, 5, 0, obstacles, { x: 3, minZ: -2, maxZ: 2 }), { x: 0, z: 0 });
  assert.deepEqual(movePosition({ x: 0, z: 0 }, 9, 5, [], { x: 3, minZ: -2, maxZ: 2 }), { x: 3, z: 2 });
});
