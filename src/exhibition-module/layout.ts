import ironWorksCafeLayout from './ironWorksCafe-layout.json';
import {YC580_UPSTAIRS_LAYOUT} from '../venues/yc580/venue';

export type VenueId = string;
export type Point = { x: number; z: number };
export type Bounds = { x: number; minZ: number; maxZ: number };
export type Rect = { x: number; z: number; w: number; d: number };

export const DEFAULT_HALL_MOVEMENT_BOUNDS: Readonly<Bounds> = { x: 23, minZ: -52, maxZ: 16 };
export const DEFAULT_HALL_CAMERA_BOUNDS: Readonly<Bounds> = { x: 23.3, minZ: -52.3, maxZ: 16.3 };
const boothApproachRingRadius = 0.8;
const boothApproachRingTubeRadius = 0.06;
const boothApproachRingScale = 0.7;
export const BOOTH_APPROACH_POLICY = {
  cueRange: 4.5,
  ringRadius: boothApproachRingRadius,
  ringTubeRadius: boothApproachRingTubeRadius,
  ringScale: boothApproachRingScale,
  floorTolerance: 0.5,
  activationRadius: (boothApproachRingRadius + boothApproachRingTubeRadius) * boothApproachRingScale,
} as const;

export type RosterFounder = Readonly<Record<string, unknown>>;

export type ExhibitionRecord = {
  id: string;
  layoutOrder?: number;
  name?: string | null;
  summary?: string | null;
  summaryState?: string | null;
  summarySourceUrl?: string | null;
  summarySourceField?: string | null;
  founders?: readonly RosterFounder[] | null;
  sourceUrl?: string | null;
  ycProfileUrl?: string | null;
  websiteUrl?: string | null;
  investUrl?: string | null;
  jobsUrl?: string | null;
  venueId?: VenueId | null;
};

export type NormalizedExhibitionRecord = {
  id: string;
  name: string;
  summary: string;
  summaryLabel: string;
  summaryState?: string;
  summarySourceUrl?: string;
  summarySourceField?: string;
  founders: readonly RosterFounder[];
  foundersLabel: string;
  sourceUrl?: string;
  ycProfileUrl?: string;
  websiteUrl?: string;
  investUrl?: string;
  jobsUrl?: string;
  venueId: VenueId;
};

export type BoothAnchor = {
  companyId: string;
  x: number;
  z: number;
  boothWidth?: number;
  boothDepth?: number;
  standWidth?: number;
  standDepth?: number;
  standOffsetZ?: number;
  approachZ?: number;
  curtainWidth?: number;
  curtainDepth?: number;
  curtainOffsetZ?: number;
  figureWidth?: number;
  figureDepth?: number;
  figureOffsetZ?: number;
};

export type VenueConfig = {
  id: VenueId;
  label: string;
  floorY: number;
  placementBounds: Bounds;
  movementBounds?: Bounds;
  cameraBounds?: Bounds;
  spawn?: Point;
  exit?: Point;
  staticObstacles: readonly Rect[];
  placementExclusions?: readonly Rect[];
  walkableZones?: readonly Rect[];
  anchors?: readonly BoothAnchor[];
  slotGrid?: {
    columns: readonly number[];
    rows: readonly number[];
    boothWidth?: number;
    boothDepth?: number;
    standWidth?: number;
    standDepth?: number;
    standOffsetZ?: number;
    approachZ?: number;
    curtainWidth?: number;
    curtainDepth?: number;
    curtainOffsetZ?: number;
    figureWidth?: number;
    figureDepth?: number;
    figureOffsetZ?: number;
  };
};

export type FounderPlacement = { x: number; y: number; z: number; founder: RosterFounder };
export type FindBoothTarget = Pick<BoothPlacement, 'companyId' | 'venueId' | 'approach' | 'floorY'>;

export type BoothPlacement = {
  companyId: string;
  table: string;
  venueId: VenueId;
  floorY: number;
  x: number;
  z: number;
  row: number;
  column: number;
  boothWidth: number;
  boothDepth: number;
  standWidth: number;
  standDepth: number;
  standOffsetZ: number;
  curtainWidth: number;
  curtainDepth: number;
  curtainOffsetZ: number;
  figureWidth: number;
  figureDepth: number;
  figureOffsetZ: number;
  founderPlacements: readonly FounderPlacement[];
  approach: Point;
  approachFootprint: Rect;
  record: NormalizedExhibitionRecord;
};

export type ExhibitionLayout = {
  venueId: VenueId;
  label: string;
  floorY: number;
  placementBounds: Bounds;
  movementBounds?: Bounds;
  cameraBounds?: Bounds;
  spawn?: Point;
  exit?: Point;
  staticObstacles: Rect[];
  placementExclusions: Rect[];
  walkableZones?: Rect[];
  boothObstacles: Rect[];
  stagingObstacles: Rect[];
  approachObstacles: Rect[];
  obstacles: Rect[];
  booths: BoothPlacement[];
  byCompanyId: Map<string, BoothPlacement>;
  capacity: number;
};

