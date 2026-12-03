export const PRESENCE_VENUES = ['street', 'yc-560', 'yc-580', 'iron-works'] as const;
export type PresenceVenue = typeof PRESENCE_VENUES[number];

export type PresenceLocation = {
  venueId: PresenceVenue;
  x: number;
  z: number;
  heading: number;
};

export type PresencePlayer = PresenceLocation & { id: string };

const PLAYER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isPresenceVenue(value: unknown): value is PresenceVenue {
  return typeof value === 'string' && (PRESENCE_VENUES as readonly string[]).includes(value);
}

export function isPresencePlayer(value: unknown): value is PresencePlayer {
  if (typeof value !== 'object' || value === null) return false;
  const player = value as Record<string, unknown>;
  return typeof player.id === 'string' && PLAYER_ID.test(player.id)
    && isPresenceVenue(player.venueId)
    && typeof player.x === 'number' && Number.isFinite(player.x) && Math.abs(player.x) <= 10000
    && typeof player.z === 'number' && Number.isFinite(player.z) && Math.abs(player.z) <= 10000
    && typeof player.heading === 'number' && Number.isFinite(player.heading) && Math.abs(player.heading) <= 10000;
}
