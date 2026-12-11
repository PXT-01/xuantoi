import { WORLD_HEIGHT, WORLD_WIDTH, type Point } from './explorationMovement';

export type Facing = 'down' | 'left' | 'right' | 'up';
export type WorldEffect = 'blade' | 'fire' | 'water' | 'wood' | 'earth' | 'lightning' | 'heal';

export const WORLD_ART_ROOT = '/world-art/';

const paintedAreas = new Set(['hoa-thien', 'son-coc', 'hang-son-coc', 'hau-son', 'hac-lam']);
const portraits = new Set([
  'lang-van-sinh', 'moc-thanh-y', 'a-linh', 'merchant', 'smith',
  'alchemist', 'scribe', 'meditator', 'ranger', 'son-thu', 'da-quan', 'huyet-lang', 'player-down',
  'wild-herb', 'iron-vein', 'tich-linh-anh', 'formation-chest',
]);

export function mapArt(area: string): string | undefined {
  return paintedAreas.has(area) ? WORLD_ART_ROOT + area + '.png' : undefined;
}

export function actorArt(key: string, enemy = false): string {
  return WORLD_ART_ROOT + (portraits.has(key) ? key : enemy ? 'son-thu' : 'a-linh') + '.png';
}

export interface WorldViewport {
  width: number;
  height: number;
  zoom: number;
  left: number;
  top: number;
}

export function worldViewport(width: number, height: number, focus: Point, overview: boolean): WorldViewport {
  const fit = Math.min(width / WORLD_WIDTH, height / WORLD_HEIGHT);
  const zoom = overview ? fit : Math.max(width / WORLD_WIDTH, height / WORLD_HEIGHT, Math.min(height / 620, width / 560));
  const visibleWidth = width / zoom;
  const visibleHeight = height / zoom;
  function edge(center: number, visible: number, world: number): number {
    return visible < world ? Math.min(world - visible, Math.max(0, center - visible / 2)) : (world - visible) / 2;
  }
  return { width, height, zoom, left: edge(focus.x, visibleWidth, WORLD_WIDTH), top: edge(focus.y, visibleHeight, WORLD_HEIGHT) };
}
