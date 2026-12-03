import assert from 'node:assert/strict';
import test from 'node:test';
import { buildFounderCompanies, type FounderResearch } from '../src/founder-research';
import type { Company } from '../src/data';

const existing: Company[] = [{
  id: 'fixture-company',
  name: 'Fixture Company',
  summary: 'Synthetic test fixture',
  source: 'https://example.test/company',
  checked: '2026-01-01',
  founders: [{
    id: 'stable-founder-id',
    name: 'Fixture Founder',
    role: 'Founder',
    sourceFounderKey: 'founder-one',
  }],
}];

const research: FounderResearch = {
  manifestSha256: '0'.repeat(64),
  generatedAtUtc: '2026-01-02T00:00:00Z',
  companyGaps: [],
  companies: [{
    companyId: 'fixture-company',
    name: 'Fixture Company',
    profileUrl: 'https://example.test/company',
    founders: [{
      sourceId: 'source-founder-one',
      key: 'founder-one',
      name: 'Fixture Founder',
      role: 'Founder',
      sourceUrl: 'https://example.test/founder',
      keyType: 'profile',
    }],
  }],
};

test('research merge preserves a synthetic stable founder identifier', () => {
  const [company] = buildFounderCompanies(existing, research);
  assert.equal(company?.id, 'fixture-company');
  assert.equal(company?.founders[0]?.id, 'stable-founder-id');
  assert.equal(company?.founders[0]?.founderId, 'source-founder-one');
});

test('research merge rejects duplicate companies and invalid profile URLs', () => {
  assert.throws(() => buildFounderCompanies(existing, { ...research, companies: [...research.companies, research.companies[0]!] }), /Duplicate researched company/);
  const invalid = structuredClone(research);
  invalid.companies[0]!.founders[0]!.sourceUrl = 'not-a-url';
  assert.throws(() => buildFounderCompanies(existing, invalid), /Invalid researched identity/);
});
