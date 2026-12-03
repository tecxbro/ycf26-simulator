import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { founderPortraitPresentation, resolveFounderPortrait } from '../src/founderPortrait.ts';
import { isSupportedEmbeddedRasterImage, localArtworkAssetUrl } from '../src/local-raster-asset.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const artifactPath = process.env.OFFLINE_HTML;
if (!artifactPath) throw new Error('Set OFFLINE_HTML to the packaged HTML path');

const artifact = await readFile(artifactPath);
const checksum = createHash('sha256').update(artifact).digest('hex');
const checksumFile = (await readFile(artifactPath + '.sha256', 'utf8')).trim().split(/\s+/)[0];
assert.equal(checksum, checksumFile, 'artifact checksum must match its sidecar');

const portraits = JSON.parse(await readFile(path.join(root, 'src/public-data/founder-portraits.json'), 'utf8'));
const sourceRecord = portraits.records.find(record => record.portrait?.assetPath);
assert.ok(sourceRecord, 'public portrait source has a local asset');

function extractAssetUri(field, sourcePath) {
  const relative = sourcePath.replace(/^\//, '');
  const bytes = readFile(path.join(root, 'public', relative));
  return bytes.then(content => {
    const extension = path.extname(relative).toLowerCase();
    const mediaType = extension === '.jpg' || extension === '.jpeg' ? 'jpeg' : extension.slice(1);
    assert.ok(['jpeg', 'png', 'webp'].includes(mediaType), 'asset MIME must be an allowed raster type');
    const expected = Buffer.from('data:image/' + mediaType + ';base64,' + content.toString('base64'));
    const marker = Buffer.from(field);
    const dataPrefix = Buffer.from('data:image/');
    let position = 0;
    while ((position = artifact.indexOf(marker, position)) >= 0) {
      const start = artifact.indexOf(dataPrefix, position);
      if (start < 0 || start - position > 80) {
        position += marker.length;
        continue;
      }
      const doubleQuote = artifact.indexOf(0x22, start);
      const singleQuote = artifact.indexOf(0x27, start);
      const end = [doubleQuote, singleQuote].filter(index => index >= 0).sort((a, b) => a - b)[0];
      if (end >= 0 && artifact.subarray(start, end).equals(expected)) return artifact.subarray(start, end).toString('ascii');
      position += marker.length;
    }
    return undefined;
  });
}

const extracted = await extractAssetUri('assetPath', sourceRecord.portrait.assetPath);
assert.ok(extracted, 'exact packaged portrait assetPath contains the expected embedded bytes');

function resolveWith(assetPath, changes = {}) {
  const portrait = { ...sourceRecord.portrait, ...(changes.portrait ?? {}), assetPath };
  const record = {
    ...sourceRecord,
    ...changes,
    portrait,
  };
  return resolveFounderPortrait(
    { schemaVersion: 1, records: [record] },
    { companyId: sourceRecord.companyId, founderName: sourceRecord.founderName },
  );
}

const valid = resolveWith(extracted);
assert.equal(valid.status, 'available', 'authorized embedded raster resolves');
assert.equal(valid.imageUrl, extracted, 'resolved image is the exact embedded URI');
assert.equal(founderPortraitPresentation(valid).kind, 'image', 'valid image does not fall back to initials');

const missing = resolveWith(undefined);
assert.equal(missing.status, 'unavailable', 'missing local image is unavailable');
assert.equal(founderPortraitPresentation(missing).kind, 'initials', 'fallback is used for a missing image');

for (const unsupported of [
  'data:image/svg+xml;base64,PHN2Zz4=',
  'data:image/jpeg;base64,not-base64!',
]) {
  const result = resolveWith(unsupported);
  assert.equal(result.status, 'unavailable', 'unsupported embedded data is rejected');
  assert.equal(founderPortraitPresentation(result).kind, 'initials', 'unsupported image falls back safely');
}

const unauthorized = resolveWith(extracted, {
  portrait: { ...sourceRecord.portrait, permissionBasis: 'unverified' },
});
assert.equal(unauthorized.status, 'unavailable', 'embedded image still requires owner authorization');
assert.equal(founderPortraitPresentation(unauthorized).kind, 'initials', 'unauthorized image uses fallback');

const wrongIdentity = resolveFounderPortrait(
  { schemaVersion: 1, records: [{ ...sourceRecord, portrait: { ...sourceRecord.portrait, assetPath: extracted }, identitySource: { ...sourceRecord.identitySource, companyProfileUrl: 'https://example.invalid/companies/test' } }] },
  { companyId: sourceRecord.companyId, founderName: sourceRecord.founderName },
);
assert.equal(wrongIdentity.status, 'unavailable', 'embedded image still requires official identity sources');

const artwork = JSON.parse(await readFile(path.join(root, 'src/public-data/exhibition-artwork.json'), 'utf8'));
const banner = artwork.records.find(record => record.kind === 'company-logo' && record.posterWorldUrl);
const panel = artwork.records.find(record => record.kind === 'company-page' && record.posterWorldUrl);
assert.ok(banner && panel, 'public artwork includes a banner and hardware panel');
const embeddedBanner = await extractAssetUri('posterWorldUrl', banner.posterWorldUrl);
const embeddedPanel = await extractAssetUri('posterWorldUrl', panel.posterWorldUrl);
assert.ok(embeddedBanner && embeddedPanel, 'exact packaged artwork fields contain expected image bytes');
assert.equal(localArtworkAssetUrl(embeddedBanner), embeddedBanner, 'embedded banner URL resolves');
assert.equal(localArtworkAssetUrl(embeddedPanel), embeddedPanel, 'embedded panel URL resolves');
assert.equal(localArtworkAssetUrl(extracted), extracted, 'embedded JPEG raster is accepted for artwork assets');
for (const type of ['jpeg', 'png', 'webp']) {
  assert.ok(isSupportedEmbeddedRasterImage('data:image/' + type + ';base64,AAAA'), type + ' data URI is supported');
}
assert.equal(localArtworkAssetUrl(undefined), undefined, 'missing artwork URL selects renderer fallback');
for (const unsupported of ['https://example.invalid/art.png', 'javascript:alert(1)', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:image/jpeg;base64,AA=']) {
  assert.equal(localArtworkAssetUrl(unsupported), undefined, 'unsupported artwork URL is rejected');
}

console.log('Offline asset assertions passed for ' + artifactPath);
console.log('SHA-256: ' + checksum + '; portrait, banner, and panel resolve; missing, malformed, SVG, and unauthorized assets are rejected.');
