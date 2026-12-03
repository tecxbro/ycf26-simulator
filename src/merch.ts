import * as T from 'three';
import type { CompanyMerchDesign, DeskMerchOptions, FounderGarmentStyle, FounderMerchOptions } from './merch-types';

export type { CompanyMerchDesign, DeskMerchOptions, FounderGarmentStyle, FounderMerchOptions } from './merch-types';

export const FOUNDER_MERCH_BOUNDS = { width: 0.64, height: 0.78, depth: 0.34 } as const;

type OwnedResources = {
  geometries: Set<T.BufferGeometry>;
  materials: Set<T.Material>;
  artworkKeys: Set<string>;
  materialCache: Map<string, T.Material>;
};

type CachedArtwork = { texture: T.CanvasTexture; references: number };

type Palette = { base: string; accent: string; ink: string; style: FounderGarmentStyle };

const ownedResources = new WeakMap<T.Group, OwnedResources>();
const artworkCache = new Map<string, CachedArtwork>();
const companyPrintCache = new Map<string, CachedArtwork>();
const accentSwatches = ['#b96748', '#52786d', '#90744f', '#806b91'] as const;
const fabricSwatches = [
  '#f1ead8',
  '#d6c29b',
  '#b8c7b6',
  '#a65339',
  '#52786d',
  '#496985',
  '#805875',
  '#8f4e5d',
] as const;
const darkInk = '#20372e';
const lightInk = '#fff9ef';

export type MerchCacheStatsForTesting = Readonly<{ entries: number; textures: number; references: number }>;

export function getMerchCacheStatsForTesting(): MerchCacheStatsForTesting {
  let entries = 0;
  let references = 0;
  for (const cache of [artworkCache, companyPrintCache]) {
    entries += cache.size;
    for (const entry of cache.values()) references += entry.references;
  }
  return Object.freeze({ entries, textures: entries, references });
}

function hash(value: string): number {
  let result = 2166136261;
  for (const character of value) result = Math.imul(result ^ character.charCodeAt(0), 16777619);
  return result >>> 0;
}

function validColor(value?: string): string | null {
  const color = value?.trim();
  return color && /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(color) ? color : null;
}

function relativeLuminance(color: string): number {
  const channels = [1, 3, 5].map(offset => Number.parseInt(color.slice(offset, offset + 2), 16) / 255);
  const linear = channels.map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrastRatio(first: string, second: string): number {
  const [lighter, darker] = [relativeLuminance(first), relativeLuminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

function resolvePalette(companyId: string, color: string | undefined, style: FounderGarmentStyle): Palette {
  const base = fabricSwatches[hash(companyId) % fabricSwatches.length];
  const accent = validColor(color) ?? accentSwatches[hash(companyId) % accentSwatches.length];
  const ink = contrastRatio(base, lightInk) >= contrastRatio(base, darkInk) ? lightInk : darkInk;
  return { base, accent, ink, style };
}

function resolveStyle(companyId: string, style?: FounderGarmentStyle): FounderGarmentStyle {
  return style ?? (hash(companyId) % 2 ? 'hoodie' : 'tee');
}

export function resolveCompanyMerchDesign(
  companyId: string,
  color?: string,
  style?: FounderGarmentStyle,
): CompanyMerchDesign {
  const resolvedStyle = resolveStyle(companyId, style);
  const palette = resolvePalette(companyId, color, resolvedStyle);
  return Object.freeze({
    style: resolvedStyle,
    baseColor: palette.base,
    accentColor: palette.accent,
    inkColor: palette.ink,
  });
}

function createResources(): { group: T.Group; resources: OwnedResources } {
  const group = new T.Group();
  const resources: OwnedResources = {
    geometries: new Set(),
    materials: new Set(),
    artworkKeys: new Set(),
    materialCache: new Map(),
  };
  ownedResources.set(group, resources);
  return { group, resources };
}

function standardMaterial(resources: OwnedResources, color: string): T.MeshStandardMaterial {
  const key = `standard:${color}`;
  const cached = resources.materialCache.get(key);
  if (cached) return cached as T.MeshStandardMaterial;
  const material = new T.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0 });
  resources.materials.add(material);
  resources.materialCache.set(key, material);
  return material;
}

function artworkMaterial(resources: OwnedResources, texture: T.Texture): T.MeshBasicMaterial {
  const key = `artwork:${texture.uuid}`;
  const cached = resources.materialCache.get(key);
  if (cached) return cached as T.MeshBasicMaterial;
  const material = new T.MeshBasicMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.02,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
  });
  resources.materials.add(material);
  resources.materialCache.set(key, material);
  return material;
}

