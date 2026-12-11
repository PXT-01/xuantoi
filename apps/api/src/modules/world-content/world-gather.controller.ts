import { Controller, Get, HttpCode, HttpException, HttpStatus, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../../common/prisma.service';
import { AuthService } from '../auth/auth.service';
import { CharacterService } from '../character/character.service';
import { dayBucketFor, getDailyRewardCapTz } from '../economy/reward-cap.service';
import { InventoryService } from '../inventory/inventory.service';
import { WorldCapError, WorldCapService } from './world-cap.service';

const nodes = new Map([
  ['wild-herb', 'linh_thao'],
  ['iron-vein', 'tinh_thiet'],
]);

function fail(code: string, status: HttpStatus): never {
  throw new HttpException({ ok: false, error: { code, message: code } }, status);
}

@Controller('world/gather')
export class WorldGatherController {
  constructor(
    private readonly auth: AuthService,
    private readonly characters: CharacterService,
    private readonly prisma: PrismaService,
    private readonly cap: WorldCapService,
    private readonly inventory: InventoryService,
  ) {}

  @Get()
  async list(@Req() req: Request) {
    const characterId = await this.characterId(req);
    const used = await this.prisma.dailyContentCap.findMany({
      where: {
        characterId,
        dayBucket: dayBucketFor(new Date(), getDailyRewardCapTz()),
        capKey: { in: [...nodes.keys()].map((node) => 'gather:' + node) },
        usedCount: { gt: 0 },
      },
      select: { capKey: true },
    });
    return { ok: true, data: { collected: used.map(({ capKey }) => capKey.slice('gather:'.length)) } };
  }

  @Post(':node')
  @HttpCode(200)
  async gather(@Req() req: Request, @Param('node') node: string) {
    const characterId = await this.characterId(req);
    const itemKey = nodes.get(node);
    if (!itemKey) fail('GATHER_NODE_NOT_FOUND', HttpStatus.NOT_FOUND);
    const loot = { itemKey, qty: 1 };
    try {
      await this.prisma.$transaction(async (tx) => {
        const lock = 'world-gather:' + characterId + ':' + node;
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lock}, 0))::text`;
        const usage = await this.cap.consumeDailyTx(tx, {
          characterId, capKey: 'gather:' + node, source: 'WORLD_GATHER', limitCount: 1, countDelta: 1, qtyDelta: loot.qty,
        });
        await this.inventory.grantTx(tx, characterId, [loot], {
          reason: 'WORLD_GATHER',
          refType: 'WorldGatherNode',
          refId: node + ':' + usage.dayBucket,
        });
      });
    } catch (error) {
      if (error instanceof WorldCapError && error.code === 'DAILY_CAP_REACHED') {
        fail('GATHER_ALREADY_COLLECTED', HttpStatus.CONFLICT);
      }
      throw error;
    }
    return { ok: true, data: loot };
  }

  private async characterId(req: Request): Promise<string> {
    const userId = await this.auth.userIdFromAccess(req.cookies?.xt_access);
    if (!userId) fail('UNAUTHENTICATED', HttpStatus.UNAUTHORIZED);
    const character = await this.characters.findByUser(userId);
    if (!character) fail('NO_CHARACTER', HttpStatus.NOT_FOUND);
    return character.id;
  }
}
