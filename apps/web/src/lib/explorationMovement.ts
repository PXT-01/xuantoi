export interface Point {
  x: number;
  y: number;
}

export interface WalkableMap {
  readonly spawn: Readonly<Point>;
  readonly areas: readonly (readonly Point[])[];
  readonly junctions: readonly Point[];
}

export const WORLD_WIDTH = 1200;
export const WORLD_HEIGHT = 800;
export const SPAWN_POINT: Readonly<Point> = { x: 600, y: 635 };
export const LANDMARK_POINTS = {
  npc: { x: 600, y: 315 },
  west: { x: 260, y: 410 },
  east: { x: 936, y: 400 },
  cultivation: { x: 600, y: 685 },
} satisfies Record<string, Point>;

// Clockwise convex areas follow the painted paving, bridge deck, and entrances.
const WALKABLE_AREAS: readonly (readonly Point[])[] = [
  [{ x: 345, y: 255 }, { x: 852, y: 255 }, { x: 920, y: 618 }, { x: 280, y: 618 }],
  [{ x: 80, y: 374 }, { x: 354, y: 377 }, { x: 350, y: 410 }, { x: 80, y: 405 }],
  [{ x: 238, y: 390 }, { x: 368, y: 380 }, { x: 365, y: 423 }, { x: 245, y: 422 }],
  [{ x: 865, y: 372 }, { x: 1000, y: 372 }, { x: 1014, y: 420 }, { x: 874, y: 420 }],
  [
    { x: 540, y: 575 }, { x: 660, y: 575 }, { x: 694, y: 601 }, { x: 694, y: 653 },
    { x: 657, y: 693 }, { x: 543, y: 693 }, { x: 506, y: 654 }, { x: 506, y: 603 },
  ],
  [{ x: 565, y: 672 }, { x: 634, y: 672 }, { x: 638, y: 793 }, { x: 560, y: 793 }],
  [{ x: 514, y: 188 }, { x: 686, y: 188 }, { x: 704, y: 270 }, { x: 499, y: 270 }],
];

// Junctions sit in the overlap between adjacent areas, allowing safe corner turns.
const JUNCTIONS: readonly Point[] = [
  { x: 330, y: 397 },
  { x: 873, y: 397 },
  { x: 600, y: 590 },
  { x: 600, y: 679 },
  { x: 600, y: 260 },
];

export const COURTYARD_WALKABLE: WalkableMap = {
  spawn: SPAWN_POINT,
  areas: WALKABLE_AREAS,
  junctions: JUNCTIONS,
};

const SWEEP_STEP = 5;

export function distanceBetween(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function insideWorld(point: Point): boolean {
  return point.x >= 0 && point.x <= WORLD_WIDTH && point.y >= 0 && point.y <= WORLD_HEIGHT;
}

function closestOnEdge(point: Point, from: Point, to: Point): Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const ratio = clamp(((point.x - from.x) * dx + (point.y - from.y) * dy) / (dx * dx + dy * dy), 0, 1);
  return { x: from.x + dx * ratio, y: from.y + dy * ratio };
}

function insideArea(point: Point, area: readonly Point[]): boolean {
  return area.every((from, index) => {
    const to = area[(index + 1) % area.length];
    return (to.x - from.x) * (point.y - from.y) - (to.y - from.y) * (point.x - from.x) >= -0.000001;
  });
}

export function isWalkable(point: Point, map = COURTYARD_WALKABLE): boolean {
  return insideWorld(point) && map.areas.some((area) => insideArea(point, area));
}

export function nearestWalkablePoint(point: Point, map = COURTYARD_WALKABLE): Point {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return { ...map.spawn };
  if (isWalkable(point, map)) return point;
  const bounded = { x: clamp(point.x, 0, WORLD_WIDTH), y: clamp(point.y, 0, WORLD_HEIGHT) };
  let closest: Point = { ...map.spawn };
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const area of map.areas) {
    for (let index = 0; index < area.length; index += 1) {
      const candidate = closestOnEdge(bounded, area[index], area[(index + 1) % area.length]);
      const distance = distanceBetween(bounded, candidate);
      if (distance < bestDistance) {
        closest = candidate;
        bestDistance = distance;
      }
    }
  }
  return closest;
}

