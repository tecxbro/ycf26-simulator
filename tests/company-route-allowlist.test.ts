import assert from 'node:assert/strict';
import test from 'node:test';
import { companyBooths } from '../src/exhibition-data';
import companyWebsites from '../src/public-data/company-websites.json';

test('published website allowlist points only to indexed companies and HTTPS destinations', () => {
  assert.equal(companyBooths.size, 238);
  const websites = Object.entries(companyWebsites as Record<string, string>);
  assert.ok(websites.length > 0);
  for (const [companyId, website] of websites) {
    assert.ok(companyBooths.has(companyId));
    assert.equal(new URL(website).protocol, 'https:');
  }
});
