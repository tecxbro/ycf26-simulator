import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCompanyBoothIndex,
  CAFE_NAVIGATION_TARGETS,
  CAFE_PHYSICAL_OBSTACLES,
  CAFE_PLACEMENT_EXCLUSIONS,
  createExhibitionLayouts,
  BOOTH_APPROACH_POLICY,
  findNearbyBoothApproach,
  findOccupiedBoothApproach,
  findBoothTarget,
  DEFAULT_VENUE_CONFIGS,
  ExhibitionCapacityError,
  IRON_WORKS_BACKDROP_Z,
  IRON_WORKS_COLUMN_PITCH,
  IRON_WORKS_GRID_ROWS,
  IRON_WORKS_MOVEMENT_MIN_Z,
  IRON_WORKS_ROW_PITCH,
  IRON_WORKS_STAGE_CENTER_Z,
  IRON_WORKS_STAGE_PLACEMENT_EXCLUSION,
  YC580_GROUND_EXHIBIT,
  YC580_GROUND_SHELL_OBSTACLES,
  type ExhibitionRecord,
  type ExhibitionLayout,
  type Point,
  type Rect,
} from '../src/exhibition-module/layout';

const ANCHOR_IDS = ['fixture-company-140', 'fixture-company-41', 'fixture-company-11', 'fixture-company-88'];

function makeRoster(count = 238): ExhibitionRecord[] {
  return Array.from({ length: count }, (_, index) => ({
    id: ANCHOR_IDS[index] ?? `opaque-company-${String(index + 1).padStart(4, '0')}`,
    name: `Fixture company ${String(index + 1).padStart(3, '0')}`,
    summary: null,
    founders: null,
    ycProfileUrl: `https://example.com/companies/fixture-${index + 1}`,
    ...(index === 12 ? { venueId: 'yc-580' } : {}),
  }));
}

function overlaps(a: Rect, b: Rect, clearance = 0): boolean {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 + clearance &&
    Math.abs(a.z - b.z) < (a.d + b.d) / 2 + clearance;
}

function boothRectangles(booth: ExhibitionLayout['booths'][number]): Rect[] {
  const parts = [
    { x: booth.x, z: booth.z, w: booth.boothWidth, d: booth.boothDepth },
    { x: booth.x, z: booth.z + booth.standOffsetZ, w: booth.standWidth, d: booth.standDepth },
    { x: booth.x, z: booth.z + booth.figureOffsetZ, w: booth.figureWidth, d: booth.figureDepth },
  ];
  if (booth.curtainWidth > 0 && booth.curtainDepth > 0) {
    parts.push({ x: booth.x, z: booth.z + booth.curtainOffsetZ, w: booth.curtainWidth, d: booth.curtainDepth });
  }
  return parts;
}

function reachableCells(layout: ExhibitionLayout, start: Point, step = 0.25): Uint8Array {
  const bounds = layout.movementBounds ?? layout.placementBounds;
  const radius = 0.38;
  const minX = -bounds.x;
  const maxX = bounds.x;
  const minZ = bounds.minZ;
  const maxZ = bounds.maxZ;
  const width = Math.round((maxX - minX) / step) + 1;
  const height = Math.round((maxZ - minZ) / step) + 1;
  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  const clear = (x: number, z: number) => {
    if (x < minX + radius || x > maxX - radius || z < minZ + radius || z > maxZ - radius) return false;
    if (layout.walkableZones && !layout.walkableZones.some(zone =>
      Math.abs(x - zone.x) <= zone.w / 2 && Math.abs(z - zone.z) <= zone.d / 2
    )) return false;
    return !layout.obstacles.some(obstacle =>
      Math.abs(x - obstacle.x) < obstacle.w / 2 + radius &&
      Math.abs(z - obstacle.z) < obstacle.d / 2 + radius
    );
  };
  const indexOf = (x: number, z: number) => {
    const column = Math.round((x - minX) / step);
    const row = Math.round((z - minZ) / step);
    return row * width + column;
  };
  assert.ok(clear(start.x, start.z), `${layout.venueId} route start is blocked`);
  const startIndex = indexOf(start.x, start.z);
  visited[startIndex] = 1;
  queue[0] = startIndex;
  let head = 0;
  let tail = 1;
  const moves = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  while (head < tail) {
    const current = queue[head++];
    const column = current % width;
    const row = Math.floor(current / width);
    for (const [dx, dz] of moves) {
      const nextColumn = column + dx;
      const nextRow = row + dz;
      if (nextColumn < 0 || nextColumn >= width || nextRow < 0 || nextRow >= height) continue;
      const next = nextRow * width + nextColumn;
      if (visited[next]) continue;
      const x = minX + nextColumn * step;
      const z = minZ + nextRow * step;
      if (!clear(x, z)) continue;
      visited[next] = 1;
      queue[tail++] = next;
    }
  }
  return visited;
}

