import type { YC580UpstairsLayout, YC580VenueMetadata, VenueTransition } from './types';

const entrySpawn = { x: 0, z: 12.2 };
const exitSpawn = { x: 3.1, z: -7.2 };

export const YC580_VENUE = {
  venueId: 'yc-560',
  displayName: '560 Upstairs',
  exterior: {
    center: { x: 14, z: -12 },
    frontage: { material: 'brick', trim: 'green' },
    physicalDoor: { x: 3.1, z: -11.2 },
    entryApproach: { x: 3.1, z: -8.8 },
    safeReturn: exitSpawn,
    outward: { x: 0, z: 1 },
    inward: { x: 0, z: -1 },
    halfWidth: 1.25,
    streetMovementBounds: { minX: -54, maxX: 54, minZ: -9.4, maxZ: 9.3 },
  },
  movementBounds: { minX: -44, maxX: 9.05, minZ: -14.55, maxZ: 15.35 },
  cameraBounds: { minX: -46, maxX: 11.05, minZ: -16, maxZ: 18.2 },
  groundExhibit: {
    floorY: 0,
    bounds: { minX: -13, maxX: 13, minZ: -41, maxZ: -16 },
    crossConnectorBounds: { minX: 2.3, maxX: 13.4, minZ: 11.6, maxZ: 14 },
    northConnectorBounds: { minX: 10.6, maxX: 13.4, minZ: -16, maxZ: 11.6 },
    centralAisleBounds: { minX: -1.8, maxX: 1.8, minZ: -41, maxZ: -16 },
    safeAnchors: {
      arrival: { x: 12, z: -17.4 },
      return: { x: 3, z: 12.2 },
    },
    safeRoutes: {
      lobbyToWing: [{ x: 0, z: 12.2 }, { x: 12, z: 12.2 }, { x: 12, z: -17.4 }],
      wingAisle: [{ x: 12, z: -17.4 }, { x: 0, z: -17.4 }, { x: 0, z: -39 }],
      wingToLobby: [{ x: 12, z: -17.4 }, { x: 12, z: 12.2 }, { x: 3, z: 12.2 }, { x: 0, z: 12.2 }],
    },
  },
  spawn: entrySpawn,
  exit: { x: 0, z: 15.05 },
  portalIds: { entry: 'yc-560-entry', exit: 'yc-560-exit' },
  portals: {
    entry: {
      id: 'yc-560-entry',
      coordinateSpace: 'street',
      position: { x: 3.1, z: -8.8 },
      direction: { x: 0, z: -1 },
      halfWidth: 1.25,
      transition: { venueId: 'yc-560', spawn: entrySpawn, portalId: 'yc-560-entry' },
    },
    exit: {
      id: 'yc-560-exit',
      coordinateSpace: 'yc-560',
      position: { x: 0, z: 15.05 },
      direction: { x: 0, z: 1 },
      halfWidth: 1.25,
      transition: { venueId: 'street', spawn: exitSpawn, portalId: 'yc-560-exit' },
    },
  },
  surface: {
    lowerY: 0,
    upperY: 3.2,
    stairBottomZ: 10,
    stairTopZ: 2,
    stairHalfWidth: 1.35,
  },
} satisfies YC580VenueMetadata;

