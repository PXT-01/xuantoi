import type { Prisma } from '@prisma/client';

// Listings keep item keys and quantities. Only units with no instance data
// can move through that representation without losing equipment upgrades.
export const tradableInventoryState = {
  equippedSlot: null,
  locked: false,
  refineLevel: 0,
  sockets: { isEmpty: true },
  substatsJson: { equals: [] },
  enchantLevel: 0,
  enchantElement: null,
  phapBaoStarLevel: 1,
  phapBaoAwakenStage: 0,
} satisfies Prisma.InventoryItemWhereInput;