function gridIndex(layout: ExhibitionLayout, point: Point, step = 0.25): number {
  const bounds = layout.movementBounds ?? layout.placementBounds;
  const width = Math.round((bounds.x * 2) / step) + 1;
  const column = Math.round((point.x + bounds.x) / step);
  const row = Math.round((point.z - bounds.minZ) / step);
  return row * width + column;
}

test('238 and 236 opaque IDs are assigned exactly once at 40/40/remainder with stable overrides', () => {
  const records = makeRoster();
  const layouts = createExhibitionLayouts(records);
  const allBooths = [...layouts.values()].flatMap(layout => layout.booths);
  assert.deepEqual([...layouts.keys()], ['yc-580', 'yc-560', 'iron-works']);
  assert.equal(allBooths.length, 238);
  assert.equal(new Set(allBooths.map(booth => booth.companyId)).size, records.length);
  assert.deepEqual(new Set(allBooths.map(booth => booth.companyId)), new Set(records.map(record => record.id)));
  assert.equal(layouts.get('yc-580')?.booths.length, 40);
  assert.equal(layouts.get('yc-560')?.booths.length, 40);
  assert.equal(layouts.get('iron-works')?.booths.length, 158);
  assert.equal(layouts.get('yc-580')?.byCompanyId.get('opaque-company-0013')?.venueId, 'yc-580');
  assert.deepEqual(layouts.get('iron-works')?.byCompanyId.get('fixture-company-140')?.approach, { x: -6, z: 3.5 });
  assert.deepEqual(layouts.get('iron-works')?.byCompanyId.get('fixture-company-41')?.approach, { x: 6, z: 3.5 });
  assert.deepEqual(layouts.get('iron-works')?.byCompanyId.get('fixture-company-11')?.approach, { x: -6, z: -6.5 });
  assert.deepEqual(layouts.get('iron-works')?.byCompanyId.get('fixture-company-88')?.approach, { x: 6, z: -6.5 });

  const lookup = buildCompanyBoothIndex(layouts);
  assert.equal(lookup.size, 238);
  assert.equal(lookup.get('opaque-company-0013')?.venueId, 'yc-580');
  const yc580CompanyId = layouts.get('yc-560')!.booths[0].companyId;
  assert.equal(lookup.get(yc580CompanyId)?.venueId, 'yc-560');
  assert.deepEqual(findBoothTarget(lookup.get(yc580CompanyId)!), {
    companyId: yc580CompanyId,
    venueId: 'yc-560',
    approach: lookup.get(yc580CompanyId)!.approach,
    floorY: 3.2,
  });

  const reversed = createExhibitionLayouts([...records].reverse());
  const assignments = (source: typeof layouts) => [...source.values()].flatMap(layout =>
    layout.booths.map(booth => [booth.companyId, booth.venueId, booth.x, booth.z])
  ).sort(([a], [b]) => String(a).localeCompare(String(b)));
  assert.deepEqual(assignments(reversed), assignments(layouts));

  const roster236 = makeRoster(236);
  const layouts236 = createExhibitionLayouts(roster236);
  assert.deepEqual(
    [...layouts236.values()].map(layout => layout.booths.length),
    [40, 40, 156],
  );
  assert.equal(buildCompanyBoothIndex(layouts236).size, 236);
});