/** Apply a displacement in world pixels. A blocked diagonal can slide along a path edge. */
export function movePlayer(position: Point, delta: Point, map = COURTYARD_WALKABLE): Point {
  let current = nearestWalkablePoint(position, map);
  if (!Number.isFinite(delta.x) || !Number.isFinite(delta.y)) return current;
  const dx = clamp(current.x + delta.x, 0, WORLD_WIDTH) - current.x;
  const dy = clamp(current.y + delta.y, 0, WORLD_HEIGHT) - current.y;
  const steps = Math.ceil(Math.hypot(dx, dy) / SWEEP_STEP);
  if (steps === 0) return current;
  const xStep = dx / steps;
  const yStep = dy / steps;
  for (let i = 0; i < steps; i += 1) {
    const next = { x: current.x + xStep, y: current.y + yStep };
    if (isWalkable(next, map)) {
      current = next;
      continue;
    }
    const horizontal = { x: next.x, y: current.y };
    if (isWalkable(horizontal, map)) current = horizontal;
    const vertical = { x: current.x, y: next.y };
    if (isWalkable(vertical, map)) current = vertical;
  }
  return current;
}

function canWalkStraight(from: Point, to: Point, map: WalkableMap): boolean {
  // A shared convex area contains the entire segment.
  return map.areas.some((area) => insideArea(from, area) && insideArea(to, area));
}

interface TrailEdge {
  to: number;
  distance: number;
}

function routeThroughPaths(start: Point, finish: Point, map: WalkableMap): Point[] {
  const points = [...map.junctions, start, finish];
  const startIndex = map.junctions.length;
  const finishIndex = startIndex + 1;
  const graph: TrailEdge[][] = points.map(() => []);
  for (let a = 0; a < points.length; a += 1) {
    for (let b = a + 1; b < points.length; b += 1) {
      if (canWalkStraight(points[a], points[b], map)) {
        const distance = distanceBetween(points[a], points[b]);
        graph[a].push({ to: b, distance });
        graph[b].push({ to: a, distance });
      }
    }
  }

  const distance = points.map((_, index) => index === startIndex ? 0 : Number.POSITIVE_INFINITY);
  const previous: Array<number | undefined> = points.map(() => undefined);
  const remaining = new Set(points.keys());
  while (remaining.size > 0) {
    let current = finishIndex;
    for (const index of remaining) {
      if (distance[index] < distance[current]) current = index;
    }
    if (current === finishIndex) break;
    remaining.delete(current);
    for (const edge of graph[current]) {
      const candidate = distance[current] + edge.distance;
      if (remaining.has(edge.to) && candidate < distance[edge.to]) {
        distance[edge.to] = candidate;
        previous[edge.to] = current;
      }
    }
  }

  const path: Point[] = [];
  let cursor: number | undefined = finishIndex;
  while (cursor !== undefined && cursor !== startIndex) {
    path.unshift(points[cursor]);
    cursor = previous[cursor];
  }
  return cursor === startIndex ? path : [];
}

/** Build a tap-to-move route. The start is omitted and blocked targets snap to a path. */
export function findWalkingPath(from: Point, target: Point, map = COURTYARD_WALKABLE): Point[] {
  const start = nearestWalkablePoint(from, map);
  const finish = nearestWalkablePoint(target, map);
  if (distanceBetween(start, finish) < 0.01) return [];
  if (canWalkStraight(start, finish, map)) return [finish];

  const path = routeThroughPaths(start, finish, map);
  const route: Point[] = [];
  let origin = start;
  for (let i = 0; i < path.length; i += 1) {
    if (i + 1 < path.length && canWalkStraight(origin, path[i + 1], map)) continue;
    if (distanceBetween(origin, path[i]) < 0.01) continue;
    route.push(path[i]);
    origin = path[i];
  }
  return route;
}
