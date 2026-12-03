import assert from 'node:assert/strict';
import test from 'node:test';
import { companyBooths, exhibitionArtwork, exhibitionCompanies, searchExhibition } from '../src/exhibition-data';

test('public exhibition fallback exposes no private company or banner records', () => {
  assert.equal(companyBooths.size, 0);
  assert.deepEqual(exhibitionCompanies, []);
  assert.deepEqual(exhibitionArtwork, []);
  assert.deepEqual(searchExhibition(''), []);
  assert.deepEqual(searchExhibition('fixture'), []);
});