export const YC580_UPSTAIRS_LAYOUT = {
  floorY: 3.2,
  walkableZones: [
    { id: 'entry-lobby', floorY: 0, bounds: { minX: -2.15, maxX: 2.15, minZ: 10, maxZ: 15.35 } },
    { id: 'stair-top-floor', floorY: 3.2, bounds: { minX: -9.05, maxX: 9.05, minZ: -14.55, maxZ: 2 } },
    { id: 'west-connector', floorY: 3.2, bounds: { minX: -14, maxX: -9.05, minZ: -0.5, maxZ: 2.9 } },
    { id: 'company-hall', floorY: 3.2, bounds: { minX: -44, maxX: -14, minZ: -13, maxZ: 13 } },
  ],
  landingKeepouts: [
    { x: 0, z: 1.2, w: 5.6, d: 3.6 },
    { x: 0, z: 6, w: 4.6, d: 8 },
  ],
  stair: {
    halfWidth: 1.35,
    waypoints: [
      { x: 0, y: 0, z: 10 },
      { x: 0, y: 1.6, z: 6 },
      { x: 0, y: 3.2, z: 2 },
    ],
  },
  companyHall: {
    walkableBounds: { minX: -44, maxX: -14, minZ: -13, maxZ: 13 },
    placementBounds: { minX: -43.6, maxX: -19.4, minZ: -12.8, maxZ: 9.5 },
    entranceDoorway: { minX: -14.3, maxX: -13.9, minZ: -0.5, maxZ: 2.9 },
    entranceApproach: { x: -16, y: 3.2, z: 1.2 },
    staticObstacles: [
      { x: -44.15, z: 0, w: 0.3, d: 26.3 },
      { x: -29, z: -13.15, w: 30, d: 0.3 },
      { x: -29, z: 13.15, w: 30, d: 0.3 },
      { x: -14.15, z: -6.75, w: 0.3, d: 12.5 },
      { x: -14.15, z: 7.95, w: 0.3, d: 10.1 },
    ],
    placementKeepouts: [
      { x: -16, z: 0, w: 4, d: 26 },
      { x: -30, z: 11.5, w: 28, d: 3 },
      { x: -31.5, z: 0, w: 3.6, d: 26 },
    ],
    slotGrid: {
      columns: [-42.7, -39.9, -37.1, -34.3, -28.7, -25.9, -23.1, -20.3],
      rows: [-10.4, -5.8, -1.2, 3.4, 8],
      boothWidth: 1.8,
      boothDepth: 0.7,
      standWidth: 1.2,
      standDepth: 0.12,
      standOffsetZ: -0.68,
      approachZ: 1.2,
      curtainWidth: 1.8,
      curtainDepth: 0.25,
      curtainOffsetZ: -2.3,
      figureOffsetZ: -1.2,
    },
  },
  lounge: {
    bounds: { minX: 3, maxX: 8.45, minZ: -5, maxZ: 1.5 },
    entryDoorway: { minX: 2.9, maxX: 3.1, minZ: -1.2, maxZ: 1.2 },
    cafeteriaDoorway: { minX: 4.5, maxX: 6.9, minZ: -5.15, maxZ: -4.85 },
  },
  cafeteria: { bounds: { minX: 3, maxX: 8.45, minZ: -14.55, maxZ: -5 } },
  safeConnectors: {
    stairToCompanyHall: [
      { x: 0, y: 3.2, z: 2 },
      { x: -2.8, y: 3.2, z: 1.2 },
      { x: -9.05, y: 3.2, z: 1.2 },
      { x: -14, y: 3.2, z: 1.2 },
      { x: -16, y: 3.2, z: 1.2 },
    ],
    companyHallToCentralAisle: [
      { x: -16, y: 3.2, z: 1.2 },
      { x: -16, y: 3.2, z: 11.5 },
      { x: -31.5, y: 3.2, z: 11.5 },
      { x: -31.5, y: 3.2, z: 0 },
    ],
    stairToLounge: [
      { x: 0, y: 3.2, z: 2 },
      { x: 0, y: 3.2, z: 0 },
      { x: 3.8, y: 3.2, z: 0 },
    ],
    loungeToCafeteria: [
      { x: 3.8, y: 3.2, z: 0 },
      { x: 3.8, y: 3.2, z: -3.8 },
      { x: 5.7, y: 3.2, z: -4.5 },
      { x: 5.7, y: 3.2, z: -5.5 },
    ],
  },
} satisfies YC580UpstairsLayout;

export type OnVenueTransition = (event: VenueTransition) => void;

export function transitionForYC580Portal(portalId: 'yc-560-entry' | 'yc-560-exit'): VenueTransition {
  const portal = portalId === 'yc-560-entry' ? YC580_VENUE.portals.entry : YC580_VENUE.portals.exit;
  return { ...portal.transition, spawn: { ...portal.transition.spawn } };
}

export function emitYC580PortalTransition(portalId: 'yc-560-entry' | 'yc-560-exit', onVenueTransition: OnVenueTransition): void {
  onVenueTransition(transitionForYC580Portal(portalId));
}
