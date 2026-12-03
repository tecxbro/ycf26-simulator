import type * as T from 'three';
import {isPresenceTeleport} from './presence-client';
import {isPresencePlayer, type PresencePlayer, type PresenceVenue} from './presence-contract';

const givenNames = ['Alex', 'Ari', 'Casey', 'Drew', 'Emery', 'Frankie', 'Jamie', 'Jordan', 'Kai', 'Lee', 'Morgan', 'Reese', 'Robin', 'Rowan', 'Sage', 'Shay'];
const surnames = ['Ash', 'Banks', 'Brooks', 'Cole', 'Ellis', 'Finch', 'Grey', 'Hale', 'Kim', 'Lane', 'Park', 'Reed', 'Shaw', 'Vale', 'West', 'Wren'];

export function remotePlayerName(id: string) {
  let hash = 2166136261;
  for (const character of id) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return `${givenNames[hash & 15]} ${surnames[(hash >>> 4) & 15]}`;
}

export type RemotePlayerVisual = {object: T.Object3D; presence: PresencePlayer};

export function syncRemotePlayers(
  parent: T.Object3D,
  visuals: Map<string, RemotePlayerVisual>,
  players: readonly PresencePlayer[],
  venueId: PresenceVenue,
  createAvatar: (name: string) => T.Object3D,
  floorY: (player: PresencePlayer) => number,
  disposeAvatar: (object: T.Object3D) => void = () => {},
) {
  const received = new Set<string>();
  for (const player of players) {
    if (!isPresencePlayer(player)) continue;
    received.add(player.id);
    let visual = visuals.get(player.id);
    const snap = !visual || !visual.object.visible || isPresenceTeleport(visual.presence, player);
    if (!visual) {
      visual = {object: createAvatar(remotePlayerName(player.id)), presence: player};
      visuals.set(player.id, visual);
      parent.add(visual.object);
    }
    visual.presence = player;
    visual.object.visible = player.venueId === venueId;
    if (!visual.object.visible) continue;
    if (snap) visual.object.position.set(player.x, floorY(player), player.z);
    visual.object.rotation.y = player.heading;
  }
  for (const [id, visual] of visuals) {
    if (received.has(id)) continue;
    visual.object.removeFromParent();
    visuals.delete(id);
  }
}

export function animateRemotePlayers(
  visuals: ReadonlyMap<string, RemotePlayerVisual>,
  dt: number,
  elapsed: number,
  floorY: (point: PresencePlayer) => number,
  reducedMotion: boolean,
) {
  const blend = 1 - Math.exp(-5 * dt);
  for (const { object, presence } of visuals.values()) {
    if (!object.visible) continue;
    const dx = presence.x - object.position.x;
    const dz = presence.z - object.position.z;
    const moving = Math.hypot(dx, dz) > .03;
    if (dx || dz) {
      object.position.x = moving ? object.position.x + dx * blend : presence.x;
      object.position.z = moving ? object.position.z + dz * blend : presence.z;
      object.position.y = floorY({ ...presence, x: object.position.x, z: object.position.z });
    }
    const legs = object.userData.legs as T.Group[] | undefined;
    if (legs) {
      const step = moving && !reducedMotion ? Math.sin(elapsed * 12) * .3 : 0;
      legs[0].rotation.x = step;
      legs[1].rotation.x = -step;
    }
  }
}
