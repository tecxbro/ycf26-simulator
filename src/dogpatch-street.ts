import {configurePlayerAssetLoading} from './player-assets';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Obstacle } from './data';

/** Original, compressed public-street artwork. Coordinates retain the snapshot's doors/spawn. */
export const MICHIGAN = { x: -40, width: 12, startZ: 6, endZ: 32 } as const;
/** Darshan's game mapping, not externally verified postal-address geography.
 * Door is the rendered threshold; approach is the reachable street trigger, return is the safe spawn.
 * North-side entrances face +Z; Iron Works faces -Z. Entry behavior belongs to the integrator.
 */
export const STREET_ENTRANCES = {
  yc580: { address: '580', architecture: 'white machinery hall', door: { x: -15, z: -11.6 }, approach: { x: -15, z: -8.8 }, return: { x: -15, z: -7.2 }, outward: { x: 0, z: 1 }, halfWidth: 1.25 },
  yc560: { address: '560', architecture: 'redbrick green-trim YC office', door: { x: 3.1, z: -11.2 }, approach: { x: 3.1, z: -8.8 }, return: { x: 3.1, z: -7.2 }, outward: { x: 0, z: 1 }, halfWidth: 1.25 },
  ironworks555: { address: '555', architecture: 'Union Iron Works portal', door: { x: 15, z: 9.7 }, approach: { x: 15, z: 8.4 }, return: { x: 15, z: 7.2 }, outward: { x: 0, z: -1 }, halfWidth: 2.5 },
} as const;
const YC_OFFICIAL_MARK_PATH = '/assets/yc560/yc-logo-official.png';
export const SOUTH_FRONTAGES = [
  { x: -52, width: 12 }, { x: -14, width: 40 }, { x: 41, width: 34 },
] as const;
export const STREET_SOLIDS: Obstacle[] = [
  { x: 0, z: -17, w: 120, d: 10 },
  ...SOUTH_FRONTAGES.map(({ x, width }) => ({ x, z: 17, w: width, d: 14 })),
  // Original game portal opposite the separate YC office; not a real entrance survey.
  { x: STREET_ENTRANCES.ironworks555.door.x, z: 17, w: 18, d: 14 },
];

type StreetOptions = { textured?: boolean; labels?: boolean; onMaterial?: (material:T.MeshStandardMaterial|T.MeshBasicMaterial)=>void; onFacadeAssetError?: (message:string)=>void };
type Batch = { parent: T.Object3D; material: T.Material; matrices: T.Matrix4[]; shadow: boolean };
export type DogpatchStreet = { group: T.Group; obstacles: Obstacle[]; assetsReady: Promise<void>; dispose: () => void };

export function yc580FacadeFit(bounds:T.Box3,width=28,parentZ=-12){
  const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3()),scale=width/size.x;
  return {scale,position:new T.Vector3(-center.x*scale,-bounds.min.y*scale,STREET_ENTRANCES.yc580.door.z-parentZ-.1397*scale)};
}

export function raycastYc580SurfaceZ(model:T.Object3D,parent:T.Object3D,x:number,y:number,width=0,height=0){
  model.updateMatrixWorld(true);
  const direction=new T.Vector3(0,0,-1).applyQuaternion(parent.getWorldQuaternion(new T.Quaternion())).normalize();
  const offsets=width>0&&height>0?[-.5,0,.5]:[0];
  let surfaceZ=-Infinity;
  for(const xOffset of offsets) for(const yOffset of offsets){
    const origin=parent.localToWorld(new T.Vector3(x+xOffset*width,y+yOffset*height,100));
    const hit=new T.Raycaster(origin,direction).intersectObject(model,true)[0];
    if(!hit) throw new Error('No facade surface under the 580 address plaque');
    surfaceZ=Math.max(surfaceZ,parent.worldToLocal(hit.point.clone()).z);
  }
  return surfaceZ;
}

