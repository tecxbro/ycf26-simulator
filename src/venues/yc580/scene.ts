import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { YC580_HOTSPOTS } from './actions';
import { YC580_UPSTAIRS_LAYOUT, YC580_VENUE } from './venue';
import type { Point2, VenueObstacle } from './types';

const GLYPHS: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'], B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'], D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'], F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'], H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'], J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'], L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'], N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'], P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'], R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'], T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'], V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'], X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'], Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'], '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'], '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'], '5': ['11111', '10000', '10000', '11110', '00001', '00001', '11110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'], '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'], '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'], '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'], ':': ['00000', '00100', '00100', '00000', '00100', '00100', '00000'],
};

const STEP_COUNT = 16;
const STEP_WIDTH = 2.9;
const ROOM_FLOOR_TOP = YC580_VENUE.surface.upperY;
const OFFICIAL_YC_LOGO_PATH = '/assets/yc560/yc-logo-official.png';

function disposeLoadedAsset(root: T.Object3D): void {
  const assetGeometries = new Set<T.BufferGeometry>();
  const assetMaterials = new Set<T.Material>();
  const assetTextures = new Set<T.Texture>();
  root.traverse((object) => {
    if (!(object instanceof T.Mesh)) return;
    assetGeometries.add(object.geometry);
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      assetMaterials.add(material);
      for (const value of Object.values(material)) if (value instanceof T.Texture) assetTextures.add(value);
    }
  });
  assetTextures.forEach((texture) => {
    const image = texture.image as { close?: () => void } | null;
    texture.dispose();
    image?.close?.();
  });
  assetGeometries.forEach((geometry) => geometry.dispose());
  assetMaterials.forEach((material) => material.dispose());
}

export type YC580Interior = {
  scene: T.Group;
  obstacles: VenueObstacle[];
  assetsReady: Promise<void>;
  dispose: () => void;
};

export function floorHeightAt(x: number, z: number): number | null {
  const { lowerY, upperY, stairBottomZ, stairTopZ, stairHalfWidth } = YC580_VENUE.surface;
  const bounds = YC580_VENUE.movementBounds;
  if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) return null;
  const contains = (area: { minX: number; maxX: number; minZ: number; maxZ: number }) =>
    x >= area.minX && x <= area.maxX && z >= area.minZ && z <= area.maxZ;
  if (contains(YC580_UPSTAIRS_LAYOUT.walkableZones[0].bounds) || (z >= stairBottomZ && Math.abs(x) <= 2.3)) return lowerY;
  if (z > stairTopZ && z < stairBottomZ && Math.abs(x) <= stairHalfWidth) {
    return upperY * (stairBottomZ - z) / (stairBottomZ - stairTopZ);
  }
  const zone = YC580_UPSTAIRS_LAYOUT.walkableZones.find((candidate) => contains(candidate.bounds));
  return zone?.floorY ?? null;
}

export function canStandAt(point: Point2, obstacles: VenueObstacle[], radius = 0.38): boolean {
  if (floorHeightAt(point.x, point.z) === null) return false;
  return !obstacles.some((o) => Math.abs(point.x - o.x) < o.w / 2 + radius && Math.abs(point.z - o.z) < o.d / 2 + radius);
}

