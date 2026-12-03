import * as THREE from 'three';

export const PLAYER_AVATAR_SHAPE = Object.freeze({
  head: Object.freeze({ position: Object.freeze([0, 1.63, 0] as const), radius: 0.23, widthSegments: 10, heightSegments: 8 }),
  shirt: Object.freeze([
    Object.freeze({ position: Object.freeze([0, 1.13, 0] as const), size: Object.freeze([0.65, 0.72, 0.36] as const), shadow: true }),
    Object.freeze({ position: Object.freeze([-0.43, 1.1, 0] as const), size: Object.freeze([0.17, 0.63, 0.2] as const), shadow: false }),
    Object.freeze({ position: Object.freeze([0.43, 1.1, 0] as const), size: Object.freeze([0.17, 0.63, 0.2] as const), shadow: false }),
  ]),
  legs: Object.freeze([
    Object.freeze({ position: Object.freeze([-0.18, 0.4, 0] as const), size: Object.freeze([0.22, 0.8, 0.25] as const), shadow: true }),
    Object.freeze({ position: Object.freeze([0.18, 0.4, 0] as const), size: Object.freeze([0.22, 0.8, 0.25] as const), shadow: true }),
  ]),
  label: Object.freeze({ position: Object.freeze([0, 1.21, 0.188] as const), size: Object.freeze([0.62, 0.23] as const) }),
});

export type ProceduralAvatarOptions = {
  color: string;
  label: string;
  small?: boolean;
  createHead(parent: THREE.Group, shape: typeof PLAYER_AVATAR_SHAPE.head): THREE.Mesh;
  createBox(parent: THREE.Group, position: readonly [number, number, number], size: readonly [number, number, number], color: string, shadow: boolean): THREE.Mesh;
  createLabel(parent: THREE.Group, label: string, color: string, shape: typeof PLAYER_AVATAR_SHAPE.label): THREE.Mesh;
};

export function createProceduralAvatar(options: ProceduralAvatarOptions): THREE.Group {
  const group = new THREE.Group();
  const head = options.createHead(group, PLAYER_AVATAR_SHAPE.head);
  const shirtMeshes = PLAYER_AVATAR_SHAPE.shirt.map(part => options.createBox(group, part.position, part.size, options.color, part.shadow));
  const legs = PLAYER_AVATAR_SHAPE.legs.map(part => options.createBox(group, part.position, part.size, '#344a45', part.shadow));
  const labelPlane = options.createLabel(group, options.label, options.color, PLAYER_AVATAR_SHAPE.label);
  group.scale.setScalar(options.small ? 0.88 : 1);
  group.userData.legs = legs;
  group.userData.avatarParts = { head, shirtMeshes, legs, labelPlane };
  return group;
}
