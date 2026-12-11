import { HttpException, HttpStatus } from '@nestjs/common';
import type { Request } from 'express';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../common/prisma.service';
import type { AuthService } from '../auth/auth.service';
import type { FeatureFlagService } from '../feature-flag/feature-flag.service';
import type { AuctionService } from './auction.service';
import type { ClaimBoxService } from './claim-box.service';
import { MarketV2PlayerController } from './market-v2.player.controller';

const request = { cookies: { xt_access: 'fixture' } } as unknown as Request;
const auction = {
  id: 'auction-1',
  startPrice: 100n,
  buyoutPrice: null,
  minBidStep: 10n,
  currentBid: 110n,
  feeAmount: 0n,
  taxAmount: 0n,
};
const bid = { id: 'bid-1', bidAmount: 110n };
const entry = { id: 'entry-1', amount: 110n };
const listing = {
  itemKey: 'huyet_chi_dan',
  quantity: 2,
  currency: 'LINH_THACH',
  startPrice: '100',
  minBidStep: '10',
  durationMinutes: 60,
};

function setup() {
  const auth = { userIdFromAccess: vi.fn().mockResolvedValue('user-1') };
  const prisma = {
    character: { findUnique: vi.fn().mockResolvedValue({ id: 'character-1' }) },
    marketPriceSnapshot: {
      findUnique: vi.fn().mockResolvedValue({
        avgPrice24h: 120n,
        avgPrice7d: 100n,
        avgPrice30d: 90n,
        minPrice: 80n,
        maxPrice: 140n,
        volume24h: 9007199254740993n,
        volume7d: 9007199254740995n,
      }),
    },
  };
  const auctions = {
    listActive: vi.fn().mockResolvedValue([auction]),
    get: vi.fn().mockResolvedValue({ ...auction, bids: [bid] }),
    create: vi.fn().mockResolvedValue(auction),
    placeBid: vi.fn().mockResolvedValue(bid),
    cancelBySeller: vi.fn().mockResolvedValue({ ok: true }),
  };
  const claimBox = {
    list: vi.fn().mockResolvedValue([entry]),
    claim: vi.fn().mockResolvedValue(entry),
  };
  const flags = { requireEnabled: vi.fn().mockResolvedValue(undefined) };
  const controller = new MarketV2PlayerController(
    auth as unknown as AuthService,
    prisma as unknown as PrismaService,
    auctions as unknown as AuctionService,
    claimBox as unknown as ClaimBoxService,
    flags as unknown as FeatureFlagService,
  );
  return { controller, auctions, claimBox, flags };
}

describe('MarketV2PlayerController', () => {
  it('returns decimal strings in JSON for listings, transactions, and price snapshots', async () => {
    const { controller, auctions } = setup();
    const output = await Promise.all([
      controller.listAuctions('huyet_chi_dan'),
      controller.getAuction(auction.id),
      controller.createAuction(request, listing),
      controller.placeBid(request, auction.id, { bidAmount: '110' }),
      controller.listClaim(request, 'PENDING'),
      controller.claim(request, entry.id),
      controller.price('huyet_chi_dan'),
    ]);
    expect(() => JSON.stringify(output)).not.toThrow();
    const [list, detail, create, placeBid, claims, claim, price] = output;
    expect(list.data[0]).toMatchObject({
      startPrice: '100', buyoutPrice: null, minBidStep: '10', currentBid: '110',
      feeAmount: '0', taxAmount: '0',
    });
    expect(detail.data.bids).toEqual([{ id: 'bid-1', bidAmount: '110' }]);
    expect(create.data).toMatchObject({ startPrice: '100' });
    expect(placeBid.data.bidAmount).toBe('110');
    expect(claims.data[0].amount).toBe('110');
    expect(claim.data?.amount).toBe('110');
    expect(price.data).toMatchObject({
      avgPrice24h: '120', avgPrice7d: '100', avgPrice30d: '90',
      minPrice: '80', maxPrice: '140', volume24h: '9007199254740993', volume7d: '9007199254740995',
    });
    expect(auctions.create).toHaveBeenCalledWith(expect.objectContaining({ startPrice: 100n }));
    expect(auctions.placeBid).toHaveBeenCalledWith(expect.objectContaining({ bidAmount: 110n }));
  });

  it('blocks new listings and bids when disabled while keeping recovery operations available', async () => {
    const { controller, auctions, claimBox, flags } = setup();
    flags.requireEnabled.mockRejectedValue(new HttpException('FEATURE_DISABLED', HttpStatus.SERVICE_UNAVAILABLE));

    await expect(controller.listAuctions()).rejects.toMatchObject({ status: 503 });
    await expect(controller.createAuction(request, listing)).rejects.toMatchObject({ status: 503 });
    await expect(controller.placeBid(request, auction.id, { bidAmount: '110' }))
      .rejects.toMatchObject({ status: 503 });
    expect(flags.requireEnabled).toHaveBeenCalledTimes(3);
    expect(flags.requireEnabled).toHaveBeenCalledWith('AUCTION_HOUSE_ENABLED');
    expect(auctions.create).not.toHaveBeenCalled();
    expect(auctions.placeBid).not.toHaveBeenCalled();

    await expect(controller.getAuction(auction.id)).resolves.toMatchObject({ ok: true });
    await expect(controller.cancelAuction(request, auction.id)).resolves.toMatchObject({ ok: true });
    await expect(controller.listClaim(request)).resolves.toMatchObject({ ok: true });
    await expect(controller.claim(request, entry.id)).resolves.toMatchObject({ ok: true });
    expect(auctions.cancelBySeller).toHaveBeenCalledWith(auction.id, 'character-1');
    expect(claimBox.claim).toHaveBeenCalledWith('character-1', entry.id);
    expect(flags.requireEnabled).toHaveBeenCalledTimes(3);
  });
});