test('null roster fields stay explicitly unavailable and only named source founders get placements', () => {
  const layouts = createExhibitionLayouts(makeRoster(1));
  const record = [...layouts.values()].flatMap(layout => layout.booths)[0].record;
  assert.equal(record.summary, 'Company summary unavailable');
  assert.equal(record.summaryLabel, 'Company summary unavailable');
  assert.deepEqual(record.founders, []);
  assert.equal(record.foundersLabel, 'Founder information unavailable');
  const noFounderLayout = layouts.get('iron-works')!;
  const noFounderBooth = noFounderLayout.byCompanyId.get('fixture-company-140')!;
  const reservedFigure = {
    x: noFounderBooth.x,
    z: noFounderBooth.z + noFounderBooth.figureOffsetZ,
    w: noFounderBooth.figureWidth,
    d: noFounderBooth.figureDepth,
  };
  const isReservedFigure = (rect: Rect) => rect.x === reservedFigure.x && rect.z === reservedFigure.z && rect.w === reservedFigure.w && rect.d === reservedFigure.d;
  assert.ok(noFounderLayout.stagingObstacles.some(isReservedFigure));
  assert.ok(!noFounderLayout.boothObstacles.some(isReservedFigure));
  assert.ok(!noFounderLayout.obstacles.some(isReservedFigure));

  const sourceFounder = { name: 'Fixture founder', role: 'Founder', sourceUrl: 'https://example.com/founder' };
  const enriched = createExhibitionLayouts([{ id: 'fixture-enriched', founders: [sourceFounder], summary: 'A sourced paraphrase', summaryState: 'generated_factual_paraphrase_unreviewed' }]);
  const founderBooth = [...enriched.values()].flatMap(layout => layout.booths)[0];
  assert.deepEqual(founderBooth.record.founders, [sourceFounder]);
  assert.equal(founderBooth.record.summaryLabel, 'Source-reported summary · not independently reviewed');
  assert.deepEqual(founderBooth.founderPlacements.map(founder => founder.founder), [sourceFounder]);
  assert.equal(founderBooth.founderPlacements[0].y, founderBooth.floorY);
  const founderLayout = enriched.get('iron-works')!;
  const founderFigure = {
    x: founderBooth.x,
    z: founderBooth.z + founderBooth.figureOffsetZ,
    w: founderBooth.figureWidth,
    d: founderBooth.figureDepth,
  };
  assert.ok(founderLayout.boothObstacles.some(rect => rect.x === founderFigure.x && rect.z === founderFigure.z && rect.w === founderFigure.w && rect.d === founderFigure.d));
});