function box(
  parent: T.Object3D,
  resources: OwnedResources,
  size: [number, number, number],
  position: [number, number, number],
  color: string,
  part?: string,
): T.Mesh {
  const geometry = new T.BoxGeometry(...size);
  resources.geometries.add(geometry);
  const mesh = new T.Mesh(geometry, standardMaterial(resources, color));
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (part) mesh.userData.merchPart = part;
  parent.add(mesh);
  return mesh;
}

function plane(
  parent: T.Object3D,
  resources: OwnedResources,
  texture: T.Texture,
  size: [number, number],
  position: [number, number, number],
  part: string,
): T.Mesh {
  const geometry = new T.PlaneGeometry(...size);
  resources.geometries.add(geometry);
  const mesh = new T.Mesh(geometry, artworkMaterial(resources, texture));
  mesh.position.set(...position);
  mesh.userData.merchPart = part;
  parent.add(mesh);
  return mesh;
}

function companyLines(context: CanvasRenderingContext2D, companyName: string, maxWidth: number): string[] {
  const words = companyName.trim().replace(/\s+/g, ' ').toLocaleUpperCase().split(' ').filter(Boolean);
  if (!words.length) return ['BUILDERS'];
  const lines: string[] = [];
  for (const word of words) {
    const current = lines.at(-1);
    const next = current ? `${current} ${word}` : word;
    if (current && context.measureText(next).width > maxWidth && lines.length < 2) lines.push(word);
    else if (current) lines[lines.length - 1] = next;
    else lines.push(word);
  }
  return lines;
}

function drawTypography(context: CanvasRenderingContext2D, companyName: string, palette: Palette): void {
  context.clearRect(0, 0, 512, 256);
  context.strokeStyle = palette.accent;
  context.lineWidth = 7;
  context.strokeRect(28, 24, 456, 208);
  context.fillStyle = palette.accent;
  context.fillRect(48, 48, 10, 36);
  context.fillRect(48, 94, 10, 36);
  context.fillRect(48, 140, 10, 36);

  context.fillStyle = palette.ink;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '700 48px Arial, sans-serif';
  const lines = companyLines(context, companyName, 390);
  let fontSize = lines.length > 1 ? 48 : 62;
  context.font = `700 ${fontSize}px Arial, sans-serif`;
  while (fontSize > 26 && Math.max(...lines.map(line => context.measureText(line).width)) > 390) {
    fontSize -= 2;
    context.font = `700 ${fontSize}px Arial, sans-serif`;
  }
  const lineHeight = Math.min(58, fontSize + 4);
  const firstY = lines.length > 1 ? 111 - lineHeight / 2 : 111;
  lines.slice(0, 2).forEach((line, index) => context.fillText(line, 276, firstY + index * lineHeight, 390));
  context.fillStyle = palette.accent;
  context.fillRect(95, 185, 322, 3);
  context.fillStyle = palette.ink;
  context.font = '700 20px Arial, sans-serif';
  context.fillText('MADE TO BUILD', 276, 211, 280);
}

function companyShirtPrintLines(context: CanvasRenderingContext2D, companyName: string, maxWidth: number): string[] {
  const normalized = companyName.trim().replace(/\s+/g, ' ');
  if (!normalized) return [];
  if (context.measureText(normalized).width <= maxWidth) return [normalized];
  const words = normalized.split(' ');
  if (words.length < 2) return [normalized];

  let lines = [words[0], words.slice(1).join(' ')];
  let bestWidth = Math.max(...lines.map(line => context.measureText(line).width));
  for (let split = 2; split < words.length; split++) {
    const candidate = [words.slice(0, split).join(' '), words.slice(split).join(' ')];
    const candidateWidth = Math.max(...candidate.map(line => context.measureText(line).width));
    if (candidateWidth < bestWidth) {
      lines = candidate;
      bestWidth = candidateWidth;
    }
  }
  return lines;
}