export class ExhibitionCapacityError extends RangeError {
  constructor(venueId: VenueId, requested: number, capacity: number) {
    super(`Venue ${venueId} needs ${requested} booths but only ${capacity} clear slots are available`);
    this.name = 'ExhibitionCapacityError';
  }
}

const COMPACT_GRID_COLUMNS = [-20.2, -17.4, -14.6, -11.8, -9, -6.2, -3.4, 3.4, 6.2, 9, 11.8, 14.6, 17.4, 20.2];
const COMPACT_GRID_ROWS = [12, 7.4, 2.8, -1.8, -6.4, -11, -15.6, -20.2, -24.8, -29.4, -34, -38.6, -43.2, -47.8];
const IRON_WORKS_ROW_COUNT = 26;
const COMPACT_BOOTH_WIDTH = 1.8;
const COMPACT_BOOTH_DEPTH = 0.7;
const COMPACT_STAND_WIDTH = 1.2;
const COMPACT_STAND_DEPTH = 0.12;
const COMPACT_STAND_OFFSET_Z = -2.1;
const COMPACT_CURTAIN_WIDTH = 1.8;
const COMPACT_CURTAIN_DEPTH = 0.25;
const COMPACT_CURTAIN_OFFSET_Z = -2.3;
const COMPACT_FIGURE_WIDTH = 2.2;
const COMPACT_FIGURE_DEPTH = 1.5;
const COMPACT_FIGURE_OFFSET_Z = -1.2;
const COMPACT_APPROACH_Z = 1.7;
const AISLE_WIDTH = 4.4;
const COMPRESSOR_EXCLUSION: Rect = { x: 0, z: -18, w: 18, d: 18 };
export const CAFE_PHYSICAL_OBSTACLES: readonly Rect[] = ironWorksCafeLayout.physicalBlockers.map(({ x, z, w, d }) => ({ x, z, w, d }));
export const CAFE_PLACEMENT_EXCLUSIONS: readonly Rect[] = ironWorksCafeLayout.placementOnlyExclusions.map(({ minX, maxX, minZ, maxZ }) => ({
  x: (minX + maxX) / 2,
  z: (minZ + maxZ) / 2,
  w: maxX - minX,
  d: maxZ - minZ,
}));
export const CAFE_NAVIGATION_TARGETS = ironWorksCafeLayout.targets;

// Clear the legacy backdrop while keeping every full-width founder in front.
const sampleAnchors: BoothAnchor[] = [
  { companyId: 'fixture-company-140', x: -6, z: 0, boothWidth: 2.4, boothDepth: 0.7, standWidth: 1.2, standDepth: 0.12, standOffsetZ: -1.95, approachZ: 3.5 },
  { companyId: 'fixture-company-41', x: 6, z: 0, boothWidth: 2.4, boothDepth: 0.7, standWidth: 1.2, standDepth: 0.12, standOffsetZ: -1.95, approachZ: 3.5 },
  { companyId: 'fixture-company-11', x: -6, z: -10, boothWidth: 2.4, boothDepth: 0.7, standWidth: 1.2, standDepth: 0.12, standOffsetZ: -1.95, approachZ: 3.5 },
  { companyId: 'fixture-company-88', x: 6, z: -10, boothWidth: 2.4, boothDepth: 0.7, standWidth: 1.2, standDepth: 0.12, standOffsetZ: -1.95, approachZ: 3.5 },
];

function rowsAtPitch(front: number, pitch: number, count: number): number[] {
  return Array.from({ length: count }, (_, index) => Number((front - index * pitch).toFixed(1)));
}

export const IRON_WORKS_GRID_ROWS = rowsAtPitch(12, 4.6, IRON_WORKS_ROW_COUNT);
export const IRON_WORKS_ROW_PITCH = 4.6;
export const IRON_WORKS_COLUMN_PITCH = 2.8;
export const IRON_WORKS_MOVEMENT_MIN_Z = IRON_WORKS_GRID_ROWS[IRON_WORKS_GRID_ROWS.length - 1] - 17;

export const YC560_SCENERY_OBSTACLES: readonly Rect[] = [
  COMPRESSOR_EXCLUSION,
  { x: 17.5, z: -46, w: 9, d: 1.6 },
  { x: 21.5, z: -48.5, w: 1, d: 4 },
  { x: 17, z: -50.5, w: 10.2, d: 0.3 },
  { x: 0, z: -46, w: 17, d: 5 },
  { x: 0, z: -49, w: 16, d: 0.3 },
  { x: -16, z: -45.8, w: 8.54, d: 2.1 },
  { x: -16, z: -49, w: 8, d: 0.18 },
  ...[-40, -34].map(z => ({ x: 18.5, z, w: 2.7, d: 2.7 })),
  ...[-52, -36, -20, -4, 12].flatMap(z => [-23, 23].map(x => ({ x, z, w: 1.1, d: 1.1 }))),
  ...[-19.5, 19.5].map(x => ({ x, z: 15, w: 1.8, d: 1.8 })),
];

