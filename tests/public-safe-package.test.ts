import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('public package does not expose private/offline packagers or private data trees', () => {
  const manifest = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(manifest.scripts['package:source'], undefined);
  assert.equal(manifest.scripts['package:offline'], undefined);
  assert.equal(manifest.scripts['banners:import'], undefined);
  for (const excluded of ['private', 'sources', 'releases', 'artifacts', 'attachments']) {
    assert.equal(existsSync(path.join(root, excluded)), false);
  }
  assert.equal(existsSync(path.join(root, 'public/founder-portraits')), false);
  assert.equal(existsSync(path.join(root, 'public/exhibitor-art')), false);
  assert.match(readFileSync(path.join(root, '.gitignore'), 'utf8'), /(^|\n)dist\/?(\n|$)/);
});

test('only the two reviewed generated models are tracked as public binary assets', () => {
  const allowed = new Set([
    'fal/street-rosette.glb',
    'yc560/yc560-coffee-table-fitted-v01.glb',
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