function drawCompanyShirtPrint(context: CanvasRenderingContext2D, companyName: string, palette: Palette): void {
  context.clearRect(0, 0, 512, 256);
  const normalized = companyName.trim().replace(/\s+/g, ' ');
  if (!normalized) return;

  const maxWidth = 480;
  let fontSize = 112;
  let lines: string[] = [];
  while (fontSize >= 40) {
    context.font = `700 ${fontSize}px Arial, sans-serif`;
    lines = companyShirtPrintLines(context, normalized, maxWidth);
    const width = Math.max(...lines.map(line => context.measureText(line).width));
    const height = Math.ceil(fontSize * 1.05) * lines.length;
    if (width <= maxWidth && height <= 214) break;
    fontSize -= 2;
  }

  fontSize = Math.max(fontSize, 40);
  context.font = `700 ${fontSize}px Arial, sans-serif`;
  lines = companyShirtPrintLines(context, normalized, maxWidth);
  const lineHeight = Math.ceil(fontSize * 1.05);
  const blockHeight = lineHeight * lines.length;
  const firstY = (256 - blockHeight) / 2 + lineHeight / 2;
  context.fillStyle = palette.ink;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  lines.forEach((line, index) => context.fillText(line, 256, firstY + index * lineHeight, maxWidth));
  context.fillStyle = palette.accent;
  const lastLineCenter = firstY + (lines.length - 1) * lineHeight;
  const underlineY = Math.min(236, Math.ceil(lastLineCenter + fontSize / 2 + 8));
  context.fillRect(32, underlineY, 448, 8);
}

function acquireArtwork(
  resources: OwnedResources,
  companyId: string,
  companyName: string,
  palette: Palette,
): T.Texture | null {
  const key = artworkKey(companyId, companyName, palette);
  if (resources.artworkKeys.has(key)) return artworkCache.get(key)?.texture ?? null;
  const reference = acquireArtworkReference(companyId, companyName, palette);
  if (!reference) return null;
  resources.artworkKeys.add(reference.key);
  return reference.texture;
}

function artworkKey(companyId: string, companyName: string, palette: Palette): string {
  return JSON.stringify([companyId, companyName, palette.style, palette.base, palette.accent]);
}

function acquireArtworkReference(
  companyId: string,
  companyName: string,
  palette: Palette,
): { key: string; texture: T.CanvasTexture } | null {
  const key = artworkKey(companyId, companyName, palette);
  let entry = artworkCache.get(key);
  if (!entry) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const context = canvas.getContext('2d');
    if (!context) return null;
    drawTypography(context, companyName, palette);
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    entry = { texture, references: 0 };
    artworkCache.set(key, entry);
  }
  entry.references += 1;
  return { key, texture: entry.texture };
}

function releaseArtworkReference(key: string): void {
  const entry = artworkCache.get(key);
  if (!entry) return;
  entry.references -= 1;
  if (entry.references <= 0) {
    entry.texture.dispose();
    artworkCache.delete(key);
  }
}

function companyPrintKey(companyId: string, companyName: string, palette: Palette): string {
  return JSON.stringify(['shirt-print-v4', companyId, companyName, palette.style, palette.base, palette.accent, palette.ink]);
}

function acquireCompanyPrintReference(
  companyId: string,
  companyName: string,
  palette: Palette,
): { key: string; texture: T.CanvasTexture } | null {
  const key = companyPrintKey(companyId, companyName, palette);
  let entry = companyPrintCache.get(key);
  if (!entry) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const context = canvas.getContext('2d');
    if (!context) return null;
    drawCompanyShirtPrint(context, companyName, palette);
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    entry = { texture, references: 0 };
    companyPrintCache.set(key, entry);
  }
  entry.references += 1;
  return { key, texture: entry.texture };
}

function releaseCompanyPrintReference(key: string): void {
  const entry = companyPrintCache.get(key);
  if (!entry) return;
  entry.references -= 1;
  if (entry.references <= 0) {
    entry.texture.dispose();
    companyPrintCache.delete(key);
  }
}

function resolveArtwork(
  resources: OwnedResources,
  companyId: string,
  companyName: string,
  palette: Palette,
  printTexture?: T.Texture,
): T.Texture | null {
  return printTexture ?? acquireArtwork(resources, companyId, companyName, palette);
}

export interface CompanyMerchPrintLease {
  readonly texture: T.CanvasTexture;
  release(): void;
}

export function acquireCompanyMerchPrint(
  companyId: string,
  companyName: string,
  color?: string,
  style?: FounderGarmentStyle,
): CompanyMerchPrintLease | null {
  const design = resolveCompanyMerchDesign(companyId, color, style);
  const palette: Palette = {
    style: design.style,
    base: design.baseColor,
    accent: design.accentColor,
    ink: design.inkColor,
  };
  const reference = acquireCompanyPrintReference(companyId, companyName, palette);
  if (!reference) return null;
  let released = false;
  return Object.freeze({
    texture: reference.texture,
    release() {
      if (released) return;
      released = true;
      releaseCompanyPrintReference(reference.key);
    },
  });
}

