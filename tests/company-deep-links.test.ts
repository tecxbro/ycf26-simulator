import assert from 'node:assert/strict';
import test from 'node:test';
import { companyIdFromLocation } from '../src/company-deep-links';
import { companyBooths } from '../src/exhibition-data';

const syntheticCompanies = new Map<string, unknown>([['fixture-company', {}]]);

test('allowlisted one-segment, query, and hash company routes resolve', () => {
  assert.equal(companyIdFromLocation({ pathname: '/fixture-company', search: '', hash: '' }, syntheticCompanies), 'fixture-company');
  assert.equal(companyIdFromLocation({ pathname: '/', search: '?company=fixture-company', hash: '' }, syntheticCompanies), 'fixture-company');
  assert.equal(companyIdFromLocation({ pathname: '/', search: '', hash: '#/fixture-company' }, syntheticCompanies), 'fixture-company');
  assert.equal(companyIdFromLocation({ pathname: '/', search: '', hash: '#company=fixture-company' }, syntheticCompanies), 'fixture-company');
});

test('unknown, malformed, and multi-segment routes fall back while published routes resolve', () => {
  const publishedCompanyId = companyBooths.keys().next().value;
  assert.ok(publishedCompanyId);
  assert.equal(companyIdFromLocation({ pathname: `/${publishedCompanyId}`, search: '', hash: '' }, companyBooths), publishedCompanyId);
  assert.equal(companyIdFromLocation({ pathname: '/', search: `?company=${publishedCompanyId}`, hash: '' }, companyBooths), publishedCompanyId);
  assert.equal(companyIdFromLocation({ pathname: '/', search: '', hash: `#/${publishedCompanyId}` }, companyBooths), publishedCompanyId);
  assert.equal(companyIdFromLocation({ pathname: '/unknown-company', search: '', hash: '' }, syntheticCompanies), null);
  assert.equal(companyIdFromLocation({ pathname: '/fixture-company/extra', search: '', hash: '' }, syntheticCompanies), null);
  assert.equal(companyIdFromLocation({ pathname: '/%E0%A4%A', search: '', hash: '' }, syntheticCompanies), null);
  assert.equal(companyIdFromLocation({ pathname: '/unknown-company', search: '', hash: '' }, companyBooths), null);
});