export const YC580_GROUND_EXHIBIT = {
  floorY: 0,
  bounds: { minX: -13, maxX: 13, minZ: -41, maxZ: -16 },
  crossConnectorBounds: { minX: 2.3, maxX: 13.4, minZ: 11.6, maxZ: 14 },
  northConnectorBounds: { minX: 10.6, maxX: 13.4, minZ: -16, maxZ: 11.6 },
  centralAisleBounds: { minX: -1.8, maxX: 1.8, minZ: -41, maxZ: -16 },
  safeAnchors: { arrival: { x: 12, z: -17.4 }, return: { x: 3, z: 12.2 } },
  safeRoutes: {
    lobbyToWing: [{ x: 0, z: 12.2 }, { x: 12, z: 12.2 }, { x: 12, z: -17.4 }],
    wingAisle: [{ x: 12, z: -17.4 }, { x: 0, z: -17.4 }, { x: 0, z: -39 }],
    wingToLobby: [{ x: 12, z: -17.4 }, { x: 12, z: 12.2 }, { x: 3, z: 12.2 }, { x: 0, z: 12.2 }],
  },
} as const;

export const YC580_GROUND_SHELL_OBSTACLES: readonly Rect[] = [
  { x: 0, z: -41.15, w: 26.3, d: 0.3 },
  { x: -13.15, z: -28.5, w: 0.3, d: 25.3 },
  { x: 13.15, z: -28.5, w: 0.3, d: 25.3 },
  { x: -1.2, z: -15.85, w: 23.6, d: 0.3 },
  { x: -1.55, z: 6, w: 0.16, d: 8.3 },
  { x: 1.55, z: 6, w: 0.16, d: 8.3 },
  { x: -2.25, z: 13, w: 0.22, d: 5.6 },
  { x: 2.25, z: 10.9, w: 0.22, d: 1.4 },
  { x: 2.25, z: 14.9, w: 0.22, d: 1.8 },
  { x: -1.92, z: 15.7, w: 0.66, d: 0.24 },
  { x: 1.92, z: 15.7, w: 0.66, d: 0.24 },
];

function centralAisle(bounds: Bounds): Rect {
  return { x: 0, z: (bounds.minZ + bounds.maxZ) / 2, w: AISLE_WIDTH, d: bounds.maxZ - bounds.minZ };
}

export const IRON_WORKS_STAGE_CENTER_Z = IRON_WORKS_MOVEMENT_MIN_Z + 6;
export const IRON_WORKS_BACKDROP_Z = IRON_WORKS_MOVEMENT_MIN_Z + 3;
export const IRON_WORKS_STAGE_PLACEMENT_EXCLUSION: Rect = {
  x: 0,
  z: IRON_WORKS_MOVEMENT_MIN_Z + 6.5,
  w: 20,
  d: 11,
};

export function createIronWorksVenueConfig(
  minZ = IRON_WORKS_MOVEMENT_MIN_Z,
  rows = IRON_WORKS_GRID_ROWS,
): VenueConfig {
  const movementBounds: Bounds = { x: 23, minZ, maxZ: 16 };
  const roomMinZ = minZ - 2;
  const structureBays = [
    14,
    ...Array.from({ length: Math.floor((4 - minZ) / 12) + 1 }, (_, index) => 4 - index * 12),
  ].sort((a, b) => a - b);
  const planterCoordinates = [-19.5, 19.5].flatMap(x => [roomMinZ + 14, 10]
    .filter(z => x < 0 || z < 0)
    .map(z => ({ x, z, w: 1.8, d: 1.8 })));
  const hallSceneryObstacles: Rect[] = [
    ...sampleAnchors.map(anchor => ({ x: anchor.x, z: anchor.z - 2.3, w: 7.8, d: 0.25 })),
    { x: 0, z: roomMinZ + 8, w: 17, d: 5 },
    { x: 0, z: roomMinZ + 5, w: 16, d: 0.3 },
    { x: -19, z: -27, w: 1.8, d: 8 },
    ...[-31, -24].map(z => ({ x: -15, z, w: 3, d: 2 })),
    ...structureBays.flatMap(z => [-21.8, 21.8].map(x => ({ x, z, w: 0.8, d: 0.8 }))),
    ...planterCoordinates,
  ];
  return {
    id: 'iron-works',
    label: 'Iron Works',
    floorY: 0,
    placementBounds: { ...movementBounds },
    movementBounds,
    cameraBounds: { x: 23.3, minZ: minZ - 0.3, maxZ: 16.3 },
    spawn: { x: 0, z: 11 },
    exit: { x: 0, z: 13 },
    staticObstacles: [...hallSceneryObstacles, ...CAFE_PHYSICAL_OBSTACLES.map(obstacle => ({ ...obstacle }))],
    placementExclusions: [centralAisle(movementBounds), { ...IRON_WORKS_STAGE_PLACEMENT_EXCLUSION, z: minZ + 6.5 }, ...CAFE_PLACEMENT_EXCLUSIONS],
    anchors: sampleAnchors,
    slotGrid: { columns: COMPACT_GRID_COLUMNS, rows, approachZ: 3.1 },
  };
}

