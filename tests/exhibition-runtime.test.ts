import assert from 'node:assert/strict';
import test from 'node:test';
import { companyBooths, exhibitionLayouts, guideDestination } from '../src/exhibition-data';
import { RUNTIME_VENUES } from '../src/runtime-venues';

test('runtime venues and layouts remain available with an empty public roster', () => {
  assert.equal(companyBooths.size, 0);
  assert.ok(RUNTIME_VENUES.length > 0);
  for (const venue of RUNTIME_VENUES) {
    const layout = exhibitionLayouts.get(venue.id);
    assert.ok(layout, `${venue.id} retains a runtime layout`);
    assert.deepEqual(venue.movementBounds, layout?.movementBounds);
    assert.ok(guideDestination(venue.id, null));
  }
});

test('street guide falls back to the verified entrance route without company data', () => {
  assert.ok(guideDestination('street', null));
});
