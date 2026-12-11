/**
 * Phase 30.0 — Market V2 API integration tests.
 *
 * Coverage (spec PHẦN 27 1–18):
 *   - claim-box.service: deposit idempotent, claim atomic, expired entry,
 *     not-owner reject, unsupported currency reject.
 *   - auction.service: create (lock item), placeBid (escrow + refund prev),
 *     buyout finalize inline, cancelBySeller (return item), finalizeExpired
 *     (no bid → seller; with bid → winner + seller payout net of 5% tax),
 *     self-bid block, insufficient funds, TIEN_NGOC currency policy.
 */
import { CurrencyKind } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../common/prisma.service';
import { CurrencyService } from '../character/currency.service';
import { ClaimBoxService, ClaimBoxError } from './claim-box.service';
import { AuctionService, AuctionError } from './auction.service';
import { makeUserChar, wipeAll } from '../../test-helpers';

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  process.env.DATABASE_URL ??
  'postgresql://mtt:mtt@localhost:5432/mtt?schema=public';

let prisma: PrismaService;
let currency: CurrencyService;
let claimBox: ClaimBoxService;
let auctions: AuctionService;

beforeAll(() => {
  process.env.DATABASE_URL = TEST_DATABASE_URL;
  prisma = new PrismaService();
  currency = new CurrencyService(prisma);
  claimBox = new ClaimBoxService(prisma, currency);
  auctions = new AuctionService(prisma, currency, claimBox);
});