function addLogoPatch(
  group: T.Group,
  resources: OwnedResources,
  logoTexture: T.Texture | undefined,
  position: [number, number, number],
): void {
  if (logoTexture) plane(group, resources, logoTexture, [0.082, 0.064], position, 'licensed-logo-texture');
}

function addFounderTee(
  group: T.Group,
  resources: OwnedResources,
  palette: Palette,
  print: T.Texture | null,
  logo?: T.Texture,
): void {
  box(group, resources, [0.48, 0.62, 0.28], [0, -0.015, 0], palette.base, 'tee-body');
  for (const x of [-0.245, 0.245]) {
    box(group, resources, [0.15, 0.35, 0.28], [x, 0.075, 0], palette.base, 'tee-sleeve');
    box(group, resources, [0.15, 0.035, 0.286], [x, -0.065, 0], palette.accent, 'tee-sleeve-tape');
  }
  const collarGeometry = new T.TorusGeometry(0.056, 0.009, 6, 16);
  resources.geometries.add(collarGeometry);
  const collar = new T.Mesh(collarGeometry, standardMaterial(resources, palette.accent));
  collar.position.set(0, 0.273, 0.144);
  collar.userData.merchPart = 'tee-collar';
  group.add(collar);
  if (print) plane(group, resources, print, [0.32, 0.15], [0, 0.025, 0.145], 'company-typography');
  addLogoPatch(group, resources, logo, [-0.13, 0.185, 0.147]);
}

function addFounderHoodie(
  group: T.Group,
  resources: OwnedResources,
  palette: Palette,
  print: T.Texture | null,
  logo?: T.Texture,
): void {
  box(group, resources, [0.5, 0.68, 0.3], [0, -0.01, 0], palette.base, 'hoodie-body');
  for (const x of [-0.25, 0.25]) {
    box(group, resources, [0.14, 0.42, 0.28], [x, 0.035, 0], palette.base, 'hoodie-sleeve');
    box(group, resources, [0.14, 0.065, 0.286], [x, -0.17, 0], palette.accent, 'hoodie-cuff');
  }
  const hoodGeometry = new T.SphereGeometry(0.15, 12, 8);
  resources.geometries.add(hoodGeometry);
  const hood = new T.Mesh(hoodGeometry, standardMaterial(resources, palette.base));
  hood.scale.set(1, 0.83, 0.65);
  hood.position.set(0, 0.247, -0.05);
  hood.castShadow = true;
  hood.userData.merchPart = 'hoodie-hood';
  group.add(hood);
  box(group, resources, [0.28, 0.12, 0.024], [0, -0.205, 0.162], palette.accent, 'hoodie-pocket');
  for (const x of [-0.045, 0.045]) {
    box(group, resources, [0.009, 0.105, 0.008], [x, 0.195, 0.155], palette.ink, 'hoodie-drawstring');
  }
  if (print) plane(group, resources, print, [0.31, 0.145], [0, 0.015, 0.153], 'company-typography');
  addLogoPatch(group, resources, logo, [-0.13, 0.19, 0.155]);
}

export function createFounderMerch(options: FounderMerchOptions): T.Group {
  const design = resolveCompanyMerchDesign(options.companyId, options.color, options.style);
  const style = design.style;
  const palette: Palette = {
    style,
    base: design.baseColor,
    accent: design.accentColor,
    ink: design.inkColor,
  };
  const { group, resources } = createResources();
  const print = resolveArtwork(resources, options.companyId, options.companyName, palette, options.printTexture);
  group.userData.merchKind = 'founder-garment';
  group.userData.companyId = options.companyId;
  group.userData.garmentStyle = style;
  group.userData.front = '+Z';
  if (style === 'hoodie') addFounderHoodie(group, resources, palette, print, options.logoTexture);
  else addFounderTee(group, resources, palette, print, options.logoTexture);
  return group;
}

