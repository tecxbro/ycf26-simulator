import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { companyBooths, exhibitionArtwork, exhibitionCompanies, searchExhibition } from '../src/exhibition-data';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('published exhibition roster maps companies to local booth artwork', () => {
  assert.equal(companyBooths.size, 238);
  assert.equal(exhibitionCompanies.length, companyBooths.size);
  assert.ok(exhibitionArtwork.length > 0);
  assert.deepEqual(searchExhibition(''), exhibitionCompanies);

  const firstCompany = exhibitionCompanies[0];
  assert.ok(firstCompany);
  assert.ok(searchExhibition(firstCompany.name).some(company => company.id === firstCompany.id));

  for (const artwork of exhibitionArtwork) {
    assert.ok(companyBooths.has(artwork.companyId));
    assert.ok(artwork.posterWorldUrl);
    assert.match(artwork.posterWorldUrl, /^\/(?:exhibitor-art|project-assets)\//);
    assert.ok(existsSync(path.join(root, 'public', artwork.posterWorldUrl.slice(1))));
  }
});