export function createDogpatchStreet(options: StreetOptions = {}): DogpatchStreet {
  const group = new T.Group(); group.name = 'Dogpatch public street';
  const geometries = new Set<T.BufferGeometry>();
  const materials = new Set<T.Material>();
  const textures = new Set<T.Texture>();
  const batches: Batch[] = [];
  const loadedAssets: T.Object3D[] = [];
  const assetTasks: Promise<void>[] = [];
  const cube = new T.BoxGeometry(1, 1, 1); geometries.add(cube);
  const basic = new Map<string, T.MeshStandardMaterial>();
  const matrix = new T.Matrix4();
  const textured = options.textured !== false;
  const labels = options.labels !== false;
  let disposed = false;

  function color(hex: string) {
    if (!basic.has(hex)) { const m = new T.MeshStandardMaterial({ color: hex, roughness: .86 }); basic.set(hex, m); materials.add(m); options.onMaterial?.(m); }
    return basic.get(hex)!;
  }
  function block(parent: T.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, material: T.Material | string, shadow = false) {
    const m = typeof material === 'string' ? color(material) : material;
    let batch = batches.find(b => b.parent === parent && b.material === m && b.shadow === shadow);
    if (!batch) { batch = { parent, material: m, matrices: [], shadow }; batches.push(batch); }
    matrix.makeScale(w, h, d); matrix.setPosition(x, y, z); batch.matrices.push(matrix.clone());
  }
  function mesh(parent: T.Object3D, geometry: T.BufferGeometry, material: T.Material, x: number, y: number, z: number) {
    geometries.add(geometry); const m = new T.Mesh(geometry, material); m.position.set(x, y, z); m.receiveShadow = true; parent.add(m); return m;
  }
  function disposeLoadedAsset(root: T.Object3D) {
    const geometries = new Set<T.BufferGeometry>();
    const materials = new Set<T.Material>();
    const textures = new Set<T.Texture>();
    root.traverse(object => {
      if (!(object instanceof T.Mesh)) return;
      geometries.add(object.geometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        materials.add(material);
        for (const value of Object.values(material)) if (value instanceof T.Texture) textures.add(value);
      }
    });
    textures.forEach(texture => texture.dispose());
    materials.forEach(material => material.dispose());
    geometries.forEach(geometry => geometry.dispose());
    root.clear();
  }
  // Seeded, tiled originals: no network, image assets, photo tracing, or non-project licenses.
  function surface(kind: 'brick' | 'stone' | 'asphalt' | 'concrete' | 'plaster' | 'glass', hex: string, seed: number) {
    const material = new T.MeshStandardMaterial({ color: hex, roughness: kind === 'glass' ? .27 : .94, metalness: kind === 'glass' ? .28 : 0 });
    material.userData.surface = kind;
    materials.add(material); options.onMaterial?.(material);
    if (!textured) return material;
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    let state = seed;
    const random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
    ctx.fillStyle = kind === 'brick' ? '#aca49a' : kind === 'stone' ? '#777971' : kind === 'plaster' ? '#e4e6e1' : '#b7bbb4'; ctx.fillRect(0, 0, 512, 512);
    if (kind === 'brick' || kind === 'stone') {
      const bw = kind === 'brick' ? 64 : 85.3333, bh = kind === 'brick' ? 24.38 : 42.6667;
      for (let row = -1; row < Math.ceil(512 / bh); row++) for (let col = -1; col < Math.ceil(512 / bw) + 1; col++) {
        const shade = Math.round((kind === 'brick' ? 151 : 137) + random() * 62);
        // Neutral albedo variation avoids multiplying a brown mortar texture into red brick.
        ctx.fillStyle = kind === 'brick' ? `rgb(${shade},${shade - 2},${shade - 4})` : `rgb(${shade},${shade - 8},${shade - 17})`;
        const x = col * bw + (row % 2) * bw / 2, y = row * bh;
        ctx.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
        ctx.fillStyle = 'rgba(255,248,218,.15)'; ctx.fillRect(x + 2, y + 2, bw - 4, 1);
        ctx.fillStyle = 'rgba(32,27,25,.16)'; ctx.fillRect(x + 2, y + bh - 3, bw - 4, 1);
      }
    }
    if (kind === 'brick') {
      // Authored lime bloom and repairs, not a photograph or a traced facade texture.
      for (let i = 0; i < 24; i++) {
        const x = random() * 512, y = random() * 512, radius = 12 + random() * 55;
        const wash = ctx.createRadialGradient(x, y, 0, x, y, radius);
        wash.addColorStop(0, `rgba(239,232,210,${.04 + random() * .13})`); wash.addColorStop(1, 'rgba(239,232,210,0)');
        ctx.fillStyle = wash; ctx.fillRect(x-radius, y-radius, radius*2, radius*2);
      }
    }
    if (kind === 'glass') {
      const gradient = ctx.createLinearGradient(0, 0, 0, 512);
      gradient.addColorStop(0, '#a4b1b8'); gradient.addColorStop(.4, '#83918f'); gradient.addColorStop(.43, '#99a29e'); gradient.addColorStop(.65, '#65716d'); gradient.addColorStop(1, '#939a93');
      ctx.fillStyle = gradient; ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 20; i++) { ctx.fillStyle = `rgba(234,230,207,${random() * .22})`; ctx.fillRect(random() * 512, random() * 512, 12 + random() * 90, 60 + random() * 180); }
    }
    for (let i = 0; i < 14000; i++) {
      ctx.fillStyle = `rgba(${random() > .5 ? '255,245,224' : '30,34,29'},${random() * (kind === 'asphalt' ? .3 : .12)})`;
      const size = kind === 'asphalt' ? 1 + random() * 2 : 1;
      ctx.fillRect(random() * 512, random() * 512, size, size);
    }
    if (kind === 'concrete') {
      ctx.strokeStyle = 'rgba(76,82,72,.2)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, 122); ctx.lineTo(140, 129); ctx.lineTo(217, 108); ctx.moveTo(410, 512); ctx.lineTo(428, 409); ctx.lineTo(459, 377); ctx.stroke();
    }
    const texture = new T.CanvasTexture(canvas); texture.wrapS = texture.wrapT = T.RepeatWrapping; texture.colorSpace = T.SRGBColorSpace; texture.anisotropy = 4;
    textures.add(texture); material.map = texture;
    // Relief comes from the authored piers/trim. Avoid derivative bump shaders on every street pixel.
    return material;
  }
  const brick = surface('brick', '#b96d50', 31), darkBrick = surface('brick', '#ad725b', 61);
  const stone = surface('stone', '#93958b', 71), sandstone = surface('concrete', '#c9aa8e', 82);
  const concrete = surface('concrete', '#c9ccc6', 22), plaster = surface('plaster', '#f0f2e9', 88);
  const asphalt = surface('asphalt', '#838984', 13), glass = surface('glass', '#85928b', 47);
  // Original doorway contrast, not an inferred view of a real venue interior.
  const entryGlass = surface('glass', '#c0c9b2', 147);
  entryGlass.emissive.set('#766e52'); entryGlass.emissiveIntensity = .22;
  const green = '#294c3c', steel = '#2d3a34', cornice = '#304c3d';

  function plane(parent: T.Object3D, x: number, y: number, z: number, w: number, h: number, material: T.Material, tile = 4) {
    const geometry = new T.PlaneGeometry(w, h); const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * h / tile);
    return mesh(parent, geometry, material, x, y, z);
  }
  function ground(x: number, z: number, w: number, d: number, material: T.Material, y = .055, tile = 4) {
    const p = plane(group, x, y, z, w, d, material, tile); p.rotation.x = -Math.PI / 2; return p;
  }
  function archShape(w: number, h: number) {
    const shape = new T.Shape(); shape.moveTo(-w / 2, 0); shape.lineTo(-w / 2, h - w / 2);
    shape.absarc(0, h - w / 2, w / 2, Math.PI, 0, true); shape.lineTo(w / 2, 0); shape.closePath(); return shape;
  }
  const arches = new Map<string, T.ShapeGeometry>();
  function arched(parent: T.Object3D, x: number, y: number, z: number, w: number, h: number, material: T.Material) {
    const key = `${w}:${h}`; let geometry = arches.get(key);
    if (!geometry) { geometry = new T.ShapeGeometry(archShape(w, h), 24); arches.set(key, geometry); }
    return mesh(parent, geometry, material, x, y, z);
  }
  function window(parent: T.Object3D, x: number, bottom: number, w: number, h: number, frame = steel, surround: T.Material = darkBrick, sill = true) {
    arched(parent, x, bottom - .13, .025, w + .42, h + .31, surround);
    arched(parent, x, bottom - .02, .05, w + .13, h + .12, color(frame));
    const pane = arched(parent, x, bottom + .07, .075, w - .09, h - .12, glass);
    pane.name = 'Arched glazing';
    const radius = w / 2, spring = h - radius;
    const divisions = w > 2 ? 6 : 2;
    for (let i = 1; i < divisions; i++) {
      const dx = -radius + i * w / divisions;
      const top = spring + Math.sqrt(Math.max(0, radius * radius - dx * dx));
      block(parent, x + dx, bottom + top / 2, .105, .045, top - .06, .07, frame);
    }
    for (let dy = .8; dy <= h - .15; dy += .8) {
      const half = dy <= spring ? radius : Math.sqrt(Math.max(0, radius * radius - (dy - spring) ** 2));
      block(parent, x, bottom + dy, .11, 2 * half, .047, .075, frame);
    }
    if (sill) block(parent, x, bottom - .1, .14, w + .48, .16, .38, sandstone, true);
    block(parent, x, bottom + spring, .12, w, .095, .09, frame);
  }
  function createLabelMesh(value: string, w: number, h: number, bg: string, fg = '#28362f', fontWeight = 500, fontScale = .55, borderColor?: string) {
    if (!labels) return;
    const canvas = document.createElement('canvas'); canvas.width = 2048; canvas.height = Math.max(64, Math.round(2048 * h / w));
    const ctx = canvas.getContext('2d')!; ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (borderColor) { ctx.strokeStyle = borderColor; ctx.lineWidth = Math.max(4, canvas.height * .035); ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, canvas.width - ctx.lineWidth, canvas.height - ctx.lineWidth); }
    ctx.fillStyle = fg; ctx.font = `${fontWeight} ${Math.floor(canvas.height * fontScale)}px Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(value, canvas.width / 2, canvas.height / 2, 1960);
    const texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace; textures.add(texture);
    const material = new T.MeshBasicMaterial({ map: texture }); materials.add(material); options.onMaterial?.(material);
    const geometry = new T.PlaneGeometry(w, h); geometries.add(geometry);
    return new T.Mesh(geometry, material);
  }
  function label(parent: T.Object3D, value: string, x: number, y: number, z: number, w: number, h: number, bg: string, fg = '#28362f', fontWeight = 500, fontScale = .55, borderColor?: string) {
    const result = createLabelMesh(value, w, h, bg, fg, fontWeight, fontScale, borderColor);
    if (!result) return;
    result.position.set(x, y, z); parent.add(result); return result;
  }
  function yc580ExteriorSign(parent: T.Object3D, x: number, z: number) {
    const sign = new T.Group(); sign.name = 'YC 580 low street sign';
    sign.position.set(x, 0, z);
    sign.userData.markAsset = YC_OFFICIAL_MARK_PATH;
    sign.userData.panelWidth = 1.4;
    sign.userData.panelHeight = .45;
    sign.userData.wordmark = 'Combinator';
    parent.add(sign);

    const planterWidth = 1.9, planterDepth = .68, planterWallHeight = .24, planterBottom = .165;
    const planterY = planterBottom + planterWallHeight / 2;
    block(sign, 0, planterY, 0, planterWidth - .14, planterWallHeight, planterDepth - .14, '#6d6c58');
    for (const side of [-1, 1]) {
      block(sign, side * (planterWidth / 2 - .035), planterY, 0, .07, planterWallHeight, planterDepth, '#b5b8b1');
      block(sign, 0, planterY, side * (planterDepth / 2 - .035), planterWidth, planterWallHeight, .07, '#b5b8b1');
    }

    const panelY = 1.0, frameWidth = 1.48, frameHeight = .53, frameBottom = panelY - frameHeight / 2;
    block(sign, 0, panelY, 0, frameWidth, frameHeight, .06, '#7f8986');
    block(sign, 0, panelY, .035, 1.4, .45, .028, '#f5f4ee');
    const postLength = frameBottom - (planterBottom + planterWallHeight);
    for (const postX of [-.52, .52]) block(sign, postX, planterBottom + planterWallHeight + postLength / 2, -.025, .04, postLength, .04, '#7f8986');

    const markMaterial = new T.MeshBasicMaterial({ color: '#f56800', side: T.DoubleSide, toneMapped: false });
    markMaterial.userData.surface = 'sign'; materials.add(markMaterial); options.onMaterial?.(markMaterial);
    const mark = mesh(sign, new T.PlaneGeometry(.28, .28), markMaterial, -.46, panelY, .052);
    mark.name = 'Official YC Y mark';
    if (labels && typeof window !== 'undefined') {
      new T.TextureLoader().load(YC_OFFICIAL_MARK_PATH, texture => {
        if (disposed) { texture.dispose(); return; }
        texture.colorSpace = T.SRGBColorSpace;
        markMaterial.map = texture;
        markMaterial.color.set('#ffffff');
        markMaterial.needsUpdate = true;
        textures.add(texture);
      }, undefined, () => {});

      const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 256;
      const context = canvas.getContext('2d');
      if (context) {
        context.fillStyle = '#f56800'; context.font = '300 180px "Arial Narrow", Arial, sans-serif'; context.textAlign = 'left'; context.textBaseline = 'middle';
        context.fillText('Combinator', 8, canvas.height / 2, 1008);
        const texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace; textures.add(texture);
        const material = new T.MeshBasicMaterial({ map: texture, transparent: true, side: T.DoubleSide, toneMapped: false });
        material.userData.surface = 'sign'; materials.add(material); options.onMaterial?.(material);
        mesh(sign, new T.PlaneGeometry(.86, .2), material, .2, panelY, .052).name = 'Combinator wordmark';
      }
    }
  }

  // Large slabs, cobbled parking bands and separate worn curb stones read at walking scale.
  ground(0, 0, 130, 64, concrete, -.04, 7);
  ground(0, 0, 116, 12, asphalt, .025, 5);
  for (const z of [-4.95, 4.95]) ground(0, z, 116, 2.05, stone, .032, 3);
  for (const z of [-8, 8]) {
    const pieces = z > 0 ? [{ x: -52, w: 12 }, { x: 12, w: 92 }] : [{ x: 0, w: 116 }];
    for (const piece of pieces) {
      block(group, piece.x, .04, z, piece.w, .24, 3.9, '#acb0a6');
      ground(piece.x, z, piece.w, 3.9, concrete, .165, 3.5);
      for (let x = piece.x - piece.w / 2 + 1; x < piece.x + piece.w / 2; x += 2.4) {
        block(group, x, .171, z, .018, .008, 3.9, '#8f968e');
        block(group, x, .18, z < 0 ? -6.12 : 6.12, 2.36, .23, .26, '#d0cec0');
      }
    }
  }
  // Flat aprons connect the sidewalk to the north door planes at one elevation.
  // No risers, stepped plinths or exterior stair geometry at any venue entrance.
  ground(0, -10.98, 116, 2.1, concrete, .165, 3.5);
  for (let x = -55; x < 56; x += 5) {
    block(group, x, .038, 0, 1.9, .008, .075, '#cbbd8c');
    if (x > -46 && x < -34) continue;
    for (const z of [-3.85, 3.85]) block(group, x, .045, z, .85, .01, .065, '#d8d4bd');
  }
  // Cross-street cut: no continuous facade or raised sidewalk spans Michigan.
  ground(MICHIGAN.x, 19, MICHIGAN.width, 26, asphalt, .035, 5);
  for (const x of [-47.5, -32.5]) {
    ground(x, 21, 3, 22, concrete, .16, 3.5);
    block(group, x < -40 ? -46.1 : -33.9, .17, 21, .25, .22, 22, '#d0cec0');
  }
  ground(-40, 7.6, 12, 3.1, stone, .045, 3);
  for (let i = 0; i < 8; i++) block(group, -45.2 + i * 1.45, .058, 7.6, .75, .012, 2.7, '#dedcd0');
  // Existing crossing across 20th, aligned with the side-street mouth.
  for (let i = 0; i < 7; i++) block(group, -40, .06, -4.7 + i * 1.55, 3.2, .014, .8, '#dedcd0');
  for (const [x, z] of [[-48, 1.3], [-18, -1.4], [7, 1.5], [39, -.8]]) {
    const disk = new T.CylinderGeometry(.37, .37, .025, 24); const cover = mesh(group, disk, color('#56605a'), x, .06, z); cover.name = 'Utility cover';
    for (let i = -2; i <= 2; i++) block(group, x + i * .1, .077, z, .025, .008, .5, '#858b80');
  }
  for (const x of [-28, 4, 33]) for (const z of [-5.85, 5.85]) {
    block(group, x, .055, z, .85, .02, .4, '#515d57');
    for (let i = -3; i <= 3; i++) block(group, x + i * .1, .07, z, .025, .012, .32, '#9a9e90');
  }

  function facade(x: number, w: number, h: number, style: 'office' | 'white' | 'factory', south = false) {
    const addressEntry = style === 'office' ? STREET_ENTRANCES.yc560 : style === 'white' ? STREET_ENTRANCES.yc580 : undefined;
    const addressLabelY = style === 'office' ? 3.4 : 3.55;
    const addressPlaque = style === 'office' ? { y: 5.25, z: 1.4, width: 3.2, height: .68, background: '#f5ead1', foreground: '#17392f', fontWeight: 700, fontScale: .9, borderColor: '#17392f' } : undefined;
    const g = new T.Group(); g.name = addressEntry ? `${addressEntry.address} ${addressEntry.architecture}` : 'Machine-shop brick bays';
    if (addressEntry) { g.userData.address = addressEntry.address; g.userData.addressLabelY = addressLabelY; if (addressPlaque) g.userData.addressPlaque = { ...addressPlaque }; }
    g.position.set(x, 0, south ? 10 : -12); if (south) g.rotation.y = Math.PI; group.add(g);
    if (style === 'white') {
      const entry = STREET_ENTRANCES.yc580;
      const doorX = entry.door.x - x;
      yc580ExteriorSign(g, doorX - 2.65, entry.door.z - g.position.z + .95);
      const addressLabelPosition = { x: doorX - 1.8, y: 3.4, width: .55, height: .35 };
      g.userData.addressLabelPosition = addressLabelPosition;
      const addressLabel=createLabelMesh(entry.address,addressLabelPosition.width,addressLabelPosition.height,'#ede4ce');
      if(addressLabel) addressLabel.name='580 doorway address plaque';
      const url = '/assets/yc580/white580-successor-doorway-open-v01.glb';
      if (typeof window !== 'undefined') {
        let facadeLoadErrorReported=false;
        const reportFacadeLoadError=(message:string)=>{
          if(disposed||facadeLoadErrorReported)return;
          facadeLoadErrorReported=true;
          g.userData.facadeLoadError=message;
          options.onFacadeAssetError?.(message);
        };
        const manager=new T.LoadingManager(undefined,undefined,failedUrl=>reportFacadeLoadError(`Failed to load 580 facade resource: ${failedUrl}`));
        configurePlayerAssetLoading(manager);
        assetTasks.push(new GLTFLoader(manager).loadAsync(url).then(({ scene: model }) => {
          if (disposed) { disposeLoadedAsset(model); return; }
          model.updateMatrixWorld(true);
          const bounds = new T.Box3().setFromObject(model);
          const fit = yc580FacadeFit(bounds,w,g.position.z);
          model.scale.setScalar(fit.scale);
          model.position.copy(fit.position);
          model.name = '580 repaired five-arch facade';
          model.userData.fit = { scale:fit.scale, width:w, frontZ:.1397, doorway:entry.door, openingWidth:.138*fit.scale, openingHeight:(-.085+.34347760677337646)*fit.scale };
          model.traverse(object => { if (object instanceof T.Mesh) { object.castShadow = true; object.receiveShadow = true; } });
          g.add(model);
          loadedAssets.push(model);
          model.updateMatrixWorld(true);
          if(addressLabel){
            const surfaceZ=raycastYc580SurfaceZ(model,g,addressLabelPosition.x,addressLabelPosition.y,addressLabelPosition.width,addressLabelPosition.height);
            const fittedLabelPosition={...addressLabelPosition,z:surfaceZ+.025};
            addressLabel.position.set(fittedLabelPosition.x,fittedLabelPosition.y,fittedLabelPosition.z);
            g.userData.addressLabelPosition=fittedLabelPosition;
            g.add(addressLabel);
          }
        }).catch(error => {
          const message=error instanceof Error?error.message:String(error);
          reportFacadeLoadError(`Facade or address plaque load/fit failed: ${message}`);
        }));
      }
      return g;
    }
    const wall = style === 'office' ? brick : darkBrick;
    block(g, 0, h / 2, -4, w, h, 8, '#9a6752', true);
    plane(g, 0, h / 2, .001, w, h, wall);
    block(g, 0, .52, .08, w, 1.04, .24, style === 'office' ? brick : darkBrick);
    block(g, 0, h - .25, .13, w + .24, .24, .42, style === 'office' ? cornice : sandstone, true);
    block(g, 0, h - .65, .08, w, .12, .25, sandstone);
    const count = Math.floor(w / (style === 'office' ? 3.55 : 4.8));
    for (let i = 0; i < count; i++) {
      const wx = -w / 2 + (i + .5) * w / count;
      if (style === 'office') {
        window(g, wx, 6.15, 1.65, 3.6, green, brick);
        block(g, wx, 3.3, .08, 1.98, 3.1, .14, sandstone);
        block(g, wx, 3.3, .18, 1.7, 2.84, .13, green);
        plane(g, wx, 3.3, .255, 1.44, 2.55, glass, 3);
        block(g, wx, 3.3, .29, .075, 2.64, .06, green); block(g, wx, 3.45, .29, 1.52, .08, .06, green);
        block(g, wx, 10.8, .08, 1.7, .7, .12, sandstone); block(g, wx, 10.8, .15, 1.38, .43, .13, green);
        block(g, wx, .45, .24, 1.1, .65, .12, green);
        block(g, wx, 5.45, .06, .35, .23, .09, '#aa9f7b');
      } else {
        window(g, wx, 1.1, 3.15, h - 2.45, steel, darkBrick, true);
        block(g, wx - w / count / 2 + .15, h / 2, .12, .27, h - .7, .28, darkBrick, true);
      }
    }
    // Cornice dentils and shadow-casting ledges, not flat painted outlines.
    for (let dx = -w / 2 + .3; dx < w / 2; dx += .65) block(g, dx, h - .48, .19, .18, .22, .3, style === 'office' ? cornice : sandstone);
    if (style === 'office') {
      block(g, 0, 1.2, .2, w, .18, .4, sandstone); block(g, 0, 5.7, .11, w, .12, .3, sandstone);
      // Game's separate 560: rusticated arch, voussoirs, columns and recessed door.
      const doorX = -w / 2 + 3.6;
      block(g, doorX, 2.7, .35, 4.4, 5.4, .75, sandstone, true);
      arched(g, doorX, .2, .75, 3.4, 4.6, color('#33463e'));
      arched(g, doorX, .3, .77, 2.9, 4.2, color('#293c34'));
      for (const side of [-1, 1]) plane(g, doorX + side * .67, 1.65, .8, 1.22, 2.6, entryGlass, 1);
      block(g, doorX, 1.65, .84, .07, 2.7, .06, green);
      for(const side of [-1,1])block(g, doorX+side*.18, 1.65, .9, .06, .6, .08, '#e1c79a');
      block(g, doorX, 3.02, .85, 2.4, .055, .12, '#ead9ac');
      for (const dx of [-1.85, 1.85]) { block(g, doorX + dx, 2.35, .85, .35, 4.3, .55, sandstone, true); block(g, doorX + dx, .3, .9, .6, .38, .7, sandstone); }
      for (let i = 0; i <= 10; i++) {
        const a = i * Math.PI / 10;
        block(g, doorX + Math.cos(a) * 1.73, 3.1 + Math.sin(a) * 1.73, .84, .34, .38, .24, sandstone);
      }
      block(g, doorX, 5.25, .8, 4.8, .25, 1.05, sandstone, true);
      label(g, addressEntry!.address, doorX, addressLabelY, .8, .95, .38, '#293c34', '#efe3c9');
      const plaque = addressPlaque!;
      label(g, addressEntry!.address, doorX, plaque.y, plaque.z, plaque.width, plaque.height, plaque.background, plaque.foreground, plaque.fontWeight, plaque.fontScale, plaque.borderColor);
      // The game has no outdoor entry stairs; interior staircases belong to venue modules.
    }
    return g;
  }
  facade(14, 29, 12.3, 'office'); facade(-15, 28, 9.5, 'white');
  facade(43.5, 29, 10.3, 'factory'); facade(-44, 29, 9.7, 'factory');
  for (const { x, width } of SOUTH_FRONTAGES) facade(x, width, 10.9, 'factory', true);

  // Michigan has visible side elevations and a terminating, receding street perspective.
  for (const side of [-1, 1]) {
    // Keep the visible skin just inside the opening, not buried in the adjacent solid.
    const wing = new T.Group(); wing.position.set(-40 + side * 5.98, 0, 21); wing.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2; group.add(wing);
    plane(wing, 0, 4.6, 0, 22, 9.2, darkBrick);
    for (let i = -2; i <= 2; i++) window(wing, i * 4.1, 1.3, 2.6, 6.6);
    block(wing, 0, 9.2, 0, 22, .2, .4, sandstone, true);
  }

  // The white portal is wider than one window bay; brick is not drawn behind it.
  const portal = new T.Group(); portal.name = 'Union Iron Works portal'; portal.position.set(STREET_ENTRANCES.ironworks555.door.x, 0, 10); portal.rotation.y = Math.PI; group.add(portal);
  block(portal, 0, 6, -.4, 18, 12, .7, '#dfd8c5', true);
  plane(portal, 0, 6, .001, 18, 12, plaster);
  arched(portal, 0, .17, .015, 6.9, 9.8, color('#bfb9a6'));
  window(portal, 0, .25, 6.4, 9.3, steel, plaster, false);
  block(portal, 0, 1.8, .18, 6.25, 3.3, .16, steel);
  for (const dx of [-1.45, 1.45]) plane(portal, dx, 1.8, .3, 2.62, 3.05, entryGlass);
  block(portal, 0, 1.8, .35, .09, 3.18, .08, steel);
  for(const side of [-1,1])block(portal, side*.28, 1.65, .41, .065, .65, .09, '#e1c79a');
  block(portal, 0, 3.32, .35, 5.8, .055, .12, '#ead9ac');
  block(portal, 0, 3.6, .28, 6.35, .18, .17, steel);
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    const x = side * (4.5 + i * 1.65);
    block(portal, x, 7.9, .13, 1.25, 3.3, .12, steel); plane(portal, x, 7.9, .2, 1.08, 3.1, glass);
    for (let yy = 6.6; yy < 9.5; yy += .55) block(portal, x, yy, .24, 1.16, .04, .04, steel);
    block(portal, x, 7.9, .24, .035, 3.2, .05, steel);
    block(portal, x, 1.7, .15, 1.25, 2.9, .13, steel); plane(portal, x, 1.8, .24, 1.02, 2.5, glass);
  }
  for (const y of [10.2, 11.6, 11.95]) block(portal, 0, y, .15, 18.5, .16, .42, plaster, true);
  for (let x = -8.8; x < 8.8; x += .32) block(portal, x, 11.4, .17, .11, .22, .23, plaster);
  label(portal, 'UNION   IRON   WORKS   COMPANY', 0, 10.85, .22, 17.7, .78, '#e7dfca');
  label(portal, STREET_ENTRANCES.ironworks555.address, 4, 3.6, .3, 1.3, .4, '#e7dfca');

  group.updateMatrixWorld(true);
  // Bake only this static add-on: one surface draw per material, not per window pane.
  const surfaceBatches = new Map<T.Material, T.BufferGeometry[]>();
  const originals: T.Mesh[] = [];
  group.traverse(o => {
    if (!(o instanceof T.Mesh) || Array.isArray(o.material)) return;
    const geometry = o.geometry.clone().applyMatrix4(o.matrixWorld);
    const bucket = surfaceBatches.get(o.material) ?? []; bucket.push(geometry); surfaceBatches.set(o.material, bucket); originals.push(o);
  });
  for (const [material, parts] of surfaceBatches) {
    const merged = mergeGeometries(parts);
    parts.forEach(p => p.dispose());
    if (!merged) throw new Error('Incompatible Dogpatch surface geometry');
    const surfaceMesh = mesh(group, merged, material, 0, 0, 0); surfaceMesh.name = `Street surface: ${material.userData.surface ?? 'detail'}`;
  }
  originals.forEach(o => o.removeFromParent());
  // Reuse the cube across all facades, baking parent transforms into each instance.
  const instanceBatches: { material: T.Material; shadow: boolean; matrices: T.Matrix4[] }[] = [];
  for (const batch of batches) {
    let bucket = instanceBatches.find(b => b.material === batch.material && b.shadow === batch.shadow);
    if (!bucket) { bucket = { material: batch.material, shadow: batch.shadow, matrices: [] }; instanceBatches.push(bucket); }
    for (const transform of batch.matrices) bucket.matrices.push(new T.Matrix4().multiplyMatrices(batch.parent.matrixWorld, transform));
  }
  for (const batch of instanceBatches) {
    const instances = new T.InstancedMesh(cube, batch.material, batch.matrices.length);
    batch.matrices.forEach((m, i) => instances.setMatrixAt(i, m));
    instances.castShadow = batch.shadow; instances.receiveShadow = true; instances.computeBoundingSphere(); group.add(instances);
  }
  const assetsReady = Promise.all(assetTasks).then(() => undefined);
  return { group, obstacles: STREET_SOLIDS.map(o => ({ ...o })), assetsReady, dispose() {
    if (disposed) return; disposed = true;
    loadedAssets.forEach(disposeLoadedAsset); loadedAssets.length = 0;
    group.traverse(o => { if (o instanceof T.InstancedMesh) o.dispose(); });
    geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); textures.forEach(t => t.dispose()); group.clear();
  } };
}
