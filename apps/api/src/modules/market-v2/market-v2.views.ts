import type { MarketAuction, MarketClaimBoxEntry } from '@prisma/client';

export function auctionView(auction: MarketAuction) {
  return {
    ...auction,
    startPrice: auction.startPrice.toString(),
    buyoutPrice: auction.buyoutPrice?.toString() ?? null,
    minBidStep: auction.minBidStep.toString(),
    currentBid: auction.currentBid?.toString() ?? null,
    feeAmount: auction.feeAmount.toString(),
    taxAmount: auction.taxAmount.toString(),
  };
}

export function claimEntryView(entry: MarketClaimBoxEntry) {
  return { ...entry, amount: entry.amount?.toString() ?? null };
}
