import type * as T from 'three';
import {isPresencePlayer, type PresencePlayer, type PresenceVenue} from './presence-contract';

export type RemotePlayerVisual = {object: T.Object3D; presence: PresencePlayer};

export function syncRemotePlayers(
  parent: T.Object3D,
  visuals: Map<string, RemotePlayerVisual>,
  players: readonly PresencePlayer[],
  venueId: PresenceVenue,
  createAvatar: () => T.Object3D,
  floorY: (player: PresencePlayer) => number,
) {
  const received = new Set<string>();
  for (const player of players) {
    if (!isPresencePlayer(player)) continue;
    received.add(player.id);
    let visual = visuals.get(player.id);
    if (!visual) {
      visual = {object: createAvatar(), presence: player};
      visuals.set(player.id, visual);
      parent.add(visual.object);
    }
    visual.presence = player;
    visual.object.visible = player.venueId === venueId;
    if (!visual.object.visible) continue;
    visual.object.position.set(player.x, floorY(player), player.z);
    visual.object.rotation.y = player.heading;
  }
  for (const [id, visual] of visuals) {
    if (received.has(id)) continue;
    visual.object.removeFromParent();
    visuals.delete(id);
  }
}