export function moveYC580Position(position: Point2, dx: number, dz: number, obstacles: VenueObstacle[], radius = 0.38): Point2 {
  let { x, z } = position;
  const maxStep = 0.32;
  const maxHorizontalStep = 0.25;
  const tryMove = (nx: number, nz: number) => {
    const nextHeight = floorHeightAt(nx, nz);
    const currentHeight = floorHeightAt(x, z);
    if (nextHeight === null || currentHeight === null || Math.abs(nextHeight - currentHeight) > maxStep || !canStandAt({ x: nx, z: nz }, obstacles, radius)) return false;
    x = nx;
    z = nz;
    return true;
  };
  const moveAxis = (axis: 'x' | 'z', target: number) => {
    const origin = axis === 'x' ? x : z, delta = target - origin, steps = Math.max(1, Math.ceil(Math.abs(delta) / maxHorizontalStep));
    const targetX = axis === 'x' ? target : x, targetZ = axis === 'z' ? target : z;
    const currentHeight = floorHeightAt(x, z), targetHeight = floorHeightAt(targetX, targetZ);
    if (currentHeight === null || targetHeight === null || Math.abs(targetHeight - currentHeight) > maxStep) return;
    for (let i = 1; i <= steps; i++) {
      const value = i === steps ? target : origin + delta * i / steps;
      if (!tryMove(axis === 'x' ? value : x, axis === 'z' ? value : z)) break;
    }
  };
  moveAxis('x', T.MathUtils.clamp(x + dx, YC580_VENUE.movementBounds.minX, YC580_VENUE.movementBounds.maxX));
  moveAxis('z', T.MathUtils.clamp(z + dz, YC580_VENUE.movementBounds.minZ, YC580_VENUE.movementBounds.maxZ));
  return { x, z };
}

