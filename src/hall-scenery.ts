import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { HALL_ROOM, HALL_STAGE, HALL_STAGE_CHAIRS, HALL_STRUCTURE_BAYS, HALL_SCENERY_OBSTACLES } from './hall-layout';

/** Original, reference-informed scenery. No models, photographs or fonts are fetched. */
export function createHallScenery() {
  const root = new T.Group();
  root.name = 'industrial-exhibition-hall';
  const geometries = new Set<T.BufferGeometry>();
  const materials = new Set<T.Material>();
  const textures = new Set<T.Texture>();
  const palette = new Map<string, T.MeshStandardMaterial>();
  const unit = new T.BoxGeometry(1, 1, 1); geometries.add(unit);
  const cylinder = new T.CylinderGeometry(1, 1, 1, 16); geometries.add(cylinder);
  const sphere = new T.SphereGeometry(1, 8, 6); geometries.add(sphere);
  function material(color: string, metalness = 0, roughness = .7) {
    const key = `${color}/${metalness}/${roughness}`;
    let m = palette.get(key);
    if (!m) { m = new T.MeshStandardMaterial({ color, metalness, roughness }); palette.set(key, m); materials.add(m); }
    return m;
  }
  const iron = material('#343d3a', .65, .48);
  const brass = material('#a98345', .65, .38);
  const wood = material('#99714e');
  const cream = material('#ede7d6', 0, .4);
  const leaf = material('#65773c');
  const green = material('#435c43', 0, .45);
  function mesh(parent: T.Object3D, geometry: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, w: number, h: number, d: number, shadow = false) {
    const o = new T.Mesh(geometry, m); o.position.set(x, y, z); o.scale.set(w, h, d);
    o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o;
  }
  function box(parent: T.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, m: T.Material, shadow = false) {
    return mesh(parent, unit, m, x, y, z, w, h, d, shadow);
  }
  function round(parent: T.Object3D, x: number, y: number, z: number, r: number, h: number, m: T.Material) {
    return mesh(parent, cylinder, m, x, y, z, r, h, r);
  }
  function beam(parent: T.Object3D, a: T.Vector3, b: T.Vector3, thickness: number, m = iron) {
    const o = box(parent, 0, 0, 0, thickness, a.distanceTo(b), thickness, m);
    o.position.copy(a).add(b).multiplyScalar(.5);
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()); return o;
  }
  let seed = 9173;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  function surface(kind: 'brick' | 'concrete' | 'oak' | 'plaster') {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = kind === 'brick' ? '#aaa08b' : kind === 'oak' ? '#ae845c' : kind === 'plaster' ? '#bcb6a9' : '#868d90';
    ctx.fillRect(0, 0, 512, 512);
    if (kind === 'brick') {
      for (let row = 0; row < 16; row++) for (let col = -1; col < 9; col++) {
        const light = 36 + random() * 15;
        ctx.fillStyle = `hsl(${17 + random() * 8} 25% ${light}%)`;
        ctx.fillRect(col * 64 + row % 2 * 32 + 2, row * 32 + 2, 60, 28);
      }
    }
    for (let i = 0; i < 26000; i++) {
      const v = random() > .5 ? 255 : 0;
      ctx.fillStyle = `rgba(${v},${v},${v},${random() * .075})`;
      ctx.fillRect(random() * 512, random() * 512, kind === 'oak' ? 50 : 2, 1);
    }
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace;
    tx.wrapS = tx.wrapT = T.RepeatWrapping;
    tx.repeat.set(kind === 'brick' ? 18 : kind === 'oak' ? 4 : 12, kind === 'brick' ? 2.5 : kind === 'concrete' ? HALL_ROOM.depth / 4.5 : 16);
    textures.add(tx);
    const m = new T.MeshStandardMaterial({ map: tx, roughness: kind === 'concrete' ? .25 : .85, color: '#ffffff' });
    materials.add(m); return m;
  }
  function sign(parent: T.Object3D, lines: string[], x: number, y: number, z: number, w: number, h: number, bg = '#eee7d5', fg = '#283c32') {
    const c = document.createElement('canvas'); c.width = 1024; c.height = Math.max(64, Math.round(1024 * h / w));
    const ctx = c.getContext('2d')!; ctx.fillStyle = bg; ctx.fillRect(0, 0, c.width, c.height);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = fg;
    lines.forEach((line, i) => {
      const fontSize = Math.min(96, c.height / (lines.length + 1) * (i === 0 ? .8 : .52));
      ctx.font = `${i === 0 ? 600 : 400} ${fontSize}px Arial`;
      ctx.fillText(line, 512, (i + .65) * c.height / lines.length, 940);
    });
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; textures.add(tx);
    const g = new T.PlaneGeometry(w, h); geometries.add(g);
    const m = new T.MeshBasicMaterial({ map: tx, side: T.FrontSide }); materials.add(m);
    const backing = new T.MeshBasicMaterial({ color: bg, side: T.BackSide }); materials.add(backing);
    // A solid blank back, rather than mirrored text, follows the whole panel's rotation.
    const panel = new T.Group(); panel.position.set(x, y, z);
    panel.add(new T.Mesh(g, m), new T.Mesh(g, backing)); parent.add(panel); return panel;
  }
  const concrete = surface('concrete'), brick = surface('brick'), oak = surface('oak');
  const warmLight = new T.MeshBasicMaterial({ color: '#ffd49e' }); materials.add(warmLight);
  const daylight = new T.MeshBasicMaterial({ color: '#d3e1df' }); materials.add(daylight);
  const sky = material('#c6d7d6', .15, .32);
  const glass = new T.MeshStandardMaterial({ color: '#b9d3d0', transparent: true, opacity: .23, metalness: .18, roughness: .2, depthWrite: false }); materials.add(glass);
  const windowCanvas = document.createElement('canvas'); windowCanvas.width = 128; windowCanvas.height = 256;
  const windowContext = windowCanvas.getContext('2d')!;
  const windowGradient = windowContext.createLinearGradient(0, 0, 0, 256);
  windowGradient.addColorStop(0, '#afcee3'); windowGradient.addColorStop(.55, '#edf3e9'); windowGradient.addColorStop(1, '#fff1ca');
  windowContext.fillStyle = windowGradient; windowContext.fillRect(0, 0, 128, 256);
  windowContext.fillStyle = '#ffffff'; windowContext.fillRect(16, 35, 10, 175); windowContext.fillRect(96, 10, 5, 100);
  const windowTexture = new T.CanvasTexture(windowCanvas); windowTexture.colorSpace = T.SRGBColorSpace; textures.add(windowTexture);
  const windowDaylight = new T.MeshBasicMaterial({ map: windowTexture }); materials.add(windowDaylight);

  // Fixed 48-unit width; rear length follows the layout owner's shared bounds.
  box(root, 0, -.19, HALL_ROOM.centerZ, 48, .35, HALL_ROOM.depth, concrete);
  // Low-resolution, softly blended real scene reflections distinguish polished
  // concrete from the rejected cream tile/runway. No external reflection images.
  const floorGeometry = new T.PlaneGeometry(48, HALL_ROOM.depth); geometries.add(floorGeometry);
  const polishedFloor = new Reflector(floorGeometry, { color: '#8c9497', textureWidth: 128, textureHeight: 128, clipBias: .003, multisample: 0 });
  polishedFloor.name = 'polished-concrete-reflections';
  polishedFloor.rotation.x = -Math.PI / 2; polishedFloor.position.set(0, -.008, HALL_ROOM.centerZ);
  const reflectionMaterial = polishedFloor.material as T.ShaderMaterial;
  reflectionMaterial.transparent = true; reflectionMaterial.depthWrite = false;
  reflectionMaterial.vertexShader = reflectionMaterial.vertexShader
    .replace('varying vec4 vUv;', 'varying vec4 vUv; varying vec3 vFloorWorld;')
    .replace('vUv = textureMatrix * vec4( position, 1.0 );', 'vUv = textureMatrix * vec4( position, 1.0 ); vFloorWorld = (modelMatrix * vec4(position, 1.0)).xyz;');
  reflectionMaterial.fragmentShader = reflectionMaterial.fragmentShader
    .replace('varying vec4 vUv;', 'varying vec4 vUv; varying vec3 vFloorWorld;')
    .replace('vec4 base = texture2DProj( tDiffuse, vUv );', `
      vec4 base = texture2DProj(tDiffuse, vUv) * .12;
      base += texture2DProj(tDiffuse, vUv + vec4(.025, 0., 0., 0.) * vUv.w) * .13;
      base += texture2DProj(tDiffuse, vUv - vec4(.025, 0., 0., 0.) * vUv.w) * .13;
      base += texture2DProj(tDiffuse, vUv + vec4(0., .025, 0., 0.) * vUv.w) * .13;
      base += texture2DProj(tDiffuse, vUv - vec4(0., .025, 0., 0.) * vUv.w) * .13;
      base += texture2DProj(tDiffuse, vUv + vec4(.018, .018, 0., 0.) * vUv.w) * .09;
      base += texture2DProj(tDiffuse, vUv + vec4(-.018, .018, 0., 0.) * vUv.w) * .09;
      base += texture2DProj(tDiffuse, vUv + vec4(.018, -.018, 0., 0.) * vUv.w) * .09;
      base += texture2DProj(tDiffuse, vUv - vec4(.018, .018, 0., 0.) * vUv.w) * .09;
      float grazing = pow(1. - abs(normalize(cameraPosition - vFloorWorld).y), 2.);`)
    .replace('vec4( blendOverlay( base.rgb, color ), 1.0 )', 'vec4(mix(color, base.rgb, .65), mix(.045, .19, grazing))');
  root.add(polishedFloor);
  for (let z = HALL_ROOM.minZ; z <= HALL_ROOM.maxZ; z += 12) box(root, 0, -.006, z, 48, .002, .012, material('#737d80'));
  for (let x = -24; x <= 24; x += 12) box(root, x, -.006, HALL_ROOM.centerZ, .012, .002, HALL_ROOM.depth, material('#737d80'));
  // Masonry plinth, plaster upper walls and recessed steel-framed glazing.
  for (const x of [-24, 24]) {
    box(root, x, .475, HALL_ROOM.centerZ, .6, .95, HALL_ROOM.depth, brick, true);
    box(root, x, 12, HALL_ROOM.centerZ, .6, 1, HALL_ROOM.depth, brick);
    box(root, x, 16, HALL_ROOM.centerZ, .6, 1.4, HALL_ROOM.depth, material('#c6bca6'));
    for (let z = 12; z >= HALL_ROOM.minZ + 6; z -= 12) {
      const wall = new T.Group(); wall.position.set(x < 0 ? -23.62 : 23.62, 0, z);
      wall.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; root.add(wall);
      // Original shallow daylight court, not a model of any actual adjacent room.
      // Structures behind transparent glass provide parallax at player eye level.
      box(wall, 0, 6.25, -3.05, 9.4, 10.5, .08, windowDaylight);
      box(wall, 0, .98, -1.6, 9.5, .12, 3, material('#a3ada9'));
      for (const wx of [-4.72, 4.72]) box(wall, wx, 6.25, -1.6, .12, 10.5, 3, material('#b4c1b8'));
      box(wall, 0, 11.48, -1.6, 9.5, .12, 3, material('#c4d0cc'));
      for (const wx of [-3.1, 1.7]) {
        box(wall, wx, 6.25, -2.4, .22, 10.5, .65, material('#8fa39e'));
        box(wall, wx, 4.3, -2.4, 2.2, .12, .65, material('#acbcb4'));
      }
      box(wall, 0, 6.25, -.15, 9.4, 10.5, .04, glass);
      for (const wx of [-4.8, 4.8]) box(wall, wx, 6.25, -.15, .16, 10.5, 1.2, material('#7a7f72'));
      for (const wy of [1, 11.5]) box(wall, 0, wy, -.15, 9.8, .17, 1.2, cream);
      box(wall, 0, 1.05, .12, 9.8, .18, .3, iron);
      for (let wx = -4.8; wx <= 4.8; wx += 1.6) box(wall, wx, 6.25, .1, .065, 10.5, .09, iron);
      for (let wy = 1.1; wy <= 11.4; wy += 1.7) box(wall, 0, wy, .1, 9.6, .055, .09, iron);
      box(wall, 0, 14.1, 0, 10, 1.9, .1, daylight);
      for (const wx of [-5, 0, 5]) box(wall, wx, 14.1, .08, .08, 2, .1, iron);
      box(root, x, 9, z - 6, .9, 18, .9, brick);
    }
    // Close the last partial bay when the tested rear extent is not a 12-unit
    // multiple. Keep these returns beyond the walkable/café boundary.
    const lastBay = 12 - Math.floor((12 - HALL_ROOM.minZ - 6) / 12) * 12;
    const rearReturn = lastBay - 4.9 - HALL_ROOM.minZ;
    box(root, x, 9, HALL_ROOM.minZ + rearReturn / 2, .6, 18, rearReturn, brick, true);
    box(root, x, 9, 17.45, .6, 18, 1.1, brick, true);
  }
  box(root, 0, 5.6, HALL_ROOM.minZ, 48, 11.2, .6, brick);
  box(root, 0, 13, HALL_ROOM.minZ, 48, 3.5, .6, material('#c2bba7'));

  // A shallow scenic gallery suggests the photographed glass-fronted mezzanine.
  // No stairs, access, navigation surface or actual venue circulation are modeled.
  const gallery = new T.Group(); gallery.name = 'non-walkable-glazed-gallery'; root.add(gallery);
  const galleryDeck = material('#535c59', .3, .6), galleryPlaster = material('#d1c9b5');
  const galleryBack = HALL_ROOM.minZ + 4.75, galleryFront = 8;
  const galleryLength = galleryFront - galleryBack, galleryCenter = (galleryFront + galleryBack) / 2;
  for (const side of [-1, 1]) {
    const x = side * 22.2, edge = side * 20.45;
    box(gallery, x, 7.8, galleryCenter, 3.5, .35, galleryLength, galleryDeck);
    box(gallery, edge, 7.8, galleryCenter, .18, .55, galleryLength, iron);
    box(gallery, edge - side * .1, 7.48, galleryCenter, .055, .035, galleryLength - 3, warmLight);
    box(gallery, x, 11.7, galleryCenter, 3.5, .18, galleryLength, galleryDeck);
    box(gallery, side * 23.4, 9.7, galleryCenter, .12, 3.5, galleryLength, galleryPlaster);
    box(gallery, edge, 9.7, galleryCenter, .035, 3.5, galleryLength, glass);
    for (const y of [8.1, 9.25, 11.55]) box(gallery, edge, y, galleryCenter, .12, .095, galleryLength, iron);
    for (let z = galleryBack; z <= galleryFront; z += 4) box(gallery, edge, 9.7, z, .1, 3.8, .075, iron);
    // Recessed interior light bands and partitions add depth without detailed offices.
    for (const z of HALL_STRUCTURE_BAYS.filter(z => z <= 4 && z >= galleryBack + 4)) {
      box(gallery, side * 23.25, 10.9, z, .04, .4, 7.5, warmLight);
      box(gallery, x, 9.6, z - 4, 3.3, 3.2, .07, galleryPlaster);
    }
  }
  box(gallery, 0, 7.8, HALL_ROOM.minZ + 2.5, 41, .35, 4.5, galleryDeck);
  box(gallery, 0, 7.8, HALL_ROOM.minZ + 4.75, 41, .55, .18, iron);
  box(gallery, 0, 7.48, HALL_ROOM.minZ + 4.9, 39, .035, .055, warmLight);
  box(gallery, 0, 9.7, HALL_ROOM.minZ + 4.75, 41, 3.5, .035, glass);
  box(gallery, 0, 11.7, HALL_ROOM.minZ + 2.5, 41, .18, 4.5, galleryDeck);
  for (const y of [8.1, 9.25, 11.55]) box(gallery, 0, y, HALL_ROOM.minZ + 4.8, 41, .095, .12, iron);
  for (let x = -20; x <= 20; x += 4) box(gallery, x, 9.7, HALL_ROOM.minZ + 4.8, .075, 3.8, .1, iron);
  // Complete front volume with a broad open threshold; not a real entrance plan.
  for (const x of [-16, 16]) box(root, x, 5, 18, 16, 10, .6, brick);
  box(root, 0, 13.5, 18, 48, 7, .6, material('#c1b9a4'));
  sign(root, ['20TH STREET', 'BACK TO THE NEIGHBORHOOD'], 0, 6, 17.65, 10, 1.65).rotation.y = Math.PI;

  // Tall cast-iron columns, riveted crane rails, open-web roof trusses.
  for (const z of HALL_STRUCTURE_BAYS) {
    for (const x of [-21.8, 21.8]) {
      box(root, x, .15, z, .8, .3, .8, iron);
      box(root, x, 7.3, z, .28, 14.5, .45, iron, true);
      box(root, x, 7.3, z, .68, 14.5, .12, iron);
      box(root, x, 14.5, z, 1.1, .3, .9, iron);
      for (const y of [1, 6, 12]) for (const dx of [-.22, .22]) mesh(root, sphere, brass, x + dx, y, z + .09, .045, .045, .045);
      beam(root, new T.Vector3(x, 11, z), new T.Vector3(x * .78, 14.8, z), .15);
    }
    box(root, 0, 15, z, 44, .18, .22, iron);
    beam(root, new T.Vector3(-22, 15, z), new T.Vector3(0, 20, z), .22);
    beam(root, new T.Vector3(0, 20, z), new T.Vector3(22, 15, z), .22);
    for (let x = -22; x < 22; x += 5.5) {
      const h = (v: number) => 20 - Math.abs(v) * 5 / 22;
      beam(root, new T.Vector3(x, 15, z), new T.Vector3(x + 2.75, h(x + 2.75), z), .09);
      beam(root, new T.Vector3(x + 2.75, h(x + 2.75), z), new T.Vector3(x + 5.5, 15, z), .09);
    }
    for (const x of [-14, 0, 14]) {
      box(root, x, 13.9, z, .045, 1.8, .045, iron);
      round(root, x, 12.9, z, .5, .12, iron);
      round(root, x, 12.82, z, .4, .025, warmLight);
    }
  }
  for (const x of [-20.8, 20.8]) {
    box(root, x, 12.2, HALL_ROOM.centerZ, .5, .75, HALL_ROOM.depth, material('#b08a39', .55));
    box(root, x, 12.65, HALL_ROOM.centerZ, .85, .12, HALL_ROOM.depth, iron);
  }
  const crane = new T.Group(); crane.name = 'heritage-crane'; root.add(crane);
  box(crane, 0, 12.5, -35, 42, 1.1, 1.2, material('#b08a39', .55), true);
  for (const y of [12.05, 13.05]) box(crane, 0, y, -34.3, 42, .12, .2, iron);
  box(crane, -8, 12, -35, 2.4, .6, 2, iron);
  box(crane, -8, 11.1, -35, .07, 1.8, .07, iron);
  const hookGeometry = new T.TorusGeometry(.35, .085, 6, 14, Math.PI * 1.5); geometries.add(hookGeometry);
  const hook = new T.Mesh(hookGeometry, iron); hook.position.set(-8, 10, -35); hook.rotation.z = -.6; crane.add(hook);
  sign(crane, ['UNION IRON WORKS  /  HERITAGE HALL'], 0, 12.5, -34.36, 22, .7, '#b08a39', '#302f26');
  // Roof strips at the edges and glazed central lantern preserve open sightlines.
  for (const x of [-14.5, 14.5]) {
    const roof = box(root, x, 17, HALL_ROOM.centerZ, 19.5, .12, HALL_ROOM.depth, material('#766c57'));
    roof.castShadow = true;
    roof.rotation.z = x < 0 ? .223 : -.223;
  }
  box(root, 0, 20.15, HALL_ROOM.centerZ, 10, .1, HALL_ROOM.depth, daylight);
  for (const x of [-5, 5]) box(root, x, 19.4, HALL_ROOM.centerZ, .1, 1.5, HALL_ROOM.depth, sky);
  for (let z = HALL_ROOM.minZ; z <= HALL_ROOM.maxZ; z += 6) box(root, 0, 20.05, z, 10.2, .12, .1, iron);

  // Quiet presentation area at the far end, leaving the aisle and booths clear.
  const stage = new T.Group(); stage.name = 'presentation-stage'; root.add(stage);
  box(stage, 0, .25, HALL_STAGE.z, 17, .5, 5, material('#555a52'));
  const stageBackdrop=box(stage, 0, 4.2, HALL_STAGE.backdropZ, 16, 6.8, .2, green);
  stageBackdrop.name='hall-stage-backdrop'; stageBackdrop.userData.cameraOccluder=true;
  const markBackdropFace=(object:T.Object3D)=>{if(object instanceof T.Mesh)object.userData.cameraOccluder=true;};
  const stageSign = sign(stage, ['YC F26 DEMO DAY'], 0, 4.7, HALL_STAGE.backdropZ + .15, 14.5, 4.2, '#304336', '#ff8542');
  stageSign.name = 'demo-day-stage-sign';
  stageSign.traverse(markBackdropFace);
  const stageSeating = new T.Group();
  stageSeating.name = 'stage-seating';
  root.add(stageSeating);
  const seatCushion = material('#737c67');
  for (const { x, z } of HALL_STAGE_CHAIRS) {
    box(stageSeating, x, .52, z, .62, .12, .52, seatCushion);
    box(stageSeating, x, .87, z + .26, .62, .66, .12, oak);
    for (const dx of [-.25, .25]) for (const dz of [-.2, .2]) {
      box(stageSeating, x + dx, .25, z + dz, .055, .5, .055, iron);
    }
  }
  box(stage, -5.6, 1.25, HALL_STAGE.z + .5, 1, 1.8, .8, wood, true);
  // Wall-mounted wayfinding stays clear of the exterior camera corridor.
  const directory = new T.Group(); directory.name = 'hall-directory';
  directory.position.set(-23.45, 0, 7); directory.rotation.y = Math.PI / 2; root.add(directory);
  sign(directory, ['EXHIBITION', 'MEET THE FOUNDERS'], 0, 5.3, 0, 7, 1.5);
  sign(directory, ['DIRECTORY', 'COMPANY BOOTHS  /  FOUNDERS', 'CAFÉ  /  LOUNGE  /  PRESENTATIONS'], 0, 3.1, 0, 7, 2.4);
  sign(root, ['UNOFFICIAL SIMULATION  /  ORIGINAL EXHIBITION LAYOUT'], 0, 2, HALL_ROOM.minZ + .4, 21, .6, '#c3b69d', '#3b4339');

  function planter(x: number, z: number) {
    round(root, x, .42, z, .7, .8, material('#aa9677'));
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2;
      const o = mesh(root, sphere, leaf, x + Math.sin(a) * .4, 1.6 + i % 3 * .35, z + Math.cos(a) * .4, .28, 1.1, .28);
      o.rotation.z = Math.sin(a) * .5;
    }
  }
  for (const x of [-19.5, 19.5]) for (const z of [HALL_ROOM.minZ + 14, 10]) if (x < 0 || z < 0) planter(x, z);
  // ExhibitionRenderer alone owns booth curtains and their runtime colliders.
  // Lounge occupies the unused west wing; no invented attendees.
  box(root, -16, .02, -27, 10, .025, 16, material('#9a9d86'));
  box(root, -19, .53, -27, 1.6, 1, 8, green, true);
  box(root, -19.5, 1.1, -27, .4, 1.1, 8, green);
  for (const z of [-31, -24]) {
    box(root, -15, .7, z, 2.8, .12, 1.8, oak, true);
    for (const dx of [-1, 1]) box(root, -15 + dx, .35, z, .1, .7, 1.5, iron);
    box(root, -15, .8, z, .5, .02, .7, cream);
  }
  const loungeSign = new T.Group(); loungeSign.name = 'hall-lounge-sign';
  loungeSign.position.set(-23.45, 0, -27); loungeSign.rotation.y = Math.PI / 2; root.add(loungeSign);
  sign(loungeSign, ['THE COMMON ROOM', 'GOOD IDEAS NEED ROOM TO BREATHE.'], 0, 3, 0, 9, 1.7);

  // Reserved café footprint x11.3..23,z.1..11.9. The dedicated café module owns
  // its customer space, doorway, art and collision; this shell adds none of those.

  // Batch repeated static primitives per parent while retaining named landmarks.
  // In particular, truss webs, rivets and mullions need not cost a draw call each.
  function batchPrimitives(parent: T.Object3D) {
    // Flatten anonymous static groups so all window bays can share draw calls.
    for (const child of [...parent.children]) {
      if (!(child instanceof T.Group) || child.name) continue;
      child.updateMatrix();
      for (const grandchild of [...child.children]) { grandchild.applyMatrix4(child.matrix); parent.add(grandchild); }
      parent.remove(child);
    }
    const buckets = new Map<string, T.Mesh[]>();
    for (const child of [...parent.children]) {
      batchPrimitives(child);
      if (!(child instanceof T.Mesh) || child instanceof T.InstancedMesh ||
          ![unit, cylinder, sphere].includes(child.geometry) || Array.isArray(child.material)) continue;
      const key = `${child.geometry.uuid}/${child.material.uuid}/${child.castShadow}/${child.receiveShadow}`;
      const bucket = buckets.get(key) || []; bucket.push(child); buckets.set(key, bucket);
    }
    for (const meshes of buckets.values()) {
      if (meshes.length < 2) continue;
      const first = meshes[0];
      const batch = new T.InstancedMesh(first.geometry, first.material, meshes.length);
      batch.castShadow = first.castShadow; batch.receiveShadow = first.receiveShadow;
      meshes.forEach((m, i) => { m.updateMatrix(); batch.setMatrixAt(i, m.matrix); parent.remove(m); });
      batch.instanceMatrix.needsUpdate = true; parent.add(batch);
    }
  }
  batchPrimitives(root);

  // Instanced meshes share unit geometries/materials and are disposed once.
  let disposed = false;
  return {
    root,
    obstacles: HALL_SCENERY_OBSTACLES.map(o => ({ ...o })),
    dispose() {
      if (disposed) return; disposed = true;
      root.removeFromParent();
      root.traverse(o => { if (o instanceof T.InstancedMesh) o.dispose(); });
      polishedFloor.dispose();
      textures.forEach(t => t.dispose()); materials.forEach(m => m.dispose()); geometries.forEach(g => g.dispose());
      root.clear();
    },
  };
}
