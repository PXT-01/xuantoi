import { Test } from '@nestjs/testing';
import { CurrencyKind } from '@prisma/client';
import { expect, it, vi } from 'vitest';
import { PrismaService } from '../../common/prisma.service';
import { AchievementService } from '../character/achievement.service';
import { CharacterService } from '../character/character.service';
import { CurrencyService } from '../character/currency.service';
import { GemService } from '../character/gem.service';
import { EconomyAnomalyScannerService } from '../economy/economy-anomaly-scanner.service';
import { InventoryService } from '../inventory/inventory.service';
import { MissionService } from '../mission/mission.service';
import { QuestService } from '../quest/quest.service';
import { RealtimeService } from '../realtime/realtime.service';
import { TopupService } from '../topup/topup.service';
import { AdminService } from './admin.service';

it('injects the available mission, achievement, gem and anomaly services', async () => {
  const track = vi.fn();
  const incrementProgress = vi.fn();
  const grantGems = vi.fn();
  const scanAdminGrantOverLimit = vi.fn();
  const provider = await Test.createTestingModule({
    providers: [
      AdminService,
      {
        provide: PrismaService,
        useValue: {
          user: { findUnique: vi.fn().mockResolvedValue({ role: 'PLAYER' }) },
          character: { findUnique: vi.fn().mockResolvedValue({ id: 'player-character' }) },
          adminAuditLog: { create: vi.fn() },
          $transaction: (work: (tx: object) => Promise<void>) => work({}),
        },
      },
      { provide: CharacterService, useValue: { findByUser: vi.fn().mockResolvedValue(null) } },
      { provide: CurrencyService, useValue: { applyTx: vi.fn() } },
      { provide: TopupService, useValue: {} },
      { provide: RealtimeService, useValue: {} },
      { provide: InventoryService, useValue: {} },
      { provide: QuestService, useValue: {} },
      { provide: MissionService, useValue: { track } },
      { provide: AchievementService, useValue: { incrementProgress } },
      { provide: GemService, useValue: { grantGems } },
      { provide: EconomyAnomalyScannerService, useValue: { scanAdminGrantOverLimit } },
    ],
  }).compile();

  try {
    const service = provider.get(AdminService);
    await service.grantMissionTrack('admin', 'ADMIN', 'player', {
      goalKind: 'BREAKTHROUGH', amount: 1, reason: 'smoke',
    });
    await service.grantAchievementTrack('admin', 'ADMIN', 'player', 'first_monster_kill');
    await service.grantGem('admin', 'ADMIN', 'player', 'gem_kim_pham', 1);
    await service.grantCurrency('admin', 'ADMIN', 'player', CurrencyKind.LINH_THACH, 10n, 'smoke');

    expect(track).toHaveBeenCalledWith('player-character', 'BREAKTHROUGH', 1);
    expect(incrementProgress).toHaveBeenCalledWith('player-character', 'first_monster_kill', 999_999);
    expect(grantGems).toHaveBeenCalledWith('player-character', 'gem_kim_pham', 1, {
      reason: 'ADMIN_GRANT', refType: 'User', refId: 'player',
    });
    expect(scanAdminGrantOverLimit).toHaveBeenCalledWith({
      actorUserId: 'admin', targetCharacterId: 'player-character',
      targetUserId: 'player', delta: 10n, reason: 'smoke',
    });
  } finally {
    await provider.close();
  }
});