export function createYC580Interior(): YC580Interior {
  const scene = new T.Group();
  scene.name = 'yc-560-interior';
  scene.userData.venueId = 'yc-560';
  const obstacles: VenueObstacle[] = [];
  const loadedAssets: T.Object3D[] = [];
  let isDisposed = false;
  const materials = new Map<string, T.MeshStandardMaterial>();
  const textures: T.Texture[] = [];
  const geometries = new Set<T.BufferGeometry>();
  const ownedMaterials = new Set<T.Material>();
  const boxGeometry = new T.BoxGeometry(1, 1, 1);
  const planeGeometry = new T.PlaneGeometry(1, 1);
  const sphereGeometry = new T.SphereGeometry(1, 12, 8);
  const cylinderGeometry = new T.CylinderGeometry(0.5, 0.5, 1, 12);
  const torusGeometry = new T.TorusGeometry(0.42, 0.035, 8, 28);
  [boxGeometry, planeGeometry, sphereGeometry, cylinderGeometry, torusGeometry].forEach((g) => geometries.add(g));
  const mat = (color: string, roughness = 0.78, metalness = 0, transparent = false) => {
    const key = `${color}:${roughness}:${metalness}:${transparent}`;
    if (!materials.has(key)) {
      const value = new T.MeshStandardMaterial({ color, roughness, metalness, transparent, opacity: transparent ? 0.62 : 1, side: T.DoubleSide });
      materials.set(key, value);
      ownedMaterials.add(value);
    }
    return materials.get(key)!;
  };
  const box = (parent: T.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, color: string, options: { roughness?: number; metalness?: number; transparent?: boolean; shadow?: boolean } = {}) => {
    const mesh = new T.Mesh(boxGeometry, mat(color, options.roughness, options.metalness, options.transparent));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = options.shadow ?? true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const solid = (x: number, z: number, w: number, d: number) => obstacles.push({ x, z, w, d });
  const structuralBox = (parent: T.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, color: string) => {
    box(parent, x, y, z, w, h, d, color).userData.cameraOccluder = true;
    solid(x, z, w, d);
  };
  const addText = (parent: T.Object3D, value: string, x: number, y: number, z: number, w: number, h: number, color: string, rotationY = 0) => {
    const text = value.toUpperCase();
    const scale = 8;
    const width = Math.max(scale * 6, text.length * 6 * scale);
    const height = 7 * scale;
    const pixels = new Uint8Array(width * height * 4);
    const rgb = color.match(/[0-9a-f]{2}/gi)?.map((pair) => Number.parseInt(pair, 16)) ?? [255, 255, 255];
    for (let i = 0; i < text.length; i += 1) {
      const glyph = GLYPHS[text[i]] ?? GLYPHS[' '];
      for (let row = 0; row < 7; row += 1) {
        for (let col = 0; col < 5; col += 1) {
          if (glyph[row][col] !== '1') continue;
          for (let py = 0; py < scale; py += 1) {
            for (let px = 0; px < scale; px += 1) {
              const tx = i * 6 * scale + col * scale + px;
              const ty = height - 1 - (row * scale + py);
              const at = (ty * width + tx) * 4;
              pixels[at] = rgb[0]; pixels[at + 1] = rgb[1]; pixels[at + 2] = rgb[2]; pixels[at + 3] = 255;
            }
          }
        }
      }
    }
    const texture = new T.DataTexture(pixels, width, height, T.RGBAFormat);
    texture.colorSpace = T.SRGBColorSpace;
    texture.magFilter = T.NearestFilter;
    texture.minFilter = T.NearestFilter;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;
    textures.push(texture);
    const material = new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: T.DoubleSide });
    ownedMaterials.add(material);
    const mesh = new T.Mesh(planeGeometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, 1);
    mesh.rotation.y = rotationY;
    mesh.userData.labelText = value;
    parent.add(mesh);
    return mesh;
  };
  const sign = (parent: T.Object3D, text: string, x: number, y: number, z: number, w: number, h: number, board: string, facing: 'north' | 'east' | 'west' = 'north') => {
    const rotation = facing === 'east' ? Math.PI / 2 : facing === 'west' ? -Math.PI / 2 : 0;
    const depth = 0.14;
    const sideFacing = facing !== 'north';
    box(parent, x, y, z, sideFacing ? depth : w, h, sideFacing ? w : depth, board, { roughness: 0.52 });
    const textX = x + (facing === 'east' ? depth / 2 + 0.01 : facing === 'west' ? -depth / 2 - 0.01 : 0);
    addText(parent, text, textX, y, z + (facing === 'north' ? depth / 2 + 0.01 : 0), w * 0.9, h * 0.55, '#fff8e8', rotation);
  };
  const obstacleMarker = (parent: T.Object3D, id: string, x: number, y: number, z: number) => {
    const ring = new T.Mesh(torusGeometry, new T.MeshBasicMaterial({ color: '#e78043', transparent: true, opacity: 0.88 }));
    ownedMaterials.add(ring.material as T.Material);
    ring.position.set(x, y + 0.07, z);
    ring.rotation.x = Math.PI / 2;
    ring.userData.hotspotId = id;
    ring.userData.kind = 'venue-hotspot';
    parent.add(ring);
    const pin = new T.Mesh(sphereGeometry, new T.MeshBasicMaterial({ color: '#f4b76e' }));
    ownedMaterials.add(pin.material as T.Material);
    pin.position.set(x, y + 0.24, z);
    pin.scale.setScalar(0.1);
    pin.userData.hotspotId = id;
    pin.userData.kind = 'venue-hotspot';
    parent.add(pin);
  };
  const wallMat = '#ede8dd';
  const green = '#4e6958';
  const upperY = ROOM_FLOOR_TOP;

  const ambient = new T.HemisphereLight('#fff4e3', '#82715d', 1.4);
  scene.add(ambient);
  const ceilingLight = new T.PointLight('#fff1d3', 72, 36, 1.7);
  ceilingLight.position.set(0, 9.4, -3);
  scene.add(ceilingLight);
  const diningFill = new T.PointLight('#ffe9ce', 42, 22, 1.8);
  diningFill.position.set(5.6, 8.6, -7);
  scene.add(diningFill);

  box(scene, 0, -0.2, 12.7, 4.6, 0.4, 5.3, '#b9a88d');
  box(scene, 0, upperY - 0.2, -6.275, 18.1, 0.4, 16.55, '#b6a384').userData.cameraOccluder = true;
  for (let x = -8.8; x <= 8.8; x += 0.8) box(scene, x, upperY + 0.015, -6.275, 0.76, 0.035, 16.35, x % 1.6 === 0 ? '#49372e' : '#523b30', { roughness: 0.3, metalness: 0.08 });

  const hallBounds = YC580_UPSTAIRS_LAYOUT.companyHall.walkableBounds;
  box(scene, (hallBounds.minX + hallBounds.maxX) / 2, upperY - 0.2, 0, hallBounds.maxX - hallBounds.minX, 0.4, hallBounds.maxZ - hallBounds.minZ, '#b6a384').name = 'company-hall-floor';
  const connectorBounds = YC580_UPSTAIRS_LAYOUT.walkableZones.find((zone) => zone.id === 'west-connector')!.bounds;
  box(scene, (connectorBounds.minX + connectorBounds.maxX) / 2, upperY - 0.2, 1.2, connectorBounds.maxX - connectorBounds.minX, 0.4, connectorBounds.maxZ - connectorBounds.minZ, '#b6a384').name = 'company-hall-connector-floor';
  for (const wall of YC580_UPSTAIRS_LAYOUT.companyHall.staticObstacles) {
    structuralBox(scene, wall.x, upperY + 2.2, wall.z, wall.w, 4.4, wall.d, wallMat);
  }
  structuralBox(scene, -11.65, upperY + 2.2, -0.65, 4.7, 4.4, 0.3, wallMat);
  structuralBox(scene, -11.65, upperY + 2.2, 3.05, 4.7, 4.4, 0.3, wallMat);
  for (const x of [-8, 0, 8]) {
    for (const z of [-11, -6, -1]) {
      const light = new T.PointLight('#fff1d3', 48, 14, 1.8);
      light.position.set(x, 4.2, z);
      scene.add(light);
    }
  }

  const { stairBottomZ, stairTopZ, upperY: topY } = { stairBottomZ: YC580_VENUE.surface.stairBottomZ, stairTopZ: YC580_VENUE.surface.stairTopZ, upperY: upperY };
  const treadDepth = (stairBottomZ - stairTopZ) / STEP_COUNT;
  const riserHeight = topY / STEP_COUNT;
  for (let i = 0; i < STEP_COUNT; i += 1) {
    const stepTop = (i + 1) * riserHeight;
    const z = stairBottomZ - (i + 0.5) * treadDepth;
    box(scene, 0, stepTop / 2, z, STEP_WIDTH, stepTop, treadDepth + 0.035, i % 2 ? '#c4ad8c' : '#d2bd9c');
    box(scene, 0, stepTop + 0.018, z, STEP_WIDTH, 0.035, treadDepth + 0.03, '#e1c9a3');
  }
  for (const x of [-2.15, 2.15]) {
    structuralBox(scene, x, upperY / 2 + 0.1, 6.3, 0.22, upperY + 0.2, 7.6, '#e2ded4');
  }
  for (const x of [-1.55, 1.55]) {
    const rail = box(scene, x, 2.5, 6.3, 0.1, 0.1, 7.6, green);
    rail.rotation.x = Math.atan2(topY, stairBottomZ - stairTopZ);
  }

  structuralBox(scene, -9.45, upperY + 2.2, -7.525, 0.3, 4.4, 14.05, wallMat);
  structuralBox(scene, 9.45, 6.9, -6.25, 0.3, 7.4, 17.1, wallMat);
  structuralBox(scene, 0, 6.9, -14.85, 19.2, 7.4, 0.3, wallMat);
  structuralBox(scene, -2.25, 1.6, 13, 0.22, 3.2, 5.6, wallMat);
  structuralBox(scene, 2.25, 1.6, 10.9, 0.22, 3.2, 1.4, wallMat);
  structuralBox(scene, 2.25, 1.6, 14.9, 0.22, 3.2, 1.8, wallMat);
  box(scene, 2.25, 3.0, 12.8, 0.22, 0.4, 2.4, green);
  for (const x of [-2.08, 2.08]) {
    for (const z of [11.1, 12.2, 13.3, 14.4]) {
      if (x > 0 && z > 11.6 && z < 14) continue;
      const panel = box(scene, x, 1.72, z, 0.08, 2.85, 0.72, '#cf5e31');
      panel.name = 'entry-acoustic-panel';
      for (let rib = -2; rib <= 2; rib += 1) {
        const ribMesh = box(scene, x + (x < 0 ? 0.055 : -0.055), 1.72, z + rib * 0.13, 0.035, 2.72, 0.035, '#f18b4e');
        ribMesh.name = 'entry-acoustic-panel-rib';
      }
    }
  }
  structuralBox(scene, -1.92, 1.6, 15.7, 0.66, 3.2, 0.24, wallMat);
  structuralBox(scene, 1.92, 1.6, 15.7, 0.66, 3.2, 0.24, wallMat);
  const entryHeader = box(scene, 0, 3.23, 15.67, 3.2, 0.24, 0.26, green);
  entryHeader.name = 'entry-overhead-beam';
  entryHeader.userData.cameraOccluder = true;
  for (const x of [-1.3, 1.3]) box(scene, x, 1.55, 15.64, 0.16, 3.1, 0.18, green);
  sign(scene, '560 UPSTAIRS', -0.9, 2.9, 15.9, 0.65, 0.12, green);

  for (const x of [-7.8, -4.1]) {
    for (const z of [-13.8, -1.7]) {
      structuralBox(scene, x, upperY + 3.55, z, 0.42, 7.1, 0.42, wallMat);
      box(scene, x, upperY + 7.15, z, 0.68, 0.28, 0.68, '#d6d4ca');
    }
  }
  box(scene, 0, 10.45, -6.25, 19, 0.25, 0.42, '#e5e2d9');
  box(scene, 0, 10.45, -14.4, 19, 0.25, 0.42, '#e5e2d9');

  sign(scene, 'COMPANY HALL', -13.92, 7.1, 1.2, 2.7, 0.42, green, 'east');
  sign(scene, 'YC LOUNGE', 2.8, 7.1, 0, 2.2, 0.42, green, 'west');
  sign(scene, 'CAFETERIA', 5.7, 7.1, -4.8, 2.1, 0.42, '#b55228');
  const loungeLogoBackdrop = box(scene, 5.7, upperY + 1.7, -2.75, 1.8, 3.4, 0.18, wallMat);
  loungeLogoBackdrop.name = 'yc560-lounge-logo-backdrop';
  loungeLogoBackdrop.userData.cameraOccluder = true;
  solid(5.7, -2.75, 1.8, 0.18);
  const loungeLogoMount = box(scene, 5.7, upperY + 1.85, -2.58, 0.84, 0.84, 0.14, green, { roughness: 0.52 });
  loungeLogoMount.name = 'yc560-official-logo-mount';
  const loungeLogoMaterial = new T.MeshBasicMaterial({ color: '#ffffff', side: T.DoubleSide, toneMapped: false });
  ownedMaterials.add(loungeLogoMaterial);
  const loungeLogo = new T.Mesh(planeGeometry, loungeLogoMaterial);
  loungeLogo.name = 'yc560-official-logo';
  loungeLogo.position.set(5.7, upperY + 1.85, -2.5);
  loungeLogo.scale.set(0.72, 0.72, 1);
  loungeLogo.rotation.y = 0;
  loungeLogo.userData.assetPath = OFFICIAL_YC_LOGO_PATH;
  loungeLogo.visible = false;
  scene.add(loungeLogo);

  for (let z = -1.2; z > -14; z -= 1.1) box(scene, -5.6, upperY + 0.025, z, 7.2, 0.035, 1.04, z % 2 < 0 ? '#6a5643' : '#715d48', { roughness: 0.58 });
  for (let z = -1.2; z > -14; z -= 0.88) box(scene, 5.7, upperY + 0.025, z, 7.1, 0.035, 0.82, z % 2 < 0 ? '#342a27' : '#40312c', { roughness: 0.26, metalness: 0.08 });

  for (const z of [-13.3, -9.4, -5.5, -1.6]) {
    box(scene, 9.25, upperY + 2.65, z, 0.1, 3.8, 2.5, '#9ab9b1', { roughness: 0.2, metalness: 0.05, transparent: true });
    box(scene, 9.18, upperY + 2.65, z - 1.28, 0.18, 3.95, 0.1, '#f4f1e8');
    box(scene, 9.18, upperY + 2.65, z + 1.28, 0.18, 3.95, 0.1, '#f4f1e8');
    box(scene, 9.18, upperY + 0.72, z, 0.18, 0.1, 2.65, '#f4f1e8');
    box(scene, 9.18, upperY + 4.58, z, 0.18, 0.1, 2.65, '#f4f1e8');
  }
  for (const z of [-11.35, -7.45, -3.55]) {
    box(scene, 9.13, upperY + 2.65, z, 0.12, 4.75, 0.85, '#dd6b39');
    for (let rib = -3; rib <= 3; rib += 1) box(scene, 9.04, upperY + 2.65, z + rib * 0.12, 0.07, 4.58, 0.035, '#f18b4e');
  }

  structuralBox(scene, 3, upperY + 2.2, -9.775, 0.24, 4.4, 9.55, wallMat);
  structuralBox(scene, 3, upperY + 2.2, -3.1, 0.24, 4.4, 3.8, wallMat);
  structuralBox(scene, 3, upperY + 2.2, 1.35, 0.24, 4.4, 0.3, wallMat);
  structuralBox(scene, 8.45, upperY + 2.2, -6.525, 0.24, 4.4, 16.05, wallMat);
  structuralBox(scene, 3.75, upperY + 2.2, -5, 1.5, 4.4, 0.24, wallMat);
  structuralBox(scene, 7.675, upperY + 2.2, -5, 1.55, 4.4, 0.24, wallMat);

  for (const x of [3.0, 8.45]) {
    for (const z of [-13.9, -8.4, -2.8]) {
      structuralBox(scene, x, upperY + 3.6, z, 0.48, 7.2, 0.48, '#f3f0e7');
    }
  }
  for (const z of [-12.4, -8.1, -3.8]) {
    box(scene, 5.75, 10.1, z, 0.16, 0.9, 0.16, '#e5e0d5');
    const shade = new T.Mesh(sphereGeometry, mat('#f2e7ce', 0.62));
    shade.position.set(5.75, 9.45, z);
    shade.scale.set(0.82, 0.18, 0.48);
    shade.castShadow = true;
    scene.add(shade);
    const light = new T.PointLight('#ffe4b5', 18, 9, 1.8);
    light.position.set(5.75, 9.25, z);
    scene.add(light);
  }

  const sofaFallback = new T.Group();
  sofaFallback.name = 'yc560-lounge-sofa-fallback';
  sofaFallback.position.set(5.7, upperY, -2.2);
  box(sofaFallback, 0, 0.17, 0, 1.42, 0.24, 0.75, '#414347');
  box(sofaFallback, 0, 0.39, 0.045, 1.4, 0.27, 0.72, '#55585a');
  box(sofaFallback, 0, 0.65, -0.3, 1.42, 0.48, 0.18, '#45484a');
  for (const x of [-0.68, 0.68]) box(sofaFallback, x, 0.49, -0.01, 0.18, 0.4, 0.84, '#505355');
  for (const x of [-0.55, 0.55]) for (const z of [-0.27, 0.27]) box(sofaFallback, x, 0.07, z, 0.08, 0.14, 0.08, '#463b32');
  scene.add(sofaFallback);
  solid(5.7, -2.2, 1.5312, 0.8434);

  const coffeeTableFallback = new T.Group();
  coffeeTableFallback.name = 'yc560-lounge-coffee-table-fallback';
  coffeeTableFallback.position.set(5.7, upperY, -0.7);
  box(coffeeTableFallback, 0, 0.25, 0, 0.89193, 0.0506, 0.55, '#826044');
  for (const x of [-0.35, 0.35]) for (const z of [-0.19, 0.19]) box(coffeeTableFallback, x, 0.12, z, 0.065, 0.24, 0.065, '#614730');
  scene.add(coffeeTableFallback);
  solid(5.7, -0.7, 0.89193, 0.55);

  const coffeeMachineFallback = new T.Group();
  coffeeMachineFallback.name = 'yc560-coffee-machine-fallback';
  coffeeMachineFallback.position.set(4, upperY + 0.9, -9.5);
  box(coffeeMachineFallback, 0, 0.3, 0, 0.72, 0.58, 0.48, '#464c4b', { roughness: 0.38, metalness: 0.24 });
  box(coffeeMachineFallback, 0, 0.48, 0.255, 0.48, 0.16, 0.035, '#282d2d', { roughness: 0.25, metalness: 0.22 });
  box(coffeeMachineFallback, 0, 0.1, 0.18, 0.34, 0.08, 0.18, '#bfc3bf', { roughness: 0.4, metalness: 0.5 });
  scene.add(coffeeMachineFallback);
  structuralBox(scene, 4, upperY + 0.45, -9.5, 1, 0.9, 0.75, '#7b6248');
  box(scene, 4, upperY + 0.88, -9.5, 1.06, 0.08, 0.8, '#b49a73');

  const trayReturnFallback = new T.Group();
  trayReturnFallback.name = 'yc560-tray-return-fallback';
  trayReturnFallback.position.set(7.4, upperY, -9.5);
  box(trayReturnFallback, 0, 0.54, 0, 0.72, 1.08, 0.58, '#68716d', { roughness: 0.42, metalness: 0.14 });
  box(trayReturnFallback, 0, 0.74, 0.305, 0.52, 0.2, 0.035, '#293230', { roughness: 0.3, metalness: 0.15 });
  box(trayReturnFallback, 0, 0.11, 0.31, 0.58, 0.12, 0.035, '#c2b8a4');
  scene.add(trayReturnFallback);
  solid(7.4, -9.5, 0.9, 0.7);

  const counterX = 5.7;
  const counterZ = -13.0;
  structuralBox(scene, counterX, upperY + 0.56, counterZ, 3.3, 1.08, 1.0, '#d2c7b4');
  box(scene, counterX, upperY + 1.14, counterZ, 3.45, 0.12, 1.08, '#51382c', { roughness: 0.32 });
  sign(scene, 'DEVIN DASH', counterX, upperY + 2.2, counterZ - 0.6, 3.2, 0.5, '#b55228');
  sign(scene, 'MEET DEVIN', counterX, upperY + 1.75, counterZ - 0.6, 2.5, 0.32, green);
  for (const x of [counterX - 0.9, counterX, counterX + 0.9]) {
    const tray = new T.Mesh(cylinderGeometry, mat('#e6d7bc', 0.45));
    tray.position.set(x, upperY + 1.26, counterZ);
    tray.scale.set(0.52, 0.035, 0.52);
    scene.add(tray);
  }

  sign(scene, 'YC PARTNER SIMULATOR', 3.2, upperY + 1.72, -7.7, 3.5, 0.42, green, 'east');
  const boothScreen = box(scene, 8.33, upperY + 1.85, -6.8, 1.35, 0.9, 0.12, '#2e3638', { roughness: 0.22, metalness: 0.16 });
  boothScreen.name = 'office-hours-screen-bezel';
  boothScreen.rotation.y = Math.PI / 2;
  const boothDisplay = box(scene, 8.26, upperY + 1.85, -6.8, 1.12, 0.65, 0.025, '#79a5a0', { roughness: 0.3 });
  boothDisplay.name = 'office-hours-screen-display';
  boothDisplay.rotation.y = Math.PI / 2;
  sign(scene, 'OFFICE HOURS SIMULATOR', 8.26, upperY + 2.55, -6.8, 3.2, 0.38, '#b55228', 'west');
  sign(scene, 'LEMONSLICE', 8.26, upperY + 2.96, -6.8, 3.2, 0.3, '#2e3638', 'west');
  const boothAction = new T.Group();
  boothAction.name = 'office-hours-booth';
  boothAction.userData.hotspotId = 'yc580-interview-simulator';
  boothAction.userData.kind = 'venue-hotspot';
  scene.add(boothAction);

  const addPartner = (id: string, label: string, x: number, z: number, clothing: string) => {
    const group = new T.Group();
    group.name = `partner-${id}`;
    group.position.set(x, upperY, z);
    group.userData.partnerId = id;
    group.userData.neutralAvatar = true;
    group.userData.solidCollider = true;
    const torso = box(group, 0, 0.95, 0, 0.62, 0.86, 0.35, clothing);
    torso.castShadow = true;
    const head = new T.Mesh(sphereGeometry, mat('#cba985'));
    head.position.y = 1.62;
    head.scale.set(0.24, 0.27, 0.24);
    head.castShadow = true;
    group.add(head);
    box(group, -0.17, 0.32, 0, 0.18, 0.62, 0.22, '#38453e');
    box(group, 0.17, 0.32, 0, 0.18, 0.62, 0.22, '#38453e');
    addText(group, label, 0, 2.05, 0.19, 1.9, 0.23, '#fff8e8');
    scene.add(group);
    solid(x, z, 0.75, 0.5);
    return group;
  };
  addPartner('gustaf-alstromer', 'GUSTAF ALSTROMER', 3.75, -6.8, '#647b72');
  addPartner('diana-hu', 'DIANA HU', 3.75, -8.4, '#8a6655');
  addPartner('tom-blomfield', 'TOM BLOMFIELD', 3.75, -11.2, '#6d7081');

  const partnerSpots: [number, number, string][] = [
    [4.65, -6.8, 'yc580-partner-gustaf-alstromer'],
    [4.65, -8.4, 'yc580-partner-diana-hu'],
    [4.65, -11.2, 'yc580-partner-tom-blomfield'],
  ];
  for (const [x, z, id] of partnerSpots) obstacleMarker(scene, id, x, upperY, z);
  obstacleMarker(scene, 'yc580-interview-simulator', 7.05, upperY, -6.8);
  obstacleMarker(scene, 'yc580-devin-dash', 5.7, upperY, -11.6);

  scene.userData.upstairsLayout = YC580_UPSTAIRS_LAYOUT;
  scene.userData.roomSequence = ['Company Hall', 'YC Lounge', 'Cafeteria'];
  const loadAsset = (file: string, name: string, fallback: T.Group, position: [number, number, number]) => {
    if (typeof window === 'undefined') return Promise.resolve();
    return new GLTFLoader().loadAsync(`/assets/yc560/${file}`).then(({ scene: model }) => {
      if (isDisposed) {
        disposeLoadedAsset(model);
        return;
      }
      model.name = name;
      model.position.set(...position);
      model.traverse((object) => {
        if (object instanceof T.Mesh) {
          object.castShadow = true;
          object.receiveShadow = true;
        }
      });
      fallback.visible = false;
      scene.add(model);
      loadedAssets.push(model);
    }).catch(() => {});
  };
  const loadOfficialLogo = () => {
    if (typeof window === 'undefined') return Promise.resolve();
    return new T.TextureLoader().loadAsync(OFFICIAL_YC_LOGO_PATH).then((texture) => {
      if (isDisposed) {
        texture.dispose();
        return;
      }
      texture.colorSpace = T.SRGBColorSpace;
      loungeLogoMaterial.map = texture;
      loungeLogoMaterial.needsUpdate = true;
      loungeLogo.visible = true;
      textures.push(texture);
    }).catch(() => {});
  };
  const assetsReady = Promise.all([
    loadAsset('yc560-lounge-sofa-fitted-v01.glb', 'yc560-lounge-sofa-model', sofaFallback, [5.7, upperY, -2.2]),
    loadAsset('yc560-coffee-table-fitted-v01.glb', 'yc560-lounge-coffee-table-model', coffeeTableFallback, [5.7, upperY, -0.7]),
    loadAsset('cafe-coffee-machine-portable.glb', 'yc560-coffee-machine-model', coffeeMachineFallback, [4, upperY + 0.9, -9.5]),
    loadAsset('cafe-tray-return-portable.glb', 'yc560-tray-return-model', trayReturnFallback, [7.4, upperY, -9.5]),
    loadOfficialLogo(),
  ]).then(() => undefined);

  const sceneObstacles = [...obstacles];
  scene.userData.hotspotIds = YC580_HOTSPOTS.map((hotspot) => hotspot.id);

  return {
    scene,
    obstacles: sceneObstacles,
    assetsReady,
    dispose() {
      isDisposed = true;
      loadedAssets.forEach(disposeLoadedAsset);
      loadedAssets.length = 0;
      geometries.forEach((geometry) => geometry.dispose());
      textures.forEach((texture) => texture.dispose());
      ownedMaterials.forEach((material) => material.dispose());
      scene.clear();
    },
  };
}
