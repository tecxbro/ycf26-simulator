import assert from 'node:assert/strict';
import test from 'node:test';
import {
  founderPortraitPresentation,
  resolveFounderPortrait,
  type FounderPortraitIdentity,
} from '../src/founderPortrait';

const identity: FounderPortraitIdentity = {
  companyId: 'fixture-company',
  founderName: 'Fixture Founder',
  founderId: 'fixture-founder',
};

function validRecord(overrides: Record<string, unknown> = {}): any {
  const candidatePhotoUrl = 'https://images.example.test/founder.jpg';
  return {
    companyId: identity.companyId,
    founderId: identity.founderId,
    founderName: identity.founderName,
    identitySource: {
      companyProfileUrl: 'https://company.example.test/fixture',
      companyProfileHttpStatus: 200,
      founderProfileUrl: 'https://founder.example.test/fixture',
      founderProfileHttpStatus: 200,
    },
    portrait: {
      candidatePhotoUrl,
      assetPath: '/founder-portraits/fixture-founder.jpg',
      canDisplay: true,
      allowedUseVerified: true,
      permittedUseEvidenceUrl: 'https://permission.example.test/record',
      sourcePageUrl: 'https://founder.example.test/fixture',
      identityMatch: { confidenceLevel: 'high', imageContentVisuallyVerified: true },
      imageAssociationEvidence: {
        matchType: 'founder-profile-image-alt',
        imageAltText: 'Fixture Founder, Founder of Fixture Company',
      },
    },
    ...overrides,
  };
}

function artifact(records: unknown[]) {
  return { schemaVersion: 1, records };
}

test('synthetic permitted portrait resolves to its local asset', () => {
  const result = resolveFounderPortrait(artifact([validRecord()]), identity);
  assert.equal(result.status, 'available');
  if (result.status === 'available') {
    assert.equal(result.imageUrl, '/founder-portraits/fixture-founder.jpg');
    assert.equal(result.initials, 'FF');
  }
});

test('missing, ambiguous, or mismatched records use initials fallback', () => {
  assert.equal(resolveFounderPortrait(artifact([]), identity).status, 'unavailable');
  assert.equal(resolveFounderPortrait(artifact([validRecord(), validRecord()]), identity).status, 'unavailable');
  assert.equal(resolveFounderPortrait(artifact([validRecord({ founderName: 'Other Fixture' })]), identity).status, 'unavailable');
});

test('unverified permission, malformed URL, and unsafe asset path are rejected', () => {
  const noPermission = validRecord();
  noPermission.portrait.allowedUseVerified = false;
  assert.equal(resolveFounderPortrait(artifact([noPermission]), identity).status, 'unavailable');

  const invalidUrl = validRecord();
  invalidUrl.portrait.candidatePhotoUrl = 'not-a-url';
  assert.equal(resolveFounderPortrait(artifact([invalidUrl]), identity).status, 'unavailable');

  const unsafePath = validRecord();
  unsafePath.portrait.assetPath = '../../outside.png';
  assert.equal(resolveFounderPortrait(artifact([unsafePath]), identity).status, 'unavailable');
});

test('invalid identities and failed image loads retain safe initials', () => {
  assert.equal(resolveFounderPortrait(artifact([validRecord()]), { companyId: '', founderName: '' }).status, 'unavailable');
  const available = resolveFounderPortrait(artifact([validRecord()]), identity);
  assert.equal(founderPortraitPresentation(available).kind, 'image');
  if (available.status === 'available') {
    const fallback = founderPortraitPresentation(available, available.imageUrl);
    assert.equal(fallback.kind, 'initials');
    if (fallback.kind === 'initials') assert.equal(fallback.initials, 'FF');
  }
});

test('user-directed synthetic local assets require source and permission evidence', () => {
  const record = validRecord();
  record.portrait.displayInstruction = {
    kind: 'user-directed-display',
    scope: 'public-preview',
    sourceMessageId: 'synthetic-test',
    source: 'synthetic-test',
  };
  record.portrait.candidatePhotoUrl = `https://avatars.example.test/avatars/${'a'.repeat(40)}.jpg`;
  record.portrait.allowedUseVerified = false;
  record.portrait.permittedUseEvidenceUrl = null;
  record.identitySource.companyProfileUrl = 'https://www.ycombinator.com/companies/fixture-company';
  record.identitySource.founderProfileUrl = 'https://www.ycombinator.com/founders/fixture-founder';
  record.portrait.sourcePageUrl = record.identitySource.founderProfileUrl;
  record.portrait.identityMatch.faceMatchingPerformed = false;
  record.portrait.imageAssociationEvidence.sourcePageImageSrc = record.portrait.candidatePhotoUrl;
  const result = resolveFounderPortrait(artifact([record]), identity);
  assert.equal(result.status, 'available');
});