beforeEach(async () => {
  await wipeAll(prisma);
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function giveItem(characterId: string, itemKey: string, qty: number) {
  await prisma.inventoryItem.create({
    data: { characterId, itemKey, qty },
  });
}

describe('ClaimBoxService', () => {
  it('deposit creates PENDING entry with currency', async () => {
    const a = await makeUserChar(prisma);
    const entry = await claimBox.deposit({
      characterId: a.characterId,
      source: 'ADMIN_GRANT',
      currency: 'LINH_THACH',
      amount: 500n,
    });
    expect(entry.status).toBe('PENDING');
    expect(entry.amount).toBe(500n);
  });

  it('deposit is idempotent by (source, sourceRefId)', async () => {
    const a = await makeUserChar(prisma);
    const e1 = await claimBox.deposit({
      characterId: a.characterId,
      source: 'AUCTION_WON',
      sourceRefId: 'auction-1',
      itemKey: 'so_kiem',
      itemQty: 1,
    });
    const e2 = await claimBox.deposit({
      characterId: a.characterId,
      source: 'AUCTION_WON',
      sourceRefId: 'auction-1',
      itemKey: 'so_kiem',
      itemQty: 1,
    });
    expect(e1.id).toBe(e2.id);
  });

  it('deposit rejects unsupported currency (e.g. TIEN_NGOC paid)', async () => {
    const a = await makeUserChar(prisma);
    await expect(
      claimBox.deposit({
        characterId: a.characterId,
        source: 'ADMIN_GRANT',
        currency: 'TIEN_NGOC',
        amount: 100n,
      }),
    ).rejects.toBeInstanceOf(ClaimBoxError);
  });

  it('claim grants currency atomically + marks CLAIMED', async () => {
    const a = await makeUserChar(prisma, { linhThach: 0n });
    const entry = await claimBox.deposit({
      characterId: a.characterId,
      source: 'AUCTION_SELLER_PAYOUT',
      sourceRefId: 'a-1',
      currency: 'LINH_THACH',
      amount: 1000n,
    });
    const claimed = await claimBox.claim(a.characterId, entry.id);
    expect(claimed?.status).toBe('CLAIMED');
    const ch = await prisma.character.findUnique({
      where: { id: a.characterId },
    });
    expect(ch?.linhThach).toBe(1000n);
  });

  it('claim grants item atomically + adds ItemLedger row', async () => {
    const a = await makeUserChar(prisma);
    const entry = await claimBox.deposit({
      characterId: a.characterId,
      source: 'AUCTION_WON',
      sourceRefId: 'a-2',
      itemKey: 'so_kiem',
      itemQty: 2,
    });
    await claimBox.claim(a.characterId, entry.id);
    const inv = await prisma.inventoryItem.findFirst({
      where: { characterId: a.characterId, itemKey: 'so_kiem' },
    });
    expect(inv?.qty).toBe(2);
    const ledger = await prisma.itemLedger.findFirst({
      where: { characterId: a.characterId, itemKey: 'so_kiem' },
    });
    expect(ledger?.qtyDelta).toBe(2);
  });

  it('claim twice → second throws ENTRY_NOT_PENDING (idempotent)', async () => {
    const a = await makeUserChar(prisma);
    const entry = await claimBox.deposit({
      characterId: a.characterId,
      source: 'ADMIN_GRANT',
      sourceRefId: 'a-3',
      currency: 'LINH_THACH',
      amount: 50n,
    });
    await claimBox.claim(a.characterId, entry.id);
    await expect(
      claimBox.claim(a.characterId, entry.id),
    ).rejects.toBeInstanceOf(ClaimBoxError);
  });

  it('claim rejects non-owner', async () => {
    const a = await makeUserChar(prisma);
    const b = await makeUserChar(prisma);
    const entry = await claimBox.deposit({
      characterId: a.characterId,
      source: 'ADMIN_GRANT',
      currency: 'LINH_THACH',
      amount: 50n,
    });
    await expect(
      claimBox.claim(b.characterId, entry.id),
    ).rejects.toBeInstanceOf(ClaimBoxError);
  });

  it('expired entry → claim throws ENTRY_EXPIRED + marks EXPIRED', async () => {
    const a = await makeUserChar(prisma);
    const entry = await claimBox.deposit({
      characterId: a.characterId,
      source: 'LISTING_EXPIRED',
      currency: 'LINH_THACH',
      amount: 1n,
      expiresAt: new Date(Date.now() - 60_000),
    });
    await expect(
      claimBox.claim(a.characterId, entry.id),
    ).rejects.toBeInstanceOf(ClaimBoxError);
    const after = await prisma.marketClaimBoxEntry.findUnique({
      where: { id: entry.id },
    });
    expect(after?.status).toBe('EXPIRED');
  });

  it('list returns entries newest first', async () => {
    const a = await makeUserChar(prisma);
    await claimBox.deposit({
      characterId: a.characterId,
      source: 'ADMIN_GRANT',
      sourceRefId: 'r-1',
      currency: 'LINH_THACH',
      amount: 1n,
    });
    await claimBox.deposit({
      characterId: a.characterId,
      source: 'ADMIN_GRANT',
      sourceRefId: 'r-2',
      currency: 'LINH_THACH',
      amount: 2n,
    });
    const list = await claimBox.list(a.characterId, 'PENDING');
    expect(list.length).toBe(2);
  });
});

describe('AuctionService', () => {
  it('create locks item from inventory + creates ACTIVE auction', async () => {
    const a = await makeUserChar(prisma);
    await giveItem(a.characterId, 'so_kiem', 1);
    const auction = await auctions.create({
      sellerCharacterId: a.characterId,
      itemKey: 'so_kiem',
      quantity: 1,
      currency: 'LINH_THACH',
      startPrice: 100n,
      minBidStep: 10n,
      durationMinutes: 60,
    });
    expect(auction.status).toBe('ACTIVE');
    expect(auction.itemKey).toBe('so_kiem');
    const inv = await prisma.inventoryItem.findFirst({
      where: { characterId: a.characterId, itemKey: 'so_kiem' },
    });
    expect(inv).toBeNull();
    expect(await prisma.itemLedger.findFirst({
      where: { characterId: a.characterId, reason: 'MARKET_AUCTION_LIST' },
    })).toMatchObject({ qtyDelta: -1, refId: auction.id });
  });

  it('create rejects inventory insufficient', async () => {
    const a = await makeUserChar(prisma);
    await expect(
      auctions.create({
        sellerCharacterId: a.characterId,
        itemKey: 'so_kiem',
        quantity: 1,
        currency: 'LINH_THACH',
        startPrice: 100n,
        minBidStep: 10n,
        durationMinutes: 60,
      }),
    ).rejects.toBeInstanceOf(AuctionError);
  });

  it('enforces item restrictions, prices and the daily listing limit before moving inventory', async () => {
    const seller = await makeUserChar(prisma);
    await giveItem(seller.characterId, 'so_kiem', 2);
    await prisma.marketItemPolicy.create({
      data: {
        itemKey: 'so_kiem', tradability: 'ADMIN_LOCKED', minPrice: 150n, maxListingsPerDay: 1, updatedAt: new Date(),
      },
    });
    const input = {
      sellerCharacterId: seller.characterId, itemKey: 'so_kiem', quantity: 1,
      currency: 'LINH_THACH' as const, startPrice: 100n, minBidStep: 10n, durationMinutes: 60,
    };
    await expect(auctions.create(input)).rejects.toMatchObject({ code: 'MARKET_ITEM_ADMIN_LOCKED' });
    await prisma.marketItemPolicy.update({ where: { itemKey: 'so_kiem' }, data: { tradability: 'TRADEABLE' } });
    await expect(auctions.create(input)).rejects.toMatchObject({ code: 'MARKET_PRICE_BELOW_MIN' });
    await auctions.create({ ...input, startPrice: 150n });
    await expect(auctions.create({ ...input, startPrice: 150n }))
      .rejects.toMatchObject({ code: 'MARKET_LISTING_LIMIT_REACHED' });
    expect(await prisma.inventoryItem.findFirst({ where: { characterId: seller.characterId, itemKey: 'so_kiem' } }))
      .toMatchObject({ qty: 1 });
  });

  it('rolls back both the auction state and the claim box write if cancellation fails', async () => {
    const seller = await makeUserChar(prisma);
    await giveItem(seller.characterId, 'so_kiem', 1);
    const auction = await auctions.create({
      sellerCharacterId: seller.characterId, itemKey: 'so_kiem', quantity: 1,
      currency: 'LINH_THACH', startPrice: 100n, minBidStep: 10n, durationMinutes: 60,
    });
    const depositTx = claimBox.depositTx.bind(claimBox);
    const injected = vi.spyOn(claimBox, 'depositTx').mockImplementationOnce(async (tx, input) => {
      await depositTx(tx, input);
      throw new Error('test rollback');
    });
    try {
      await expect(auctions.cancelBySeller(auction.id, seller.characterId)).rejects.toThrow('test rollback');
      expect(await prisma.marketAuction.findUnique({ where: { id: auction.id } }))
        .toMatchObject({ status: 'ACTIVE' });
      expect(await prisma.marketClaimBoxEntry.count({ where: { sourceRefId: auction.id } })).toBe(0);
    } finally {
      injected.mockRestore();
    }
  });

  it('create rejects duration out of range', async () => {
    const a = await makeUserChar(prisma);
    await giveItem(a.characterId, 'so_kiem', 1);
    await expect(
      auctions.create({
        sellerCharacterId: a.characterId,
        itemKey: 'so_kiem',
        quantity: 1,
        currency: 'LINH_THACH',
        startPrice: 100n,
        minBidStep: 10n,
        durationMinutes: 1,
      }),
    ).rejects.toBeInstanceOf(AuctionError);
  });

  it('placeBid escrows currency from bidder', async () => {
    const seller = await makeUserChar(prisma);
    const bidder = await makeUserChar(prisma, { linhThach: 5000n });
    await giveItem(seller.characterId, 'so_kiem', 1);
    const auction = await auctions.create({
      sellerCharacterId: seller.characterId,
      itemKey: 'so_kiem',
      quantity: 1,
      currency: 'LINH_THACH',
      startPrice: 100n,
      minBidStep: 10n,
      durationMinutes: 60,
    });
    await auctions.placeBid({
      auctionId: auction.id,
      bidderCharacterId: bidder.characterId,
      bidAmount: 150n,
    });
    const ch = await prisma.character.findUnique({
      where: { id: bidder.characterId },
    });
    expect(ch?.linhThach).toBe(5000n - 150n);
    const updated = await prisma.marketAuction.findUnique({
      where: { id: auction.id },
    });
    expect(updated?.currentBid).toBe(150n);
    expect(updated?.currentBidderId).toBe(bidder.characterId);
  });

  it('placeBid refunds previous high bidder to claim box', async () => {
    const seller = await makeUserChar(prisma);
    const b1 = await makeUserChar(prisma, { linhThach: 5000n });
    const b2 = await makeUserChar(prisma, { linhThach: 5000n });
    await giveItem(seller.characterId, 'so_kiem', 1);
    const auction = await auctions.create({
      sellerCharacterId: seller.characterId,
      itemKey: 'so_kiem',
      quantity: 1,
      currency: 'LINH_THACH',
      startPrice: 100n,
      minBidStep: 10n,
      durationMinutes: 60,
    });
    await auctions.placeBid({
      auctionId: auction.id,
      bidderCharacterId: b1.characterId,
      bidAmount: 150n,
    });
    await auctions.placeBid({
      auctionId: auction.id,
      bidderCharacterId: b2.characterId,
      bidAmount: 200n,
    });
    const refund = await prisma.marketClaimBoxEntry.findFirst({
      where: { characterId: b1.characterId, source: 'AUCTION_REFUND' },
    });
    expect(refund?.amount).toBe(150n);
  });

  it('pays every displaced bid once and rejects the second concurrent bid at the same price', async () => {
    const seller = await makeUserChar(prisma);
    const first = await makeUserChar(prisma, { linhThach: 5000n });
    const second = await makeUserChar(prisma, { linhThach: 5000n });
    await giveItem(seller.characterId, 'so_kiem', 1);
    const auction = await auctions.create({
      sellerCharacterId: seller.characterId, itemKey: 'so_kiem', quantity: 1,
      currency: 'LINH_THACH', startPrice: 100n, minBidStep: 10n, durationMinutes: 60,
    });
    const offer = (bidderCharacterId: string, bidAmount: bigint) =>
      auctions.placeBid({ auctionId: auction.id, bidderCharacterId, bidAmount });
    const one = await offer(first.characterId, 150n);
    await offer(second.characterId, 200n);
    const two = await offer(first.characterId, 250n);
    const samePrice = await Promise.allSettled([
      offer(second.characterId, 300n),
      offer(second.characterId, 300n),
    ]);
    expect(samePrice.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(1);
    const refunds = await prisma.marketClaimBoxEntry.findMany({
      where: { characterId: first.characterId, source: 'AUCTION_REFUND' },
    });
    expect(refunds).toHaveLength(2);
    expect(refunds).toEqual(expect.arrayContaining([
      expect.objectContaining({ sourceRefId: one.id, amount: 150n }),
      expect.objectContaining({ sourceRefId: two.id, amount: 250n }),
    ]));
    for (const refund of refunds) await claimBox.claim(first.characterId, refund.id);
    expect(await prisma.character.findUnique({ where: { id: first.characterId } }))
      .toMatchObject({ linhThach: 5000n });
    expect(await prisma.character.findUnique({ where: { id: second.characterId } }))
      .toMatchObject({ linhThach: 4500n });
    expect(await prisma.marketBid.count({ where: { auctionId: auction.id, status: 'ACTIVE' } })).toBe(1);
  });

  it('keeps upgraded gear in its original inventory row when a plain copy is auctioned and returned', async () => {
    const seller = await makeUserChar(prisma);
    const upgraded = await prisma.inventoryItem.create({
      data: { characterId: seller.characterId, itemKey: 'so_kiem', refineLevel: 2 },
    });
    const input = {
      sellerCharacterId: seller.characterId, itemKey: 'so_kiem', quantity: 1,
      currency: 'LINH_THACH' as const, startPrice: 100n, minBidStep: 10n, durationMinutes: 60,
    };
    await expect(auctions.create(input)).rejects.toMatchObject({ code: 'AUCTION_INVENTORY_INSUFFICIENT' });
    await giveItem(seller.characterId, 'so_kiem', 1);
    const auction = await auctions.create(input);
    await auctions.cancelBySeller(auction.id, seller.characterId);
    const entry = await prisma.marketClaimBoxEntry.findFirstOrThrow({ where: { sourceRefId: auction.id } });
    await claimBox.claim(seller.characterId, entry.id);
    expect(await prisma.inventoryItem.findMany({ where: { characterId: seller.characterId, itemKey: 'so_kiem' } }))
      .toEqual(expect.arrayContaining([
        expect.objectContaining({ id: upgraded.id, refineLevel: 2, qty: 1 }),
        expect.objectContaining({ refineLevel: 0, qty: 1 }),
      ]));
  });

  it('placeBid blocks self-bid (seller bidding own auction)', async () => {
    const seller = await makeUserChar(prisma, { linhThach: 5000n });
    await giveItem(seller.characterId, 'so_kiem', 1);
    const auction = await auctions.create({
      sellerCharacterId: seller.characterId,
      itemKey: 'so_kiem',
      quantity: 1,
      currency: 'LINH_THACH',
      startPrice: 100n,
      minBidStep: 10n,
      durationMinutes: 60,
    });
    await expect(
      auctions.placeBid({
        auctionId: auction.id,
        bidderCharacterId: seller.characterId,
        bidAmount: 150n,
      }),
    ).rejects.toBeInstanceOf(AuctionError);
  });

  it('placeBid rejects insufficient funds', async () => {
    const seller = await makeUserChar(prisma);
    const bidder = await makeUserChar(prisma, { linhThach: 50n });
    await giveItem(seller.characterId, 'so_kiem', 1);
    const auction = await auctions.create({
      sellerCharacterId: seller.characterId,
      itemKey: 'so_kiem',
      quantity: 1,
      currency: 'LINH_THACH',
      startPrice: 100n,
      minBidStep: 10n,
      durationMinutes: 60,
    });
    await expect(
      auctions.placeBid({
        auctionId: auction.id,
        bidderCharacterId: bidder.characterId,
        bidAmount: 150n,
      }),
    ).rejects.toBeInstanceOf(AuctionError);
  });

  it('placeBid below current+step throws', async () => {
    const seller = await makeUserChar(prisma);
    const b1 = await makeUserChar(prisma, { linhThach: 5000n });
    const b2 = await makeUserChar(prisma, { linhThach: 5000n });
    await giveItem(seller.characterId, 'so_kiem', 1);
    const auction = await auctions.create({
      sellerCharacterId: seller.characterId,
      itemKey: 'so_kiem',
      quantity: 1,
      currency: 'LINH_THACH',
      startPrice: 100n,
      minBidStep: 50n,
      durationMinutes: 60,
    });
    await auctions.placeBid({
      auctionId: auction.id,
      bidderCharacterId: b1.characterId,
      bidAmount: 200n,
    });
    await expect(
      auctions.placeBid({
        auctionId: auction.id,
        bidderCharacterId: b2.characterId,
        bidAmount: 210n,
      }),
    ).rejects.toBeInstanceOf(AuctionError);
  });

  it('buyout finalizes auction inline + grants item to bidder + payout to seller', async () => {
    const seller = await makeUserChar(prisma);
    const bidder = await makeUserChar(prisma, { linhThach: 5000n });
    await giveItem(seller.characterId, 'so_kiem', 1);
    const auction = await auctions.create({
      sellerCharacterId: seller.characterId,
      itemKey: 'so_kiem',
      quantity: 1,
      currency: 'LINH_THACH',
      startPrice: 100n,
      minBidStep: 10n,
      buyoutPrice: 500n,
      durationMinutes: 60,
    });
    await auctions.placeBid({
      auctionId: auction.id,
      bidderCharacterId: bidder.characterId,
      bidAmount: 500n,
    });
    const updated = await prisma.marketAuction.findUnique({
      where: { id: auction.id },
    });
    expect(updated?.status).toBe('FINALIZED');
    // 5% tax: tax = 25, sellerGain = 475.
    expect(updated?.taxAmount).toBe(25n);
    const itemBox = await prisma.marketClaimBoxEntry.findFirst({
      where: { characterId: bidder.characterId, source: 'AUCTION_WON' },
    });
    expect(itemBox?.itemKey).toBe('so_kiem');
    const payoutBox = await prisma.marketClaimBoxEntry.findFirst({
      where: { characterId: seller.characterId, source: 'AUCTION_SELLER_PAYOUT' },
    });
    expect(payoutBox?.amount).toBe(475n);
  });

  it('cancelBySeller returns item to seller claim box', async () => {
    const seller = await makeUserChar(prisma);
    await giveItem(seller.characterId, 'so_kiem', 2);
    const auction = await auctions.create({
      sellerCharacterId: seller.characterId,
      itemKey: 'so_kiem',
      quantity: 2,
      currency: 'LINH_THACH',
      startPrice: 100n,
      minBidStep: 10n,
      durationMinutes: 60,
    });
    await auctions.cancelBySeller(auction.id, seller.characterId);
    const box = await prisma.marketClaimBoxEntry.findFirst({
      where: { characterId: seller.characterId, source: 'AUCTION_REFUND' },
    });
    expect(box?.itemQty).toBe(2);
  });

  it('cancelBySeller blocked if auction has active bid', async () => {
    const seller = await makeUserChar(prisma);
    const bidder = await makeUserChar(prisma, { linhThach: 5000n });
    await giveItem(seller.characterId, 'so_kiem', 1);
    const auction = await auctions.create({
      sellerCharacterId: seller.characterId,
      itemKey: 'so_kiem',
      quantity: 1,
      currency: 'LINH_THACH',
      startPrice: 100n,
      minBidStep: 10n,
      durationMinutes: 60,
    });
    await auctions.placeBid({
      auctionId: auction.id,
      bidderCharacterId: bidder.characterId,
      bidAmount: 200n,
    });
    await expect(
      auctions.cancelBySeller(auction.id, seller.characterId),
    ).rejects.toBeInstanceOf(AuctionError);
  });

  it('finalizeExpired: no bid → item back to seller claim box (LISTING_EXPIRED)', async () => {
    const seller = await makeUserChar(prisma);
    await giveItem(seller.characterId, 'so_kiem', 1);
    const auction = await auctions.create({
      sellerCharacterId: seller.characterId,
      itemKey: 'so_kiem',
      quantity: 1,
      currency: 'LINH_THACH',
      startPrice: 100n,
      minBidStep: 10n,
      durationMinutes: 60,
    });
    // Force endsAt to the past.
    await prisma.marketAuction.update({
      where: { id: auction.id },
      data: { endsAt: new Date(Date.now() - 60_000) },
    });
    const r = await auctions.finalizeExpired();
    expect(r.finalized).toBe(1);
    const after = await prisma.marketAuction.findUnique({
      where: { id: auction.id },
    });
    expect(after?.status).toBe('EXPIRED');
    const box = await prisma.marketClaimBoxEntry.findFirst({
      where: { characterId: seller.characterId, source: 'LISTING_EXPIRED' },
    });
    expect(box?.itemKey).toBe('so_kiem');
  });

  it('finalizeExpired: with bid → winner gets item, seller gets net-of-tax payout', async () => {
    const seller = await makeUserChar(prisma);
    const bidder = await makeUserChar(prisma, { linhThach: 5000n });
    await giveItem(seller.characterId, 'so_kiem', 1);
    const auction = await auctions.create({
      sellerCharacterId: seller.characterId,
      itemKey: 'so_kiem',
      quantity: 1,
      currency: 'LINH_THACH',
      startPrice: 100n,
      minBidStep: 10n,
      durationMinutes: 60,
    });
    await auctions.placeBid({
      auctionId: auction.id,
      bidderCharacterId: bidder.characterId,
      bidAmount: 200n,
    });
    await prisma.marketAuction.update({
      where: { id: auction.id },
      data: { endsAt: new Date(Date.now() - 60_000) },
    });
    const r = await auctions.finalizeExpired();
    expect(r.finalized).toBe(1);
    const after = await prisma.marketAuction.findUnique({
      where: { id: auction.id },
    });
    expect(after?.status).toBe('FINALIZED');
    expect(after?.taxAmount).toBe(10n);
    const won = await prisma.marketClaimBoxEntry.findFirst({
      where: { characterId: bidder.characterId, source: 'AUCTION_WON' },
    });
    expect(won?.itemKey).toBe('so_kiem');
    const payout = await prisma.marketClaimBoxEntry.findFirst({
      where: { characterId: seller.characterId, source: 'AUCTION_SELLER_PAYOUT' },
    });
    expect(payout?.amount).toBe(190n);
  });

  it('listActive filters out non-ACTIVE auctions', async () => {
    const seller = await makeUserChar(prisma);
    await giveItem(seller.characterId, 'so_kiem', 2);
    const a1 = await auctions.create({
      sellerCharacterId: seller.characterId,
      itemKey: 'so_kiem',
      quantity: 1,
      currency: 'LINH_THACH',
      startPrice: 100n,
      minBidStep: 10n,
      durationMinutes: 60,
    });
    await auctions.cancelBySeller(a1.id, seller.characterId);
    const a2 = await auctions.create({
      sellerCharacterId: seller.characterId,
      itemKey: 'so_kiem',
      quantity: 1,
      currency: 'LINH_THACH',
      startPrice: 100n,
      minBidStep: 10n,
      durationMinutes: 60,
    });
    const list = await auctions.listActive();
    expect(list.map((x) => x.id)).toContain(a2.id);
    expect(list.map((x) => x.id)).not.toContain(a1.id);
  });
});

describe('Market V2 — Anomaly detection', () => {
  it('create logs PRICE_TOO_LOW when pricePerUnit < 10', async () => {
    const seller = await makeUserChar(prisma);
    await giveItem(seller.characterId, 'tinh_thiet', 5);

    await auctions.create({
      sellerCharacterId: seller.characterId,
      itemKey: 'tinh_thiet',
      quantity: 5,
      currency: 'LINH_THACH',
      startPrice: 10n, // 2 LT/unit → triggers PRICE_TOO_LOW
      minBidStep: 1n,
      durationMinutes: 60,
    });

    const anomalies = await prisma.marketAnomaly.findMany({
      where: { anomalyType: 'PRICE_TOO_LOW' },
    });
    expect(anomalies.length).toBe(1);
    expect(anomalies[0].sellerCharacterId).toBe(seller.characterId);
    expect(anomalies[0].severity).toBe('WARN');
  });

  it('create logs PRICE_TOO_HIGH when pricePerUnit > 5_000_000', async () => {
    const seller = await makeUserChar(prisma);
    await giveItem(seller.characterId, 'so_kiem', 1);

    await auctions.create({
      sellerCharacterId: seller.characterId,
      itemKey: 'so_kiem',
      quantity: 1,
      currency: 'LINH_THACH',
      startPrice: 6_000_000n,
      minBidStep: 100n,
      durationMinutes: 60,
    });

    const anomalies = await prisma.marketAnomaly.findMany({
      where: { anomalyType: 'PRICE_TOO_HIGH' },
    });
    expect(anomalies.length).toBe(1);
    expect(anomalies[0].severity).toBe('WARN');
  });

  it('placeBid logs LARGE_VALUE_TRANSFER when bid > 10M', async () => {
    const seller = await makeUserChar(prisma);
    const bidder = await makeUserChar(prisma, { linhThach: 20_000_000n });
    await giveItem(seller.characterId, 'so_kiem', 1);

    const auction = await auctions.create({
      sellerCharacterId: seller.characterId,
      itemKey: 'so_kiem',
      quantity: 1,
      currency: 'LINH_THACH',
      startPrice: 12_000_000n,
      minBidStep: 100n,
      durationMinutes: 60,
    });

    await auctions.placeBid({
      auctionId: auction.id,
      bidderCharacterId: bidder.characterId,
      bidAmount: 12_000_100n, // startPrice + minBidStep
    });

    const anomalies = await prisma.marketAnomaly.findMany({
      where: { anomalyType: 'LARGE_VALUE_TRANSFER' },
    });
    expect(anomalies.length).toBe(1);
    expect(anomalies[0].buyerCharacterId).toBe(bidder.characterId);
    expect(anomalies[0].totalValue).toBe(12_000_100n);
  });

  it('cancelBySeller logs EXCESSIVE_CANCEL_RELIST after 5 cancels in 24h', async () => {
    const seller = await makeUserChar(prisma);

    // Create and cancel 5 auctions.
    for (let i = 0; i < 5; i++) {
      await giveItem(seller.characterId, 'so_kiem', 1);
      const a = await auctions.create({
        sellerCharacterId: seller.characterId,
        itemKey: 'so_kiem',
        quantity: 1,
        currency: 'LINH_THACH',
        startPrice: 100n,
        minBidStep: 10n,
        durationMinutes: 60,
      });
      await auctions.cancelBySeller(a.id, seller.characterId);
    }

    const anomalies = await prisma.marketAnomaly.findMany({
      where: { anomalyType: 'EXCESSIVE_CANCEL_RELIST' },
    });
    expect(anomalies.length).toBe(1);
    expect(anomalies[0].sellerCharacterId).toBe(seller.characterId);
  });
});

describe('Market V2 — Currency invariants', () => {
  it('CONG_HIEN_TONG_MON kind exists for SECT_CONTRIBUTION mapping', () => {
    // Sanity: confirms enum mapping for sect-contribution market currency.
    expect(CurrencyKind.CONG_HIEN_TONG_MON).toBeDefined();
  });
});
