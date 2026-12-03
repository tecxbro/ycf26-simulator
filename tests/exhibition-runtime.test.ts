import assert from 'node:assert/strict';
import test from 'node:test';
import { companyBooths, exhibitionLayouts, guideDestination } from '../src/exhibition-data';
import { RUNTIME_VENUES } from '../src/runtime-venues';

test('runtime venues and layouts retain the published company placements', () => {
  assert.equal(companyBooths.size, 238);
  assert.ok(RUNTIME_VENUES.length > 0);
  for (const venue of RUNTIME_VENUES) {
    const layout = exhibitionLayouts.get(venue.id);
    assert.ok(layout, `${venue.id} retains a runtime layout`);
    assert.deepEqual(venue.movementBounds, layout?.movementBounds);
    assert.ok(guideDestination(venue.id, null));
  }
  for (const booth of companyBooths.values()) {
    assert.equal(exhibitionLayouts.get(booth.venueId)?.byCompanyId.get(booth.companyId), booth);
  }
});

test('street guide falls back to the verified entrance route without company data', () => {
  assert.ok(guideDestination('street', null));
});
