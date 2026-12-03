import {isPresencePlayer, type PresenceLocation, type PresencePlayer} from './presence-contract';

export const PRESENCE_HEARTBEAT_INTERVAL_MS = 1000;
export const PRESENCE_TELEPORT_DISTANCE = 8;
export const PRESENCE_REQUEST_TIMEOUT_MS = 3000;
export const PRESENCE_FAILURE_CLEAR_THRESHOLD = 3;

export function presenceEndpointForProtocol(endpoint: string | undefined, protocol: string) {
  return protocol.toLowerCase() === 'file:' ? undefined : endpoint;
}

type PresenceClientOptions = {
  endpoint: string;
  onPlayers: (players: PresencePlayer[]) => void;
  playerId?: string;
  fetcher?: typeof fetch;
  intervalMs?: number;
  requestTimeoutMs?: number;
  failureClearThreshold?: number;
};

function createAnonymousId() {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map(value => value.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function isPresenceTeleport(previous: PresenceLocation | null, next: PresenceLocation) {
  return previous === null || previous.venueId !== next.venueId
    || Math.hypot(next.x - previous.x, next.z - previous.z) > PRESENCE_TELEPORT_DISTANCE;
}

export function createPresenceClient({endpoint,onPlayers,playerId=createAnonymousId(),fetcher=fetch,intervalMs=PRESENCE_HEARTBEAT_INTERVAL_MS,requestTimeoutMs=PRESENCE_REQUEST_TIMEOUT_MS,failureClearThreshold=PRESENCE_FAILURE_CLEAR_THRESHOLD}:PresenceClientOptions) {
  const base = endpoint.replace(/\/+$/, '');
  let location: PresenceLocation | null = null;
  let lastSent: PresenceLocation | null = null;
  let inFlight = false;
  let sendImmediately = false;
  let stopped = false;
  let requestId = 0;
  let consecutiveFailures = 0;
  let hasSnapshot = false;

  async function heartbeat() {
    if (stopped || !location) return;
    if (inFlight) {
      sendImmediately = true;
      return;
    }
    inFlight = true;
    sendImmediately = false;
    const sentLocation = location;
    const currentRequestId = ++requestId;
    const controller = new AbortController();
    let timedOut = false;
    let timeout: ReturnType<typeof globalThis.setTimeout> | undefined;
    const request = (async() => {
      const response = await fetcher(`${base}/heartbeat`, {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({id: playerId, ...sentLocation}),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error('presence request failed');
      const payload: unknown = await response.json();
      if (timedOut || stopped || currentRequestId !== requestId) return null;
      if (typeof payload !== 'object' || payload === null) throw new Error('invalid presence snapshot');
      const current = location;
      if (!current) return null;
      const players = (payload as {players?: unknown}).players;
      if (!Array.isArray(players)) throw new Error('invalid presence snapshot');
      return players.filter((player): player is PresencePlayer => isPresencePlayer(player)
        && player.id !== playerId && player.venueId === current.venueId);
    })();
    const deadline = new Promise<never>((_, reject) => {
      timeout = globalThis.setTimeout(() => {
        timedOut = true;
        controller.abort();
        reject(new Error('presence request timed out'));
      }, requestTimeoutMs);
    });
    try {
      const players = await Promise.race([request, deadline]);
      if (players === null || stopped || currentRequestId !== requestId) return;
      consecutiveFailures = 0;
      hasSnapshot = players.length > 0;
      onPlayers(players);
      lastSent = sentLocation;
    } catch {
      if (!stopped && currentRequestId === requestId) {
        requestId++;
        consecutiveFailures++;
        if (consecutiveFailures >= failureClearThreshold && hasSnapshot) {
          hasSnapshot = false;
          onPlayers([]);
        }
      }
    } finally {
      if (timeout !== undefined) globalThis.clearTimeout(timeout);
      inFlight = false;
      if (sendImmediately && !stopped) void heartbeat();
    }
  }

  const timer = globalThis.setInterval(() => { void heartbeat(); }, intervalMs);

  return {
    update(next: PresenceLocation) {
      if (stopped) return;
      const previous = location;
      location = {...next};
      if (isPresenceTeleport(lastSent ?? previous, location)) void heartbeat();
    },
    stop() {
      if (stopped) return;
      stopped = true;
      requestId++;
      globalThis.clearInterval(timer);
      sendImmediately = false;
      onPlayers([]);
      const controller = new AbortController();
      const timeout = globalThis.setTimeout(() => controller.abort(), requestTimeoutMs);
      void Promise.resolve()
        .then(() => fetcher(`${base}/leave`, {
          method: 'POST',
          headers: {'content-type': 'application/json'},
          body: JSON.stringify({id: playerId}),
          keepalive: true,
          signal: controller.signal,
        }))
        .catch(() => {})
        .finally(() => globalThis.clearTimeout(timeout));
    },
  };
}
