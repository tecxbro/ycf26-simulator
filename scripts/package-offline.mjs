import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const htmlPath = path.join(dist, 'index.html');
const output = path.resolve(process.env.OFFLINE_OUT ?? path.join(root, '..', 'yc-simulator-v16-offline.html'));
const mime = { '.avif':'image/avif','.gif':'image/gif','.glb':'model/gltf-binary','.ico':'image/x-icon','.jpeg':'image/jpeg','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2' };

async function files(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await files(full));
    else out.push(full);
  }
  return out;
}

function escapeRegExp(value) {
  const special = new Set(['.', '*', '+', '?', '^', '$', '(', ')', '|', '[', ']', '{', '}', '\\']);
  let escaped = '';
  for (const character of value) {
    if (special.has(character)) escaped += '\\';
    escaped += character;
  }
  return escaped;
}

const all = await files(dist);
let html = await readFile(htmlPath, 'utf8');
const assets = new Map();
for (const full of all) {
  if (full === htmlPath) continue;
  const relative = path.relative(dist, full).split(path.sep).join('/');
  const extension = path.extname(full).toLowerCase();
  if (extension === '.js' || extension === '.css') continue;
  const data = (await readFile(full)).toString('base64');
  assets.set('/' + relative, 'data:' + (mime[extension] ?? 'application/octet-stream') + ';base64,' + data);
}

const assetPattern = assets.size
  ? new RegExp([...assets.keys()].sort((a, b) => b.length - a.length).map(escapeRegExp).join('|'), 'g')
  : null;
const embedAssets = content => assetPattern ? content.replace(assetPattern, url => assets.get(url)) : content;

if (!assets.has('/icon.svg')) {
  html = html.replace(/<link\b(?=[^>]*\bhref=["\']\/icon\.svg["\'])[^>]*>/gi, '');
}
html = embedAssets(html);
for (const full of all.filter(file => file.endsWith('.css'))) {
  const relative = path.relative(dist, full).split(path.sep).join('/');
  const url = '/' + relative;
  const css = embedAssets(await readFile(full, 'utf8'));
  const tag = new RegExp('<link\\b(?=[^>]*\\bhref=["\']' + escapeRegExp(url) + '["\'])[^>]*>', 'gi');
  let replaced = 0;
  html = html.replace(tag, () => { replaced += 1; return '<style>' + css + '</style>'; });
  if (!replaced) throw new Error('Could not inline stylesheet: ' + relative);
}
for (const full of all.filter(file => file.endsWith('.js'))) {
  const relative = path.relative(dist, full).split(path.sep).join('/');
  const url = '/' + relative;
  let js = embedAssets(await readFile(full, 'utf8'));
  js = js.replace(/<\/script/gi, '<\\/script');
  const tag = new RegExp('<script\\b(?=[^>]*\\bsrc=["\']' + escapeRegExp(url) + '["\'])[^>]*>\\s*<\\/script>', 'gi');
  let replaced = 0;
  html = html.replace(tag, () => { replaced += 1; return '<script type="module">' + js + '</script>'; });
  if (!replaced) throw new Error('Could not inline JavaScript bundle: ' + relative);
}
const documentShell = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '<script></script>');
if (/<script\b[^>]*\bsrc=|<link\b[^>]*\bhref=["\']\/(?:assets|icon\.svg)/i.test(documentShell)) {
  throw new Error('Offline HTML still contains external local asset references');
}

await writeFile(output, html);
const checksum = createHash('sha256').update(html).digest('hex');
await writeFile(output + '.sha256', checksum + '  ' + path.basename(output) + '\n');
console.log('Offline HTML: ' + output + ' (' + Buffer.byteLength(html) + ' bytes)');
console.log('SHA-256: ' + checksum);
