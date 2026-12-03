import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('public package exposes only its sanitized offline packager, not private tools or data trees', () => {
  const manifest = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(manifest.scripts['package:source'], undefined);
  assert.equal(manifest.scripts['package:offline'], 'node scripts/package-offline.mjs');
  assert.equal(manifest.scripts['banners:import'], undefined);
  assert.equal(existsSync(path.join(root, 'scripts/package-offline.mjs')), true);
  for (const excluded of ['private', 'sources', 'releases', 'artifacts', 'attachments']) {
    assert.equal(existsSync(path.join(root, excluded)), false);
  }
  assert.ok(readdirSync(path.join(root, 'public/founder-portraits')).length > 0);
  assert.ok(readdirSync(path.join(root, 'public/exhibitor-art')).length > 0);
  assert.equal(existsSync(path.join(root, 'public/project-assets-manifest.json')), true);
  assert.match(readFileSync(path.join(root, '.gitignore'), 'utf8'), /(^|\n)dist\/?(\n|$)/);
});

test('only the approved public assets are tracked under public/assets', () => {
  const allowed = new Set([
    'fal/street-rosette.glb',
    'station/tbpn-logo.svg',
    'yc560/cafe-coffee-machine-portable.glb',
    'yc560/cafe-tray-return-portable.glb',
    'yc560/yc-logo-official.ico',
    'yc560/yc-logo-official.png',
    'yc560/yc560-coffee-table-fitted-v01.glb',
    'yc560/yc560-lounge-sofa-fitted-v01.glb',
    'yc580/white580-successor-doorway-open-v01.glb',
  ]);
  const assets = path.join(root, 'public/assets');
  const files: string[] = [];
  const walk = (dir: string, prefix = ''): void => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(path.join(dir, entry.name), rel);
      else files.push(rel);
    }
  };
  walk(assets);
  assert.deepEqual(new Set(files), allowed);
});
