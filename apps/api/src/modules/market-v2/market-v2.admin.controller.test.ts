import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../common/prisma.service';
import type { AdminAuditWriter } from '../admin-control-center/admin-audit-writer.service';
import type { AuctionService } from './auction.service';
import type { ClaimBoxService } from './claim-box.service';
import { MarketV2AdminController } from './market-v2.admin.controller';

describe('MarketV2AdminController', () => {
  it('returns JSON-safe amounts for populated admin views and currency refunds', async () => {
    const prisma = {
      marketAuction: {
        findMany: vi.fn().mockResolvedValue([{
          id: 'auction-1', startPrice: 100n, buyoutPrice: null, minBidStep: 10n,
          currentBid: 110n, feeAmount: 0n, taxAmount: 0n,
        }]),
      },
      marketItemPolicy: {
        findMany: vi.fn().mockResolvedValue([{
          itemKey: 'huyet_chi_dan', minPrice: 30n, maxPrice: null, listingFeeFlatOverride: 4n,
        }]),
      },
      marketAnomaly: {
        findMany: vi.fn().mockResolvedValue([{ id: 'anomaly-1', totalValue: 9007199254740993n }]),
      },
    };
    const claimBox = { deposit: vi.fn().mockResolvedValue({ id: 'entry-1', amount: 110n }) };
    const audit = { write: vi.fn().mockResolvedValue(undefined) };
    const controller = new MarketV2AdminController(
      prisma as unknown as PrismaService,
      {} as AuctionService,
      claimBox as unknown as ClaimBoxService,
      audit as unknown as AdminAuditWriter,
    );
    const request = { userId: 'admin-1', adminRole: 'ADMIN' } as unknown as Parameters<typeof controller.refund>[0];
    const results = await Promise.all([
      controller.listAuctions('ACTIVE'),
      controller.listPolicy(),
      controller.listAnomalies(),
      controller.refund(request, { characterId: 'player-1', currency: 'LINH_THACH', amount: '110', reason: 'QA refund' }),
    ]);
    expect(() => JSON.stringify(results)).not.toThrow();
    const [auctions, policies, anomalies, refund] = results;
    expect(auctions.data[0]).toMatchObject({ startPrice: '100', currentBid: '110', buyoutPrice: null });
    expect(policies.data[0]).toMatchObject({ minPrice: '30', maxPrice: null, listingFeeFlatOverride: '4' });
    expect(anomalies.data[0].totalValue).toBe('9007199254740993');
    expect(refund.data).toMatchObject({ id: 'entry-1', amount: '110' });
    expect(claimBox.deposit).toHaveBeenCalledWith(expect.objectContaining({
      characterId: 'player-1', amount: 110n, source: 'ADMIN_REFUND',
    }));
    expect(audit.write).toHaveBeenCalledWith(expect.objectContaining({
      actionType: 'MARKET_REFUND', adminUserId: 'admin-1', targetId: 'entry-1',
    }));
  });
});
