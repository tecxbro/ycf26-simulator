import assert from 'node:assert/strict';
import test from 'node:test';
import { findNearbyStreetFoodStand, resolveStreetFoodAction, STREET_FOOD_STANDS } from '../src/streetFoodActions';
import { FOOD_TRUCKS, PEDESTRIANS, STREET_LIFE_OBSTACLES } from '../src/streetLifeData';

test('exposes reachable Devin Dash anchors on the service side of both street stands', () => {
  assert.deepEqual(STREET_FOOD_STANDS.map((stand) => stand.actionId), [
    'street-food:little-tortilla',
    'street-food:steam-window',
  ]);

  for (const stand of STREET_FOOD_STANDS) {
    const truck = FOOD_TRUCKS.find((candidate) => candidate.id === stand.id)!;
    const blocker = STREET_LIFE_OBSTACLES.find((candidate) => candidate.x === truck.x && candidate.z === truck.z)!;
    const outsideBlocker = Math.hypot(
      Math.max(Math.abs(stand.position.x - blocker.x) - blocker.w / 2, 0),
      Math.max(Math.abs(stand.position.z - blocker.z) - blocker.d / 2, 0),
    );

    assert.ok(stand.position.z > truck.z, `${stand.id} interaction stays on the +Z service side`);
    assert.ok(outsideBlocker > 0.5, `${stand.id} interaction stays clear of its truck blocker`);
    assert.equal(findNearbyStreetFoodStand(stand.position)?.id, stand.id);
    assert.equal(findNearbyStreetFoodStand({ x: stand.position.x + stand.radius + 0.01, z: stand.position.z }), undefined);
  }

  const queue = PEDESTRIANS.filter((person) => person.id.startsWith('taco-friend-') || person.id === 'dumpling-friend');
  for (const stand of STREET_FOOD_STANDS) {
    for (const person of queue) {
      assert.ok(Math.hypot(stand.position.x - person.x, stand.position.z - person.z) > stand.radius + 0.5);
    }
  }
});

test('opens stand-specific menus without enabling orders', () => {
  const tortilla = resolveStreetFoodAction('street-food:little-tortilla');
  assert.equal(tortilla.kind, 'street-food-menu');
  if (tortilla.kind === 'street-food-menu') {
    assert.equal(tortilla.standName, 'LITTLE TORTILLA');
    assert.equal(tortilla.externalOrder, false);
    assert.deepEqual(tortilla.options.map((option) => option.id), ['three-tacos', 'agua-fresca']);
  }

  const steam = resolveStreetFoodAction('steam-window');
  assert.equal(steam.kind, 'street-food-menu');
  if (steam.kind === 'street-food-menu') {
    assert.equal(steam.externalOrder, false);
    assert.deepEqual(steam.options.map((option) => option.id), ['dumplings', 'noodles']);
  }
});

test('adds valid selections to a local tray without sending orders', () => {
  const result = resolveStreetFoodAction('little-tortilla', 'agua-fresca');
  assert.equal(result.kind, 'street-food-selection');
  if (result.kind === 'street-food-selection') {
    assert.equal(result.externalOrder, false);
    assert.equal(result.selection.label, 'Agua fresca');
    assert.equal(result.message, 'Agua fresca added to your tray.');
  }
  assert.deepEqual(resolveStreetFoodAction('little-tortilla', 'checkout'), { kind: 'street-food-invalid-selection' });
  assert.deepEqual(resolveStreetFoodAction('not-a-stand'), { kind: 'street-food-unknown-action' });
});