export const DEFAULT_VENUE_CONFIGS: readonly VenueConfig[] = [
  {
    id: 'yc-580',
    label: '580 / YC',
    floorY: 0,
    placementBounds: { ...DEFAULT_HALL_MOVEMENT_BOUNDS },
    movementBounds: { ...DEFAULT_HALL_MOVEMENT_BOUNDS },
    cameraBounds: { ...DEFAULT_HALL_CAMERA_BOUNDS },
    spawn: { x: 0, z: 11 },
    exit: { x: 0, z: 13 },
    staticObstacles: [...YC560_SCENERY_OBSTACLES.map(obstacle => ({ ...obstacle }))],
    placementExclusions: [centralAisle(DEFAULT_HALL_MOVEMENT_BOUNDS)],
    slotGrid: { columns: COMPACT_GRID_COLUMNS, rows: COMPACT_GRID_ROWS, approachZ: 3.1 },
  },
  {
    id: 'yc-560',
    label: '560 / YC',
    floorY: YC580_UPSTAIRS_LAYOUT.floorY,
    placementBounds: { x: 44, minZ: -12.95, maxZ: 9.8 },
    movementBounds: { x: 44, minZ: -14.55, maxZ: 15.35 },
    cameraBounds: { x: 46, minZ: -16, maxZ: 18.2 },
    spawn: { x: YC580_UPSTAIRS_LAYOUT.companyHall.entranceApproach.x, z: YC580_UPSTAIRS_LAYOUT.companyHall.entranceApproach.z },
    exit: { x: -14, z: 1.2 },
    staticObstacles: YC580_UPSTAIRS_LAYOUT.companyHall.staticObstacles.map(obstacle=>({...obstacle})),
    placementExclusions: YC580_UPSTAIRS_LAYOUT.companyHall.placementKeepouts.map(obstacle=>({...obstacle})),
    walkableZones: [{x:-29,z:0,w:30,d:26}],
    anchors: [],
    slotGrid: {
      ...YC580_UPSTAIRS_LAYOUT.companyHall.slotGrid,
      columns: [-42.7, -39.9, -37.1, -34.6, -28.4, -25.9, -23.1, -20.3],
      figureWidth: 2.2,
      figureDepth: 1.5,
      boothWidth: 1.8,
      boothDepth: 0.7,
      standWidth: 1.2,
      standDepth: 0.12,
      standOffsetZ: -2.1,
      approachZ: 1.2,
      curtainWidth: 1.8,
      curtainDepth: 0.25,
      curtainOffsetZ: -2.3,
      figureOffsetZ: -1.2,
    },
  },
  createIronWorksVenueConfig(),
];

function clean(value?: string | null): string | undefined {
  const cleaned = value?.trim();
  return cleaned || undefined;
}

function overlap(a: Rect, b: Rect, clearance = 0.12): boolean {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 + clearance &&
    Math.abs(a.z - b.z) < (a.d + b.d) / 2 + clearance;
}

function withinBounds(rect: Rect, bounds: Bounds): boolean {
  return rect.x - rect.w / 2 >= -bounds.x && rect.x + rect.w / 2 <= bounds.x &&
    rect.z - rect.d / 2 >= bounds.minZ && rect.z + rect.d / 2 <= bounds.maxZ;
}

function areaForPoint(point: Point, radius = 0.42): Rect {
  return { x: point.x, z: point.z, w: radius * 2, d: radius * 2 };
}

function normalize(record: ExhibitionRecord, venueId: VenueId): NormalizedExhibitionRecord {
  const name = clean(record.name) ?? 'Company name unavailable';
  const summary = clean(record.summary) ?? 'Company summary unavailable';
  const summaryState = clean(record.summaryState);
  const summarySourceUrl = clean(record.summarySourceUrl);
  const summarySourceField = clean(record.summarySourceField);
  const founders = Array.isArray(record.founders)
    ? record.founders.filter(founder => typeof founder.name === 'string' && Boolean(founder.name.trim()))
    : [];
  const sourceUrl = clean(record.sourceUrl);
  const ycProfileUrl = clean(record.ycProfileUrl);
  const websiteUrl = clean(record.websiteUrl);
  const investUrl = clean(record.investUrl);
  const jobsUrl = clean(record.jobsUrl);
  const summaryIsUnreviewed = summaryState?.toLowerCase().includes('unreviewed') ?? false;
  return {
    id: record.id,
    name,
    summary,
    summaryLabel: clean(record.summary)
      ? summaryIsUnreviewed ? 'Source-reported summary · not independently reviewed' : 'Company summary'
      : summary,
    founders,
    foundersLabel: founders.length ? 'Founder records available' : 'Founder information unavailable',
    ...(summaryState ? { summaryState } : {}),
    ...(summarySourceUrl ? { summarySourceUrl } : {}),
    ...(summarySourceField ? { summarySourceField } : {}),
    ...(sourceUrl ? { sourceUrl } : {}),
    ...(ycProfileUrl ? { ycProfileUrl } : {}),
    ...(websiteUrl ? { websiteUrl } : {}),
    ...(investUrl ? { investUrl } : {}),
    ...(jobsUrl ? { jobsUrl } : {}),
    venueId,
  };
}