test('all venue layouts preserve full booth extents, placement exclusions and floor levels', () => {
  const layouts = createExhibitionLayouts(makeRoster());
  for (const layout of layouts.values()) {
    const config = DEFAULT_VENUE_CONFIGS.find(candidate => candidate.id === layout.venueId)!;
    assert.deepEqual(layout.placementBounds, config.placementBounds);
    assert.equal(layout.floorY, config.floorY);
    assert.ok(layout.capacity >= layout.booths.length);
    assert.equal(layout.byCompanyId.size, layout.booths.length);

    for (const booth of layout.booths) {
      assert.equal(booth.floorY, layout.floorY);
      const parts = boothRectangles(booth);
      for (const part of parts) {
        assert.ok(part.x - part.w / 2 >= -layout.placementBounds.x);
        assert.ok(part.x + part.w / 2 <= layout.placementBounds.x);
        assert.ok(part.z - part.d / 2 >= layout.placementBounds.minZ);
        assert.ok(part.z + part.d / 2 <= layout.placementBounds.maxZ);
        assert.ok(!layout.staticObstacles.some(obstacle => overlaps(part, obstacle, 0.12)), `${layout.venueId} booth intersects static scenery`);
        assert.ok(!layout.placementExclusions.some(zone => overlaps(part, zone)), `${layout.venueId} booth occupies a placement-only exclusion`);
      }
      assert.ok(!layout.staticObstacles.some(obstacle => overlaps(booth.approachFootprint, obstacle)), `${layout.venueId} approach overlaps static scenery`);
      assert.ok(!layout.placementExclusions.some(zone => overlaps(booth.approachFootprint, zone)), `${layout.venueId} approach occupies a placement-only exclusion`);
    }

    for (let i = 0; i < layout.booths.length; i++) {
      for (let j = i + 1; j < layout.booths.length; j++) {
        const a = boothRectangles(layout.booths[i]);
        const b = boothRectangles(layout.booths[j]);
        assert.ok(!a.some(left => b.some(right => overlaps(left, right, 0.12))), `${layout.venueId} booth footprints overlap`);
        assert.ok(!a.some(part => overlaps(part, layout.booths[j].approachFootprint)), `${layout.venueId} approach overlaps another booth`);
        assert.ok(!b.some(part => overlaps(part, layout.booths[i].approachFootprint)), `${layout.venueId} approach overlaps another booth`);
        assert.ok(!overlaps(layout.booths[i].approachFootprint, layout.booths[j].approachFootprint, 0.12), `${layout.venueId} approaches overlap`);
      }
    }
  }

  const yc560 = layouts.get('yc-580')!;
  assert.deepEqual(yc560.staticObstacles, DEFAULT_VENUE_CONFIGS[0].staticObstacles);
  assert.equal(yc560.staticObstacles.length, 22);
  assert.ok(yc560.staticObstacles.some(obstacle => obstacle.x === 0 && obstacle.z === -18 && obstacle.w === 18 && obstacle.d === 18));

  const yc580 = layouts.get('yc-560')!;
  assert.equal(yc580.booths.length, 40);
  assert.equal(yc580.floorY, 3.2);
  assert.deepEqual(yc580.spawn, {x:-16,z:1.2});
  assert.deepEqual(yc580.exit, {x:-14,z:1.2});
  assert.ok(yc580.booths.every(booth=>booth.floorY===3.2&&booth.x< -19&&booth.z> -13));
  assert.ok(yc580.placementExclusions.some(zone=>zone.x===-31.5&&zone.w===3.6));

  const ironWorks = layouts.get('iron-works')!;
  for (const collider of CAFE_PHYSICAL_OBSTACLES) {
    assert.ok(ironWorks.staticObstacles.some(obstacle => JSON.stringify(obstacle) === JSON.stringify(collider)));
  }
  assert.equal(CAFE_PHYSICAL_OBSTACLES.length, 12);
  assert.deepEqual(ironWorks.placementExclusions.slice(-2), CAFE_PLACEMENT_EXCLUSIONS);
  assert.ok(!ironWorks.obstacles.some(obstacle => CAFE_PLACEMENT_EXCLUSIONS.some(zone => JSON.stringify(zone) === JSON.stringify(obstacle))));
  assert.deepEqual(ironWorks.byCompanyId.get('fixture-company-41')?.approach, CAFE_NAVIGATION_TARGETS.mnemonicApproach);
  assert.equal(IRON_WORKS_ROW_PITCH, 4.6);
  assert.equal(IRON_WORKS_COLUMN_PITCH, 2.8);
  assert.ok(IRON_WORKS_GRID_ROWS.every((z, index) => index === 0 || Math.abs(IRON_WORKS_GRID_ROWS[index - 1] - z - IRON_WORKS_ROW_PITCH) < 1e-9));
  assert.equal(ironWorks.movementBounds?.minZ, IRON_WORKS_MOVEMENT_MIN_Z);
  assert.equal(ironWorks.staticObstacles.find(obstacle => obstacle.w === 17 && obstacle.d === 5)?.z, IRON_WORKS_STAGE_CENTER_Z);
  assert.equal(ironWorks.staticObstacles.find(obstacle => obstacle.w === 16 && obstacle.d === 0.3)?.z, IRON_WORKS_BACKDROP_Z);
  assert.deepEqual(ironWorks.placementExclusions[1], IRON_WORKS_STAGE_PLACEMENT_EXCLUSION);
  assert.equal(IRON_WORKS_STAGE_CENTER_Z, IRON_WORKS_MOVEMENT_MIN_Z + 6);
});

