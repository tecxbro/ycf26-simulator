export type Point2 = { x: number; z: number };

export type Point3 = Point2 & { y: number };

export type Bounds2 = { minX: number; maxX: number; minZ: number; maxZ: number };

export type VenueObstacle = { x: number; z: number; w: number; d: number };

export type YC580WalkableZone = { id: string; floorY: number; bounds: Bounds2 };

export type YC580UpstairsLayout = {
  floorY: number;
  walkableZones: readonly YC580WalkableZone[];
  landingKeepouts: readonly VenueObstacle[];
  stair: { halfWidth: number; waypoints: readonly Point3[] };
  companyHall: {
    walkableBounds: Bounds2;
    placementBounds: Bounds2;
    entranceDoorway: Bounds2;
    entranceApproach: Point3;
    staticObstacles: readonly VenueObstacle[];
    placementKeepouts: readonly VenueObstacle[];
    slotGrid: {
      columns: readonly number[];
      rows: readonly number[];
      boothWidth: number;
      boothDepth: number;
      standWidth: number;
      standDepth: number;
      standOffsetZ: number;
      approachZ: number;
      curtainWidth: number;
      curtainDepth: number;
      curtainOffsetZ: number;
      figureOffsetZ: number;
    };
  };
  lounge: { bounds: Bounds2; entryDoorway: Bounds2; cafeteriaDoorway: Bounds2 };
  cafeteria: { bounds: Bounds2 };
  safeConnectors: {
    stairToCompanyHall: readonly Point3[];
    companyHallToCentralAisle: readonly Point3[];
    stairToLounge: readonly Point3[];
    loungeToCafeteria: readonly Point3[];
  };
};

export type YC580PortalId = 'yc-560-entry' | 'yc-560-exit';

export type VenueTransition = {
  venueId: 'yc-560' | 'street';
  spawn: Point2;
  portalId: YC580PortalId;
};

export type YC580Portal = {
  id: YC580PortalId;
  coordinateSpace: 'street' | 'yc-560';
  position: Point2;
  direction: Point2;
  halfWidth: number;
  transition: VenueTransition;
};

export type YC580VenueMetadata = {
  venueId: 'yc-560';
  displayName: string;
  exterior: {
    center: Point2;
    frontage: { material: 'brick'; trim: 'green' };
    physicalDoor: Point2;
    entryApproach: Point2;
    safeReturn: Point2;
    outward: Point2;
    inward: Point2;
    halfWidth: number;
    streetMovementBounds: Bounds2;
  };
  movementBounds: Bounds2;
  cameraBounds: Bounds2;
  groundExhibit: {
    floorY: number;
    bounds: Bounds2;
    crossConnectorBounds: Bounds2;
    northConnectorBounds: Bounds2;
    centralAisleBounds: Bounds2;
    safeAnchors: { arrival: Point2; return: Point2 };
    safeRoutes: { lobbyToWing: Point2[]; wingAisle: Point2[]; wingToLobby: Point2[] };
  };
  spawn: Point2;
  exit: Point2;
  portalIds: { entry: YC580PortalId; exit: YC580PortalId };
  portals: { entry: YC580Portal; exit: YC580Portal };
  surface: {
    lowerY: number;
    upperY: number;
    stairBottomZ: number;
    stairTopZ: number;
    stairHalfWidth: number;
  };
};
