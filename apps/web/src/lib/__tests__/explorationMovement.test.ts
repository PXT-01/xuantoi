import { describe, expect, it } from 'vitest';
import {
  distanceBetween,
  findWalkingPath,
  isWalkable,
  LANDMARK_POINTS,
  movePlayer,
  nearestWalkablePoint,
  SPAWN_POINT,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type Point,
  type WalkableMap,
} from '../explorationMovement';
import { EXPLORATION_MAPS, HAU_SON, INTERACTION_RANGE, explorationPath, explorationRoute } from '../explorationWorld';

describe('Regional routes', () => {
  it('uses the four actual gates between Hang Sơn Cốc and Kim Sơn, including the way back', () => {
    const route = explorationRoute('hang-son-coc', 'kim-son-thien-lo');
    expect(route.map((road) => road.gate.key)).toEqual(['cave-exit', 'courtyard', 'foothill-market', 'forge-road']);
    expect(explorationRoute('kim-son-thien-lo', 'hang-son-coc').map((road) => road.to.key))
      .toEqual(['phuong-thi', 'hoa-thien', 'son-coc', 'hang-son-coc']);
  });

  it('connects every pair using only gates in the current area and handles unknown destinations', () => {
    for (const source of EXPLORATION_MAPS) {
      for (const target of EXPLORATION_MAPS) {
        const route = explorationRoute(source.key, target.key);
        let currentArea = source;
        for (const road of route) {
          expect(road.from).toBe(currentArea);
          expect(currentArea.landmarks).toContain(road.gate);
          expect(road.gate.to).toBe(explorationPath(road.to.key));
          currentArea = road.to;
        }
        expect(currentArea).toBe(target);
      }
    }
    expect(explorationRoute('hoa-thien', 'unknown')).toEqual([]);
    expect(explorationRoute('unknown', 'hoa-thien')).toEqual([]);
  });
});

function followRoute(start: Point, waypoints: readonly Point[], map?: WalkableMap): Point {
  let position = start;
  for (const destination of waypoints) {
    // Exercise the same incremental pixel movement the scene uses.
    for (let turn = 0; turn < 200 && distanceBetween(position, destination) > 0.001; turn += 1) {
      const step = Math.min(1, 9 / distanceBetween(position, destination));
      position = movePlayer(position, {
        x: (destination.x - position.x) * step,
        y: (destination.y - position.y) * step,
      }, map);
      expect(isWalkable(position, map)).toBe(true);
    }
    expect(distanceBetween(position, destination)).toBeLessThan(0.001);
  }
  return position;
}

describe('Hoa Thiên exploration movement', () => {
  it('allows walking on the approach and immobilizes zero displacement', () => {
    expect(isWalkable(SPAWN_POINT)).toBe(true);
    expect(movePlayer(SPAWN_POINT, { x: 0, y: 0 })).toEqual(SPAWN_POINT);
    expect(movePlayer(SPAWN_POINT, { x: 0, y: -40 })).toEqual({ x: 600, y: 595 });
  });

  it('keeps diagonal movement on the walkway while allowing it to slide along an edge', () => {
    const start = { x: 185, y: 395 };
    const next = movePlayer(start, { x: 42, y: 32 });
    expect(isWalkable(start)).toBe(true);
    expect(isWalkable(next)).toBe(true);
    expect(next.x).toBeCloseTo(227);
    expect(next.y).toBeLessThan(410);
  });

  it('does not cross blocked terrain during a large displacement', () => {
    const start = { x: 600, y: 635 };
    const next = movePlayer(start, { x: WORLD_WIDTH, y: 0 });
    expect(isWalkable(next)).toBe(true);
    expect(next.x).toBeGreaterThan(start.x);
    expect(next.x).toBeLessThanOrEqual(694);
  });

  it('allows direct movement across the painted courtyard', () => {
    const westPaving = { x: 335, y: 550 };
    const eastPaving = { x: 805, y: 308 };
    expect(isWalkable(westPaving)).toBe(true);
    expect(isWalkable(eastPaving)).toBe(true);
    expect(findWalkingPath(westPaving, eastPaving)).toEqual([eastPaving]);
    expect(followRoute(westPaving, [eastPaving])).toEqual(eastPaving);
  });

  it('reaches the west bridge and keeps the surrounding water blocked', () => {
    const westBridge = { x: 93, y: 391 };
    const water = { x: 160, y: 470 };
    expect(isWalkable(water)).toBe(false);
    expect(followRoute(SPAWN_POINT, findWalkingPath(SPAWN_POINT, westBridge))).toEqual(westBridge);
    expect(movePlayer(westBridge, { x: 0, y: 70 }).y).toBeLessThan(410);
  });

  it('snaps a blocked tap to a valid reachable point and normalizes invalid inputs', () => {
    const target = { x: WORLD_WIDTH + 100, y: WORLD_HEIGHT + 20 };
    expect(isWalkable(target)).toBe(false);
    const destination = nearestWalkablePoint(target);
    expect(isWalkable(destination)).toBe(true);
    expect(followRoute(SPAWN_POINT, findWalkingPath(SPAWN_POINT, target))).toEqual(destination);
    expect(nearestWalkablePoint({ x: Number.NaN, y: Number.POSITIVE_INFINITY })).toEqual(SPAWN_POINT);
    expect(movePlayer(SPAWN_POINT, { x: Number.NaN, y: -1 })).toEqual(SPAWN_POINT);
  });

  it.each(Object.entries(LANDMARK_POINTS))('can walk from the spawn to %s', (_, destination) => {
    const path = findWalkingPath(SPAWN_POINT, destination);
    expect(path.at(-1)).toEqual(destination);
    expect(followRoute(SPAWN_POINT, path)).toEqual(destination);
  });

  it('uses the crossroads for a route between the eastern and western landings', () => {
    const { west, east } = LANDMARK_POINTS;
    const path = findWalkingPath(west, east);
    expect(path.length).toBeGreaterThan(1);
    expect(followRoute(west, path)).toEqual(east);
    expect(findWalkingPath(east, east)).toEqual([]);
  });
});

describe('Linked exploration maps', () => {
  it.each(EXPLORATION_MAPS)('can reach every resident and gate in $key from its entrances', ({ walkable, landmarks }) => {
    const startingPoints = [walkable.spawn, ...landmarks.filter(({ kind }) => kind === 'gate').map(({ approach }) => approach)];
    for (const start of startingPoints) {
      for (const landmark of landmarks) {
        const { point, approach } = landmark;
        expect(isWalkable(approach, walkable)).toBe(true);
        if (landmark.kind === 'encounter') expect(isWalkable(landmark.battlePosition, walkable)).toBe(true);
        if (landmark.kind === 'story-map' && landmark.battlePosition) {
          expect(isWalkable(landmark.battlePosition, walkable)).toBe(true);
        }
        expect(distanceBetween(point, approach)).toBeLessThan(INTERACTION_RANGE);
        expect(followRoute(start, findWalkingPath(start, approach, walkable), walkable)).toEqual(approach);
      }
    }
  });

  it('reaches the altar from either trail without crossing the spring', () => {
    const { walkable, landmarks } = HAU_SON;
    const altar = landmarks.find(({ key }) => key === 'hau-seed')!.approach;
    expect(isWalkable({ x: 600, y: 369 }, walkable)).toBe(false);
    for (const entry of landmarks.filter(({ key }) => key === 'hau-stream' || key === 'hau-tracks')) {
      const path = findWalkingPath(entry.approach, altar, walkable);
      expect(path.length).toBeGreaterThan(1);
      expect(followRoute(entry.approach, path, walkable)).toEqual(altar);
    }
  });
});