function addFoldedApparel(
  parent: T.Object3D,
  resources: OwnedResources,
  palette: Palette,
  print: T.Texture | null,
  logo: T.Texture | undefined,
  x: number,
): void {
  const item = new T.Group();
  item.position.x = x;
  box(item, resources, [0.58, 0.12, 0.34], [0, 0.06, 0], palette.base, 'folded-tee');
  box(item, resources, [0.48, 0.045, 0.27], [0, 0.142, -0.015], palette.accent, 'folded-tee-fold');
  if (print) plane(item, resources, print, [0.36, 0.07], [0, 0.07, 0.172], 'folded-tee-typography');
  addLogoPatch(item, resources, logo, [-0.2, 0.07, 0.174]);
  parent.add(item);
}

function addTote(
  parent: T.Object3D,
  resources: OwnedResources,
  palette: Palette,
  print: T.Texture | null,
  logo: T.Texture | undefined,
  x: number,
): void {
  const item = new T.Group();
  item.position.x = x;
  box(item, resources, [0.4, 0.42, 0.08], [0, 0.22, 0], palette.base, 'tote-body');
  box(item, resources, [0.4, 0.025, 0.084], [0, 0.425, 0], palette.accent, 'tote-top-stitch');
  const handleGeometry = new T.TorusGeometry(0.105, 0.014, 6, 16, Math.PI);
  resources.geometries.add(handleGeometry);
  const handle = new T.Mesh(handleGeometry, standardMaterial(resources, palette.accent));
  handle.position.set(0, 0.43, 0);
  handle.userData.merchPart = 'tote-handle';
  item.add(handle);
  if (print) plane(item, resources, print, [0.26, 0.16], [0, 0.245, 0.042], 'tote-typography');
  addLogoPatch(item, resources, logo, [-0.13, 0.34, 0.043]);
  parent.add(item);
}

function addCap(
  parent: T.Object3D,
  resources: OwnedResources,
  palette: Palette,
  print: T.Texture | null,
  x: number,
): void {
  const item = new T.Group();
  item.position.x = x;
  const crownGeometry = new T.SphereGeometry(0.19, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  resources.geometries.add(crownGeometry);
  const crown = new T.Mesh(crownGeometry, standardMaterial(resources, palette.accent));
  crown.position.y = 0.07;
  crown.castShadow = true;
  crown.userData.merchPart = 'cap-crown';
  item.add(crown);
  const brimGeometry = new T.CylinderGeometry(0.19, 0.19, 0.025, 16);
  resources.geometries.add(brimGeometry);
  const brim = new T.Mesh(brimGeometry, standardMaterial(resources, palette.base));
  brim.position.set(0, 0.075, 0.055);
  brim.scale.set(1, 1, 0.72);
  brim.userData.merchPart = 'cap-brim';
  item.add(brim);
  if (print) plane(item, resources, print, [0.15, 0.06], [0, 0.14, 0.186], 'cap-typography');
  parent.add(item);
}

export function createDeskMerch(options: DeskMerchOptions): T.Group {
  if (!Number.isFinite(options.width) || !Number.isFinite(options.depth) || options.width <= 0 || options.depth <= 0) {
    throw new RangeError('Desk width and depth must be positive finite numbers.');
  }
  const style = resolveStyle(options.companyId);
  const palette = resolvePalette(options.companyId, options.color, style);
  const { group, resources } = createResources();
  const print = resolveArtwork(resources, options.companyId, options.companyName, palette, options.printTexture);
  const content = new T.Group();
  content.scale.setScalar(Math.min(1, options.width / 1.8, options.depth / 0.7));
  group.add(content);
  const compact = options.width < 2.5 || options.depth < 0.95;
  if (compact) {
    addFoldedApparel(content, resources, palette, print, options.logoTexture, -0.36);
    addTote(content, resources, palette, print, options.logoTexture, 0.36);
  } else {
    const spread = Math.min(1.65, options.width * 0.3);
    addFoldedApparel(content, resources, palette, print, options.logoTexture, -spread);
    addTote(content, resources, palette, print, options.logoTexture, 0);
    addCap(content, resources, palette, print, spread);
  }
  group.userData.merchKind = 'desk-display';
  group.userData.companyId = options.companyId;
  group.userData.front = '+Z';
  group.userData.tableSize = { width: options.width, depth: options.depth };
  return group;
}

export function disposeMerch(root: T.Object3D): void {
  const resources = ownedResources.get(root as T.Group);
  if (!resources) return;
  for (const geometry of resources.geometries) geometry.dispose();
  for (const material of resources.materials) material.dispose();
  for (const key of resources.artworkKeys) releaseArtworkReference(key);
  ownedResources.delete(root as T.Group);
}