function tableRect(anchor: BoothAnchor): Rect {
  return { x: anchor.x, z: anchor.z, w: anchor.boothWidth ?? 6, d: anchor.boothDepth ?? 1.7 };
}

function orderRecords(records: readonly ExhibitionRecord[]): ExhibitionRecord[] {
  const ordered = [...records].sort((a, b) => a.id.localeCompare(b.id));
  const explicit = ordered.filter(record => record.layoutOrder !== undefined);
  const ranks = new Set<number>();
  for (const record of explicit) {
    const rank = record.layoutOrder;
    if (!Number.isInteger(rank) || rank! < 0 || rank! >= records.length || ranks.has(rank!)) {
      throw new RangeError('Explicit booth order values must be unique roster indexes');
    }
    ranks.add(rank!);
  }
  const result = ordered.filter(record => record.layoutOrder === undefined);
  for (const record of explicit.sort((a, b) => a.layoutOrder! - b.layoutOrder!)) {
    result.splice(record.layoutOrder!, 0, record);
  }
  return result;
}

function standRect(anchor: BoothAnchor): Rect {
  return {
    x: anchor.x,
    z: anchor.z + (anchor.standOffsetZ ?? -1.05),
    w: anchor.standWidth ?? 6,
    d: anchor.standDepth ?? 0.2,
  };
}

function curtainRect(x: number, z: number, width: number, depth: number, offsetZ: number): Rect {
  return { x, z: z + offsetZ, w: width, d: depth };
}

function figureRect(x: number, z: number, width: number, depth: number, offsetZ: number): Rect {
  return { x, z: z + offsetZ, w: width, d: depth };
}

function rectanglesForBooth(booth: BoothPlacement): Rect[] {
  const parts = [
    { x: booth.x, z: booth.z, w: booth.boothWidth, d: booth.boothDepth },
    { x: booth.x, z: booth.z + booth.standOffsetZ, w: booth.standWidth, d: booth.standDepth },
  ];
  if (booth.founderPlacements.length) {
    parts.push(figureRect(booth.x, booth.z, booth.figureWidth, booth.figureDepth, booth.figureOffsetZ));
  }
  if (booth.curtainWidth > 0 && booth.curtainDepth > 0) {
    parts.push(curtainRect(booth.x, booth.z, booth.curtainWidth, booth.curtainDepth, booth.curtainOffsetZ));
  }
  return parts;
}

function validateConfig(config: VenueConfig): void {
  if (!config.id.trim() || !config.label.trim()) throw new TypeError('Venue id and label must be non-empty');
  const validBounds = (bounds: Bounds) => bounds.x > 0 && bounds.minZ < bounds.maxZ;
  if (!Number.isFinite(config.floorY) || !validBounds(config.placementBounds) ||
      (config.movementBounds && !validBounds(config.movementBounds)) ||
      (config.cameraBounds && !validBounds(config.cameraBounds))) throw new RangeError(`Invalid bounds for venue ${config.id}`);
  for (const point of [config.spawn, config.exit].filter((item): item is Point => Boolean(item))) {
    const bounds = config.movementBounds ?? config.placementBounds;
    if (Math.abs(point.x) > bounds.x || point.z < bounds.minZ || point.z > bounds.maxZ) {
      throw new RangeError(`Spawn or exit is outside movement bounds for venue ${config.id}`);
    }
  }
}

export type VenueAllocation = Readonly<Record<VenueId, number>>;

export function defaultVenueAllocation(recordCount: number): VenueAllocation {
  if (recordCount < 80) return { 'yc-580': 0, 'yc-560': 0, 'iron-works': recordCount };
  return { 'yc-580': 40, 'yc-560': 40, 'iron-works': recordCount - 80 };
}

function founderPlacements(record: NormalizedExhibitionRecord, x: number, z: number, floorY: number, width: number, offsetZ: number): FounderPlacement[] {
  const count = record.founders.length;
  const columns = Math.min(2, count);
  const rows = Math.ceil(count / 2);
  return record.founders.map((founder, index) => ({
    x: x + (Math.floor(index / 2) === rows - 1 && count % 2 === 1 ? 0 : (index % 2 - (columns - 1) / 2) * 1.15),
    y: floorY,
    z: z + offsetZ + ((rows - 1) / 2 - Math.floor(index / 2)) * 0.95,
    founder,
  }));
}

