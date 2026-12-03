import * as THREE from 'three';

export type IronWorksCafeObstacle = { x: number; z: number; w: number; d: number };

export type IronWorksCafeInteraction = {
  id: 'order-tablet' | 'seat-north' | 'seat-south';
  kind: 'ordering' | 'seating';
  label: string;
  position: { x: number; z: number };
  approach: { x: number; z: number };
};

export function createIronWorksCafe(): {
  root: THREE.Group;
  obstacles: IronWorksCafeObstacle[];
  interactions: IronWorksCafeInteraction[];
  dispose(): void;
} {
  const root = new THREE.Group();
  root.name = 'iron-works-cafe';
  root.userData.designNote = 'Original gameplay siting with reference-informed café motifs.';

  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  const obstacles: IronWorksCafeObstacle[] = [];
  const materialCache = new Map<string, THREE.MeshStandardMaterial>();
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  geometries.add(unitBox);

  function standard(color: string, roughness = .86, metalness = 0, emissive = '#000000', emissiveIntensity = 0) {
    const key = [color, roughness, metalness, emissive, emissiveIntensity].join(':');
    let result = materialCache.get(key);
    if (!result) {
      result = new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive, emissiveIntensity });
      materialCache.set(key, result);
      materials.add(result);
    }
    return result;
  }

  function glass(color: string, opacity: number) {
    const result = new THREE.MeshPhysicalMaterial({
      color,
      metalness: .04,
      roughness: .24,
      transparent: true,
      opacity,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    materials.add(result);
    return result;
  }

  function boxMesh(
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    material: THREE.Material,
    name: string,
    castShadow = true,
  ) {
    const mesh = new THREE.Mesh(unitBox, material);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function box(parent: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, color: string, name: string, castShadow = true) {
    return boxMesh(parent, x, y, z, w, h, d, standard(color), name, castShadow);
  }

  function cylinder(
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    topRadius: number,
    bottomRadius: number,
    height: number,
    material: THREE.Material,
    name: string,
    segments = 12,
  ) {
    const geometry = new THREE.CylinderGeometry(topRadius, bottomRadius, height, segments);
    geometries.add(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function sphere(parent: THREE.Object3D, x: number, y: number, z: number, radius: number, color: string, name: string) {
    const geometry = new THREE.SphereGeometry(radius, 10, 8);
    geometries.add(geometry);
    const mesh = new THREE.Mesh(geometry, standard(color));
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function torus(parent: THREE.Object3D, x: number, y: number, z: number, radius: number, tube: number, material: THREE.Material, name: string) {
    const geometry = new THREE.TorusGeometry(radius, tube, 8, 28);
    geometries.add(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.rotation.y = Math.PI / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function solidWall(x: number, y: number, z: number, w: number, h: number, d: number, color: string, name: string) {
    box(root, x, y, z, w, h, d, color, name);
    obstacles.push({ x, z, w, d });
  }

  const iron = '#303638';
  const ironLight = '#59605e';
  const plaster = '#d0c4af';
  const plasterLight = '#e1d5c0';
  const oak = '#96714d';
  const oakLight = '#bf9868';
  const brass = '#bd925a';
  const seatColor = '#9c6650';
  const lit = standard('#f3b65f', .42, .12, '#f4a346', .72);

  solidWall(17.5, .275, .34, 10.2, .55, .32, plaster, 'north-plaster-wall');
  solidWall(17.5, .275, 11.66, 10.2, .55, .32, plaster, 'south-plaster-wall');
  solidWall(22.72, 1.95, 1.78, .34, 3.9, 3.05, plasterLight, 'east-wall-north-return');
  solidWall(22.72, 1.95, 8.55, .34, 3.9, 6.35, plasterLight, 'east-wall-south-return');

  box(root, 17.5, .63, .57, 9.8, .16, .08, oak, 'north-oak-rail');
  box(root, 17.5, .63, 11.43, 9.8, .16, .08, oak, 'south-oak-rail');

  solidWall(11.55, 2.05, 3.35, .3, 4.1, .26, iron, 'west-entry-north-pier');
  solidWall(11.55, 2.05, 8.65, .3, 4.1, .26, iron, 'west-entry-south-pier');
  box(root, 11.55, 4.14, 6, .32, .3, 5.62, iron, 'west-entry-high-header');
  box(root, 11.54, 3.97, 6, .35, .1, 4.88, oakLight, 'west-entry-wood-inlay');
  box(root, 11.52, .018, 4.05, .16, .036, .12, brass, 'entry-threshold-north');
  box(root, 11.52, .018, 7.95, .16, .036, .12, brass, 'entry-threshold-south');

  const entryPlaque = { x: 11.38, y: 3.55, z: 3.35 };
  const entryPlaqueFaceX = entryPlaque.x - .055;
  box(root, entryPlaque.x, entryPlaque.y, entryPlaque.z, .1, .74, .86, iron, 'entry-logo-plaque');
  torus(root, entryPlaqueFaceX, entryPlaque.y, entryPlaque.z, .2, .02, lit, 'entry-illuminated-round-mark');
  box(root, entryPlaqueFaceX, entryPlaque.y, entryPlaque.z, .04, .28, .04, brass, 'entry-logo-center-stem');
  box(root, entryPlaqueFaceX, entryPlaque.y, entryPlaque.z - .07, .04, .035, .18, brass, 'entry-logo-crossbar');
  box(root, entryPlaqueFaceX, entryPlaque.y, entryPlaque.z + .07, .04, .035, .18, brass, 'entry-logo-crossbar-upper');

  const northRug = box(root, 13.92, .035, 2.7, 3.25, .03, 1.98, '#a9855d', 'north-seating-rug', false);
  northRug.receiveShadow = false;
  const southRug = box(root, 13.92, .035, 9.3, 3.25, .03, 1.98, '#a9855d', 'south-seating-rug', false);
  southRug.receiveShadow = false;

  function tableAndSeat(label: 'north' | 'south', z: number) {
    box(root, 13.08, .8, z, 1.42, .12, 1.18, oakLight, `${label}-table-top`);
    box(root, 13.08, .42, z, .14, .68, .14, ironLight, `${label}-table-pedestal`);
    cylinder(root, 13.08, .09, z, .52, .52, .14, standard(ironLight, .72, .14), `${label}-table-base`);
    obstacles.push({ x: 13.08, z, w: 1.42, d: 1.18 });

    box(root, 14.8, .52, z, .52, .12, .62, seatColor, `${label}-chair-cushion`);
    box(root, 15.05, .87, z, .12, .66, .62, oak, `${label}-chair-back`);
    for (const dx of [-.19, .19]) for (const dz of [-.22, .22]) {
      box(root, 14.8 + dx, .28, z + dz, .055, .48, .055, ironLight, `${label}-chair-leg-${dx}-${dz}`);
    }
    obstacles.push({ x: 14.8, z, w: .58, d: .68 });
  }

  tableAndSeat('north', 2.7);
  tableAndSeat('south', 9.3);

  solidWall(18.48, .61, 6, 1.46, 1.22, 5.42, iron, 'service-counter-base');
  box(root, 18.48, 1.27, 6, 1.72, .12, 5.7, oakLight, 'service-countertop');
  box(root, 18.48, 1.22, 3.33, 1.76, .08, .1, brass, 'counter-front-brass-inlay-north');
  box(root, 18.48, 1.22, 8.67, 1.76, .08, .1, brass, 'counter-front-brass-inlay-south');

  box(root, 17.62, 1.4, 6, .3, .12, .4, ironLight, 'order-tablet-stand');
  const tabletAssembly = new THREE.Group();
  tabletAssembly.name = 'order-tablet-assembly';
  tabletAssembly.position.set(17.59, 1.75, 6);
  tabletAssembly.rotation.set(0, Math.PI / 4, -.42);
  root.add(tabletAssembly);
  box(tabletAssembly, 0, 0, 0, .12, .72, .48, iron, 'order-tablet-body');
  boxMesh(tabletAssembly, -.072, 0, 0, .02, .6, .4, standard('#172025', .48, .06, '#10232c', .22), 'order-tablet-screen', false);
  const tabletUiLight = standard('#e7d6b5', .58, 0, '#66513a', .12);
  const tabletUiAccent = standard('#f3b65f', .42, .12, '#d97824', .5);
  boxMesh(tabletAssembly, -.084, .24, 0, .006, .03, .3, tabletUiAccent, 'order-tablet-ui-header', false);
  boxMesh(tabletAssembly, -.084, .12, 0, .006, .022, .26, tabletUiLight, 'order-tablet-ui-item-1', false);
  boxMesh(tabletAssembly, -.084, .04, -.02, .006, .022, .22, tabletUiLight, 'order-tablet-ui-item-2', false);
  boxMesh(tabletAssembly, -.084, -.04, .02, .006, .022, .24, tabletUiLight, 'order-tablet-ui-item-3', false);
  boxMesh(tabletAssembly, -.084, -.22, 0, .006, .042, .27, tabletUiAccent, 'order-tablet-ui-action', false);
  root.getObjectByName('order-tablet-body')!.userData.interactionId = 'order-tablet';

  box(root, 19.02, 1.4, 6, .58, .06, 2.18, oak, 'pastry-case-base');
  const caseGlass = glass('#e6e5da', .25);
  boxMesh(root, 19.02, 1.66, 4.94, .58, .5, .035, caseGlass, 'pastry-case-end-north', false);
  boxMesh(root, 19.02, 1.66, 7.06, .58, .5, .035, caseGlass, 'pastry-case-end-south', false);
  boxMesh(root, 18.735, 1.66, 6, .025, .5, 2.12, caseGlass, 'pastry-case-customer-glass', false);
  boxMesh(root, 19.305, 1.66, 6, .025, .5, 2.12, caseGlass, 'pastry-case-barista-glass', false);
  boxMesh(root, 19.02, 1.92, 6, .58, .035, 2.12, caseGlass, 'pastry-case-glass-top', false);
  for (let i = 0; i < 5; i++) {
    sphere(root, 19.02, 1.53, 5.25 + i * .37, .11, i % 2 ? '#d4a36a' : '#c47d48', `pastry-${i + 1}`);
  }

  solidWall(22.52, 2.12, 6.55, .28, 4.24, 4.62, iron, 'backbar-display-wall');
  box(root, 21.02, 2.55, 6.42, 3.14, .13, .68, oakLight, 'jar-display-shelf');
  box(root, 21.02, 1.94, 6.08, 3.12, .1, .08, brass, 'backbar-shelf-edge');
  const jarGlass = glass('#e9dfc8', .37);
  const tea = standard('#3c251c', .94);
  for (let i = 0; i < 8; i++) {
    const x = 19.78 + i * .355;
    cylinder(root, x, 2.91, 6.42, .135, .135, .54, jarGlass, `tea-jar-glass-${i + 1}`);
    cylinder(root, x, 2.79, 6.42, .105, .105, .28, tea, `tea-jar-content-${i + 1}`);
    cylinder(root, x, 3.21, 6.42, .145, .145, .075, standard(i % 2 ? '#5b5146' : brass, .5, .22), `tea-jar-lid-${i + 1}`);
  }
  for (let i = 0; i < 7; i++) {
    const z = 5.0 + i * .48;
    box(root, 22.34, 3.3, z, .26, 1.4, .055, oak, `backbar-vertical-slat-${i + 1}`);
  }
  box(root, 22.31, 4.06, 6.44, .3, .08, 4.0, brass, 'backbar-high-brass-rail');

  const columnCollarY = 6.72;
  box(root, 21.8, columnCollarY, 3.43, 1.08, .16, .14, iron, 'existing-column-collar-west');
  box(root, 21.8, columnCollarY, 4.57, 1.08, .16, .14, iron, 'existing-column-collar-east');
  box(root, 21.27, columnCollarY, 4, .14, .16, .98, iron, 'existing-column-collar-north');
  box(root, 22.33, columnCollarY, 4, .14, .16, .98, iron, 'existing-column-collar-south');
  box(root, 21.8, 6.48, 4, 1.36, .08, 1.36, brass, 'existing-column-collar-light', false);

  const interactions: IronWorksCafeInteraction[] = [
    { id: 'order-tablet', kind: 'ordering', label: 'Order at the café tablet', position: { x: 17.59, z: 6 }, approach: { x: 17.02, z: 6 } },
    { id: 'seat-north', kind: 'seating', label: 'North café seat', position: { x: 14.8, z: 2.7 }, approach: { x: 15.58, z: 2.7 } },
    { id: 'seat-south', kind: 'seating', label: 'South café seat', position: { x: 14.8, z: 9.3 }, approach: { x: 15.58, z: 9.3 } },
  ];
  for (const interaction of interactions) {
    const object = root.getObjectByName(interaction.id === 'seat-north' ? 'north-chair-cushion' : interaction.id === 'seat-south' ? 'south-chair-cushion' : 'order-tablet-body');
    if (object) object.userData.interactionId = interaction.id;
  }

  let disposed = false;
  return {
    root,
    obstacles,
    interactions,
    dispose() {
      if (disposed) return;
      disposed = true;
      root.removeFromParent();
      root.clear();
      for (const texture of textures) texture.dispose();
      for (const material of materials) material.dispose();
      for (const geometry of geometries) geometry.dispose();
    },
  };
}
