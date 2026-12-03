import assert from 'node:assert/strict';
import test from 'node:test';
import { companyBooths } from '../src/exhibition-data';
import companyWebsites from '../src/public-data/company-websites.json';

test('public website allowlist and company booth index are intentionally empty', () => {
  assert.deepEqual(companyWebsites, {});
  assert.equal(companyBooths.size, 0);
});