export function createExhibitionLayouts(
  records: readonly ExhibitionRecord[],
  configs: readonly VenueConfig[] = DEFAULT_VENUE_CONFIGS,
  allocation?: VenueAllocation,
): Map<VenueId, ExhibitionLayout> {
  if (!configs.length) throw new RangeError('At least one venue configuration is required');
  const configById = new Map<VenueId, VenueConfig>();
  for (const config of configs) {
    validateConfig(config);
    if (configById.has(config.id)) throw new Error(`Duplicate venue id: ${config.id}`);
    configById.set(config.id, config);
  }

  const recordById = new Map<string, ExhibitionRecord>();
  for (const record of records) {
    if (!record.id.trim()) throw new TypeError('Roster record IDs must be non-empty');
    if (recordById.has(record.id)) throw new Error(`Duplicate company id: ${record.id}`);
    recordById.set(record.id, record);
  }
  const orderedRecords = orderRecords(records);

  const assigned = new Map<string, VenueId>();
  const counts = new Map(configs.map(config => [config.id, 0]));
  const allDefaultVenuesConfigured = ['yc-580', 'yc-560', 'iron-works'].every(id => configById.has(id));
  if (records.length >= 80 && !allocation && !allDefaultVenuesConfigured) {
    throw new Error('The 40/40/remainder allocation requires yc-580, yc-560, and iron-works configurations');
  }
  const targetAllocation = allocation ?? (allDefaultVenuesConfigured
    ? defaultVenueAllocation(records.length)
    : Object.fromEntries(configs.map((config, index) => [config.id,
      Math.floor(records.length / configs.length) + (index < records.length % configs.length ? 1 : 0)])));
  if (Object.values(targetAllocation).some(count => !Number.isInteger(count) || count < 0) ||
      Object.values(targetAllocation).reduce((sum, count) => sum + count, 0) !== records.length) {
    throw new RangeError('Venue allocation targets must be non-negative integer counts summing to the roster size');
  }
  for (const venueId of Object.keys(targetAllocation)) {
    if (!configById.has(venueId)) throw new Error(`No venue configuration for allocation target ${venueId}`);
  }
  const assign = (companyId: string, venueId: VenueId) => {
    if (!configById.has(venueId)) throw new Error(`Unknown venue ${venueId} assigned to ${companyId}`);
    assigned.set(companyId, venueId);
    counts.set(venueId, counts.get(venueId)! + 1);
  };

  for (const record of records) {
    const override = clean(record.venueId);
    if (override) assign(record.id, override);
  }
  for (const record of records) {
    if (assigned.has(record.id)) continue;
    const anchorVenue = configs.find(config => config.anchors?.some(anchor => anchor.companyId === record.id));
    if (anchorVenue) assign(record.id, anchorVenue.id);
  }
  for (const record of orderedRecords) {
    if (assigned.has(record.id)) continue;
    const target = [...configs].sort((a, b) => {
      const spareA = (targetAllocation[a.id] ?? 0) - counts.get(a.id)!;
      const spareB = (targetAllocation[b.id] ?? 0) - counts.get(b.id)!;
      return spareB - spareA || counts.get(a.id)! - counts.get(b.id)! || a.id.localeCompare(b.id);
    })[0];
    assign(record.id, target.id);
  }

  const tableById = new Map(orderedRecords.map((record, index) => [record.id, String(index + 1).padStart(3, '0')]));
  const layouts = new Map<VenueId, ExhibitionLayout>();

  for (const config of configs) {
    const venueRecords = orderedRecords
      .filter(record => assigned.get(record.id) === config.id)
      .map(record => normalize(record, config.id));
    const anchorsById = new Map((config.anchors ?? []).map(anchor => [anchor.companyId, anchor]));
    const anchorRecords = venueRecords.filter(record => anchorsById.has(record.id));
    const dynamicRecords = venueRecords.filter(record => !anchorsById.has(record.id));
    const staticObstacles = config.staticObstacles.map(obstacle => ({ ...obstacle }));
    const placementExclusions = (config.placementExclusions ?? []).map(zone => ({ ...zone }));
    const boothObstacles: Rect[] = [];
    const stagingObstacles: Rect[] = [];
    const approachObstacles: Rect[] = [];
    const occupiedPhysical: Rect[] = [...staticObstacles];
    const occupiedApproaches: Rect[] = [];
    const booths: BoothPlacement[] = [];

    for (const record of anchorRecords) {
      const anchor = anchorsById.get(record.id)!;
      const table = tableRect(anchor);
      const stand = standRect(anchor);
      const curtain = curtainRect(anchor.x, anchor.z, 0, 0, COMPACT_CURTAIN_OFFSET_Z);
      const figure = figureRect(anchor.x, anchor.z, anchor.figureWidth ?? COMPACT_FIGURE_WIDTH, anchor.figureDepth ?? COMPACT_FIGURE_DEPTH, anchor.figureOffsetZ ?? COMPACT_FIGURE_OFFSET_Z);
      const anchorParts = [table, stand, figure];
      const approach = { x: anchor.x, z: anchor.z + (anchor.approachZ ?? 3.5) };
      const approachArea = areaForPoint(approach);
      if (anchorParts.some(part => !withinBounds(part, config.placementBounds))) throw new RangeError(`Anchor ${record.id} is outside venue ${config.id}`);
      if (anchorParts.some(rect => staticObstacles.some(obstacle => overlap(rect, obstacle)) ||
          placementExclusions.some(zone => overlap(rect, zone, 0)) ||
          boothObstacles.some(obstacle => overlap(rect, obstacle)) ||
          occupiedApproaches.some(approach => overlap(rect, approach)))) throw new RangeError(`Anchor ${record.id} overlaps a venue obstacle`);
      const booth: BoothPlacement = {
        companyId: record.id,
        table: tableById.get(record.id)!,
        venueId: config.id,
        floorY: config.floorY,
        x: anchor.x,
        z: anchor.z,
        row: -1,
        column: -1,
        boothWidth: table.w,
        boothDepth: table.d,
        standWidth: stand.w,
        standDepth: stand.d,
        standOffsetZ: stand.z - anchor.z,
        curtainWidth: curtain.w,
        curtainDepth: curtain.d,
        curtainOffsetZ: curtain.z - anchor.z,
        figureWidth: figure.w,
        figureDepth: figure.d,
        figureOffsetZ: figure.z - anchor.z,
        founderPlacements: founderPlacements(record, anchor.x, anchor.z, config.floorY, figure.w, figure.z - anchor.z),
        approach,
        approachFootprint: approachArea,
        record,
      };
      if (Math.abs(booth.approach.x) > config.placementBounds.x || booth.approach.z < config.placementBounds.minZ ||
          booth.approach.z > config.placementBounds.maxZ || staticObstacles.some(obstacle => overlap(approachArea, obstacle)) ||
          anchorParts.some(part => overlap(approachArea, part)) ||
          placementExclusions.some(zone => overlap(approachArea, zone, 0)) ||
          occupiedPhysical.some(obstacle => overlap(approachArea, obstacle)) ||
          occupiedApproaches.some(other => overlap(approachArea, other))) throw new RangeError(`Anchor approach ${record.id} is blocked`);
      occupiedPhysical.push(...anchorParts);
      occupiedApproaches.push(approachArea);
      boothObstacles.push(table, stand);
      if (booth.founderPlacements.length) boothObstacles.push(figure);
      stagingObstacles.push(figure);
      approachObstacles.push(approachArea);
      booths.push(booth);
    }

    const grid = config.slotGrid ?? { columns: COMPACT_GRID_COLUMNS, rows: COMPACT_GRID_ROWS };
    const width = grid.boothWidth ?? COMPACT_BOOTH_WIDTH;
    const depth = grid.boothDepth ?? COMPACT_BOOTH_DEPTH;
    const standWidth = grid.standWidth ?? COMPACT_STAND_WIDTH;
    const standDepth = grid.standDepth ?? COMPACT_STAND_DEPTH;
    const standOffsetZ = grid.standOffsetZ ?? COMPACT_STAND_OFFSET_Z;
    const approachZ = grid.approachZ ?? COMPACT_APPROACH_Z;
    const curtainWidth = grid.curtainWidth ?? COMPACT_CURTAIN_WIDTH;
    const curtainDepth = grid.curtainDepth ?? COMPACT_CURTAIN_DEPTH;
    const curtainOffsetZ = grid.curtainOffsetZ ?? COMPACT_CURTAIN_OFFSET_Z;
    const figureWidth = grid.figureWidth ?? COMPACT_FIGURE_WIDTH;
    const figureDepth = grid.figureDepth ?? COMPACT_FIGURE_DEPTH;
    const figureOffsetZ = grid.figureOffsetZ ?? COMPACT_FIGURE_OFFSET_Z;
    const availableSlots: Array<{ x: number; z: number; row: number; column: number }> = [];
    for (let row = 0; row < grid.rows.length; row++) {
      for (let column = 0; column < grid.columns.length; column++) {
        const x = grid.columns[column];
        const z = grid.rows[row];
        const table = { x, z, w: width, d: depth };
        const stand = { x, z: z + standOffsetZ, w: standWidth, d: standDepth };
        const curtain = curtainRect(x, z, curtainWidth, curtainDepth, curtainOffsetZ);
        const figure = figureRect(x, z, figureWidth, figureDepth, figureOffsetZ);
        const approach = { x, z: z + approachZ };
        const approachArea = areaForPoint(approach);
        const parts = [table, stand, curtain, figure];
        const outside = parts.some(part => !withinBounds(part, config.placementBounds)) ||
          Math.abs(approach.x) > config.placementBounds.x || approach.z < config.placementBounds.minZ || approach.z > config.placementBounds.maxZ;
        if (outside) continue;
        const conflictsWithExclusion = parts.some(part => placementExclusions.some(zone => overlap(part, zone, 0)));
        const conflictsWithPhysical = parts.some(part => occupiedPhysical.some(obstacle => overlap(part, obstacle)) ||
          occupiedApproaches.some(approach => overlap(part, approach)));
        const blockedApproach = occupiedPhysical.some(obstacle => overlap(approachArea, obstacle)) ||
          parts.some(part => overlap(approachArea, part)) ||
          placementExclusions.some(zone => overlap(approachArea, zone, 0)) ||
          occupiedApproaches.some(other => overlap(approachArea, other));
        if (conflictsWithExclusion || conflictsWithPhysical || blockedApproach) continue;
        const candidate = { x, z, row, column };
        availableSlots.push(candidate);
        occupiedPhysical.push(...parts);
        occupiedApproaches.push(approachArea);
      }
    }

    if (dynamicRecords.length > availableSlots.length) throw new ExhibitionCapacityError(config.id, dynamicRecords.length + anchorRecords.length, availableSlots.length + anchorRecords.length);
    for (let index = 0; index < dynamicRecords.length; index++) {
      const record = dynamicRecords[index];
      const slot = availableSlots[index];
      const approach = { x: slot.x, z: slot.z + approachZ };
      const approachArea = areaForPoint(approach);
      const booth: BoothPlacement = {
        companyId: record.id,
        table: tableById.get(record.id)!,
        venueId: config.id,
        floorY: config.floorY,
        ...slot,
        boothWidth: width,
        boothDepth: depth,
        standWidth,
        standDepth,
        standOffsetZ,
        curtainWidth,
        curtainDepth,
        curtainOffsetZ,
        figureWidth,
        figureDepth,
        figureOffsetZ,
        founderPlacements: founderPlacements(record, slot.x, slot.z, config.floorY, figureWidth, figureOffsetZ),
        approach,
        approachFootprint: approachArea,
        record,
      };
      booths.push(booth);
      boothObstacles.push(...rectanglesForBooth(booth));
      stagingObstacles.push(figureRect(booth.x, booth.z, booth.figureWidth, booth.figureDepth, booth.figureOffsetZ));
      approachObstacles.push(approachArea);
    }

    const obstacles = [...staticObstacles, ...boothObstacles].map(obstacle => ({ ...obstacle }));
    const byCompanyId = new Map(booths.map(booth => [booth.companyId, booth]));
    layouts.set(config.id, {
      venueId: config.id,
      label: config.label,
      floorY: config.floorY,
      placementBounds: { ...config.placementBounds },
      ...(config.movementBounds ? { movementBounds: { ...config.movementBounds } } : {}),
      ...(config.cameraBounds ? { cameraBounds: { ...config.cameraBounds } } : {}),
      ...(config.spawn ? { spawn: { ...config.spawn } } : {}),
      ...(config.exit ? { exit: { ...config.exit } } : {}),
      staticObstacles,
      placementExclusions,
      ...(config.walkableZones ? { walkableZones: config.walkableZones.map(zone => ({ ...zone })) } : {}),
      boothObstacles,
      stagingObstacles,
      approachObstacles,
      obstacles,
      booths,
      byCompanyId,
      capacity: availableSlots.length + anchorRecords.length,
    });
  }

  return layouts;
}