test('walkable routes reach every booth and cafe target with radius 0.38', () => {
  const layouts = createExhibitionLayouts(makeRoster());
  const yc560 = layouts.get('yc-580')!;
  const reachable560 = reachableCells(yc560, yc560.spawn!);
  assert.ok(reachable560[gridIndex(yc560, yc560.exit!)]);
  for (const booth of yc560.booths) {
    assert.ok(reachable560[gridIndex(yc560, booth.approach)], `580 approach blocked for ${booth.companyId}`);
  }

  const ironWorks = layouts.get('iron-works')!;
  const reachableHall = reachableCells(ironWorks, CAFE_NAVIGATION_TARGETS.hallSpawn);
  const route: Point[] = [
    CAFE_NAVIGATION_TARGETS.cafeDoorway,
    CAFE_NAVIGATION_TARGETS.cafeApproach,
    CAFE_NAVIGATION_TARGETS.orderTablet.playerApproach,
    CAFE_NAVIGATION_TARGETS.northSeat.playerApproach,
    CAFE_NAVIGATION_TARGETS.southSeat.playerApproach,
    CAFE_NAVIGATION_TARGETS.mnemonicApproach,
    CAFE_NAVIGATION_TARGETS.hallExitApproach,
  ];
  for (const point of route) {
    assert.ok(reachableHall[gridIndex(ironWorks, point)], `Iron Works route target unreachable at (${point.x},${point.z})`);
  }
  for (const booth of ironWorks.booths) {
    assert.ok(reachableHall[gridIndex(ironWorks, booth.approach)], `Iron Works approach blocked for ${booth.companyId}`);
  }

  const yc580 = layouts.get('yc-560')!;
  const reachableWing = reachableCells(yc580, yc580.spawn!);
  const safeRoute = [
    {x:-16,z:1.2},{x:-16,z:11.5},{x:-31.5,z:11.5},{x:-31.5,z:0},
  ];
  for (const point of safeRoute) {
    assert.ok(reachableWing[gridIndex(yc580, point)], `560 safe route target unreachable at (${point.x},${point.z})`);
  }
  for (const booth of yc580.booths) {
    assert.ok(reachableWing[gridIndex(yc580, booth.approach)], `560 booth approach blocked for ${booth.companyId}`);
  }
  assert.ok(reachableWing[gridIndex(yc580, yc580.exit!)], '560 safe return anchor is unreachable');
});

test('approach marker selects the nearest booth on the current floor within range', () => {
  const booth = createExhibitionLayouts(makeRoster()).get('yc-580')!.booths[0]!;
  const closer = { ...booth, companyId: 'closer-company', approach: { x: booth.approach.x + 2, z: booth.approach.z } };
  assert.strictEqual(findNearbyBoothApproach([booth, closer], { x: booth.approach.x + 1.8, z: booth.approach.z }, booth.floorY), closer);
  assert.equal(findNearbyBoothApproach([booth], { x: booth.approach.x + 4.51, z: booth.approach.z }, booth.floorY), null);
  assert.equal(findNearbyBoothApproach([booth], booth.approach, booth.floorY + 1), null);
});

test('startup activation circle includes its radius boundary and rejects other floors', () => {
  const booth = createExhibitionLayouts(makeRoster()).get('yc-580')!.booths[0]!;
  const target = { ...booth, approach: { x: 0, z: 0 } };
  const radius = BOOTH_APPROACH_POLICY.activationRadius;
  assert.strictEqual(findOccupiedBoothApproach([target], { x: radius, z: 0 }, target.floorY), target);
  assert.equal(findOccupiedBoothApproach([target], { x: radius + 0.001, z: 0 }, target.floorY), null);
  assert.strictEqual(findOccupiedBoothApproach([target], { x: 0, z: 0 }, target.floorY + BOOTH_APPROACH_POLICY.floorTolerance), target);
  assert.equal(findOccupiedBoothApproach([target], { x: 0, z: 0 }, target.floorY + BOOTH_APPROACH_POLICY.floorTolerance + 0.001), null);
});

test('duplicate IDs, missing three-venue configurations and capacity overflow fail explicitly', () => {
  assert.throws(() => createExhibitionLayouts([{ id: 'duplicate' }, { id: 'duplicate' }]), /Duplicate company id/);
  assert.throws(() => createExhibitionLayouts([{ id: 'bad-venue', venueId: '560' }]), /Unknown venue/);
  assert.throws(() => createExhibitionLayouts(makeRoster(80), [DEFAULT_VENUE_CONFIGS[0]]), /40\/40\/remainder allocation/);

  const tinyVenue = {
    ...DEFAULT_VENUE_CONFIGS[0],
    staticObstacles: [],
    placementExclusions: [],
    anchors: [],
    slotGrid: { columns: [0], rows: [0], boothWidth: 1, boothDepth: 0.5, standWidth: 1, standDepth: 0.1, standOffsetZ: -0.6, approachZ: 2 },
  };
  assert.throws(
    () => createExhibitionLayouts([
      { id: 'one', venueId: 'yc-580' },
      { id: 'two', venueId: 'yc-580' },
    ], [tinyVenue]),
    (error: unknown) => error instanceof ExhibitionCapacityError && /only 1 clear slots/.test(error.message),
  );
});
