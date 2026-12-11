import { itemByKey } from '@xuantoi/shared';
import type { ShopEntry } from '@/api/shop';

export const PHUONG_THI_KEY = 'phuong-thi';
export const PHUONG_THI_PATH = '/explore/' + PHUONG_THI_KEY;
export const VAN_KIM_NUONG_KEY = 'npc_van_kim_nuong';
export const MARKET_STALLS = ['materials', 'pills', 'gear'] as const;
export type MarketStall = typeof MARKET_STALLS[number];

export const fromMarket = { from: PHUONG_THI_KEY };

export function stallRoute(stall: MarketStall) {
  return { path: '/shop', query: { ...fromMarket, stall } };
}

export function stallHasItem(stall: MarketStall, entry: ShopEntry): boolean {
  switch (stall) {
    case 'materials':
      return entry.kind === 'ORE' || entry.kind === 'MATERIAL';
    case 'pills':
      return entry.kind.startsWith('PILL_');
    case 'gear':
      return Boolean(itemByKey(entry.itemKey)?.slot);
  }
}

export function storyNpcDestination(npcKey: string | null) {
  if (npcKey === VAN_KIM_NUONG_KEY) {
    return { path: PHUONG_THI_PATH, query: { focus: 'van-kim-nuong' } };
  }
  return { path: '/npcs', query: { storyNpc: npcKey } };
}