export function buildCompanyBoothIndex(layouts: ReadonlyMap<VenueId, ExhibitionLayout>): Map<string, BoothPlacement> {
  const index = new Map<string, BoothPlacement>();
  for (const layout of layouts.values()) {
    for (const booth of layout.booths) {
      if (index.has(booth.companyId)) throw new Error(`Company ${booth.companyId} has booths in multiple venues`);
      index.set(booth.companyId, booth);
    }
  }
  return index;
}

export function findBoothTarget(booth: BoothPlacement): FindBoothTarget {
  return {
    companyId: booth.companyId,
    venueId: booth.venueId,
    approach: { ...booth.approach },
    floorY: booth.floorY,
  };
}

export function findNearbyBoothApproach(
  booths: readonly BoothPlacement[],
  position: Point,
  floorY: number,
  range: number = BOOTH_APPROACH_POLICY.cueRange,
): BoothPlacement | null {
  let nearest: BoothPlacement | null = null;
  let nearestDistance = range;
  for (const booth of booths) {
    if (Math.abs(booth.floorY - floorY) > BOOTH_APPROACH_POLICY.floorTolerance) continue;
    const distance = Math.hypot(position.x - booth.approach.x, position.z - booth.approach.z);
    if (distance <= range && (nearest === null || distance < nearestDistance)) {
      nearest = booth;
      nearestDistance = distance;
    }
  }
  return nearest;
}

export function findOccupiedBoothApproach(
  booths: readonly BoothPlacement[],
  position: Point,
  floorY: number,
): BoothPlacement | null {
  return findNearbyBoothApproach(booths, position, floorY, BOOTH_APPROACH_POLICY.activationRadius);
}
