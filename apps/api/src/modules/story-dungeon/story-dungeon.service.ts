import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  CurrencyKind,
  Prisma,
  StoryDungeonRunStatus,
  type StoryDungeonRun,
} from '@prisma/client';
import {
  bossByKey,
  HAC_LAM_TRIAL_KEY,
  HAU_SON_DUNGEON_KEY,
  HAU_SON_SEARCH_COSTS,
  monsterByKey,
  realmByKey,
  STORY_DUNGEONS,
  storyDungeonByKey,
  storyTrialConfigByKey,
  storyTrialMonster,
  computeStoryDungeonStatus,
  type BossDef,
  type MonsterDef,
  type QuestStateForStoryDungeon,
  type StoryDungeonAvailabilityStatus,
  type StoryDungeonRewardHint,
  type StoryDungeonTemplateDef,
} from '@xuantoi/shared';
import { PrismaService } from '../../common/prisma.service';
import { lockCharacter } from '../../common/character-lock';
import { CurrencyService } from '../character/currency.service';
import { InventoryService } from '../inventory/inventory.service';
import { QuestService } from '../quest/quest.service';
import { Phase33StoryService } from '../story-v2/story-v2.service';
import { CombatError, CombatService, type EncounterView } from '../combat/combat.service';

/**
 * Phase 12.8.A + 12.8.B — Story Dungeon API service.
 *
 * Phase 12.8.A read-only path:
 *   - Trả về catalog snapshot `STORY_DUNGEONS` (filter `enabled=true`).
 *   - Compute status `locked / available / cleared` per template từ
 *     `QuestProgress` (read-only) + `Character.realmKey` (qua `realmByKey`).
 *   - Hydrate boss/monster preview cho FE list (kèm tên + element + rarity).
 *
 * Phase 12.8.B runtime path:
 *   - `startRun(userId, key)` — server-authoritative gate (quest + minRealm
 *     + oneTime). Retry trả lại lượt đang chơi hoặc lượt giới hạn một lần đang chờ thưởng.
 *   - `advance(userId, runId)` — kill 1 monster theo `currentStep` index;
 *     fail-soft `QuestService.track('kill','monster',...)` cho mỗi
 *     monster.key + questTargetIds (mirror DungeonRunService.nextEncounter).
 *   - `clear(userId, runId)` ghi trạng thái CLEARED và mục tiêu quest trong cùng transaction.
 *   - `claim(userId, runId)` — atomic transaction: CAS `claimedAt=null`
 *     guard + grant currency/items/exp via `CurrencyService.applyTx` +
 *     `InventoryService.grantTx` + `tx.character.update({ exp })` với
 *     reason `STORY_DUNGEON_REWARD`, refType `StoryDungeonRun`,
 *     refId=runId. Idempotent — race 2 claim cùng runId chỉ 1 winner.
 *
 * Server-authoritative invariants:
 *   - Auth: caller phải có `Character` row (controller resolve `userId`
 *     qua cookie `xt_access`). Throw `StoryDungeonError('NO_CHARACTER')`.
 *   - Status compute (read-only): dựa thuần vào `QuestProgress.status` +
 *     step progress (`stepProgress` JSON) + `Character.realmKey.order`.
 *     KHÔNG cộng/trừ state phía service.
 *   - One-time: nếu `template.oneTime`, reject `start` nếu `(characterId,
 *     templateKey)` đã có row `claimedAt != null`.
 *   - Ownership: mọi mutation (`advance`, `clear`, `claim`) check
 *     `run.characterId` match user's character.
 *   - Idempotent claim: CAS `where { id, status: CLEARED, claimedAt: null }`
 *     updateMany count=1 winner.
 */

export class StoryDungeonError extends Error {
  constructor(
    public code:
      | 'NO_CHARACTER'
      | 'DUNGEON_NOT_FOUND'
      | 'DUNGEON_LOCKED'
      | 'DUNGEON_ALREADY_CLEARED'
      | 'ALREADY_IN_RUN'
      | 'ALREADY_IN_FIGHT'
      | 'RUN_NOT_FOUND'
      | 'RUN_NOT_OWNED'
      | 'RUN_NOT_ACTIVE'
      | 'RUN_STEP_INVALID'
      | 'RUN_COMBAT_REQUIRED'
      | 'RUN_SEARCH_UNAVAILABLE'
      | 'SEARCH_RESOURCE_LOW'
      | 'RUN_NOT_CLEARED'
      | 'RUN_ALREADY_CLAIMED'
      | 'RUN_NO_REWARD',
  ) {
    super(code);
  }
}

export interface StoryDungeonMonsterPreview {
  key: string;
  name: string;
  element?: string | null;
  level?: number | null;
}

export interface StoryDungeonBossPreview {
  key: string;
  name: string;
  recommendedRealm: string;
  regionKey?: string | null;
}

export interface StoryDungeonView {
  key: string;
  titleI18nKey: string;
  descriptionI18nKey: string;
  titleVi: string;
  descriptionVi: string;
  requiredQuestKey: string;
  requiredQuestStep: string | null;
  regionKey: string;
  recommendedRealm: string;
  minRealmKey: string | null;
  npcKey: string | null;
  entryDialogueKey: string | null;
  clearDialogueKey: string | null;
  monsters: StoryDungeonMonsterPreview[];
  boss: StoryDungeonBossPreview | null;
  rewardHint: StoryDungeonRewardHint | null;
  oneTime: boolean;
  status: StoryDungeonAvailabilityStatus;
  combatTrial?: true;
}

/**
 * Phase 12.8.B — Per-monster killed entry (mirror DungeonRun.killedMonsters
 * shape, KHÔNG có loot drop để giữ runtime đơn giản — story dungeon reward
 * chỉ ở claim path qua `rewardHint`).
 */
export interface StoryDungeonRunKilledEntry {
  monsterKey: string;
  killedAt: string;
}

export interface StoryDungeonRunView {
  id: string;
  templateKey: string;
  status: StoryDungeonRunStatus;
  currentStep: number;
  totalSteps: number;
  /** Monster `template.monsterKeys[currentStep]` (next monster cần đánh).
   * `null` khi run CLEARED/CLAIMED/FAILED hoặc index out-of-range. */
  currentMonster: MonsterDef | null;
  killedMonsters: StoryDungeonRunKilledEntry[];
  startedAt: string;
  clearedAt: string | null;
  claimedAt: string | null;
  /** Reward catalog snapshot — FE render preview claim button. */
  rewardHint: StoryDungeonRewardHint | null;
  encounter?: EncounterView;
}

export interface StoryDungeonClaimResult {
  runId: string;
  templateKey: string;
  claimedAt: Date;
  granted: {
    linhThach: number;
    tienNgoc: number;
    exp: number;
    items: Array<{ itemKey: string; qty: number }>;
  };
}

interface CharCtx {
  claimedTemplateKeys: Set<string>;
  realmOrder: number;
  questStateByKey: Map<string, QuestStateForStoryDungeon>;
  questStepProgressByKey: Map<string, Record<string, number>>;
}

function readStepProgressJson(raw: Prisma.JsonValue | null | undefined): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      out[k] = Math.floor(v);
    }
  }
  return out;
}

function readKilledMonsters(json: Prisma.JsonValue | null): StoryDungeonRunKilledEntry[] {
  if (!Array.isArray(json)) return [];
  const out: StoryDungeonRunKilledEntry[] = [];
  for (const v of json) {
    if (
      v &&
      typeof v === 'object' &&
      !Array.isArray(v) &&
      typeof (v as Record<string, unknown>).monsterKey === 'string' &&
      typeof (v as Record<string, unknown>).killedAt === 'string'
    ) {
      out.push({
        monsterKey: (v as Record<string, string>).monsterKey,
        killedAt: (v as Record<string, string>).killedAt,
      });
    }
  }
  return out;
}

function monsterPreview(m: MonsterDef): StoryDungeonMonsterPreview {
  return {
    key: m.key,
    name: m.name,
    element: m.element ?? null,
    level: typeof m.level === 'number' ? m.level : null,
  };
}

function bossPreview(b: BossDef): StoryDungeonBossPreview {
  return {
    key: b.key,
    name: b.name,
    recommendedRealm: b.recommendedRealm,
    regionKey: b.regionKey ?? null,
  };
}

function buildView(
  template: StoryDungeonTemplateDef,
  status: StoryDungeonAvailabilityStatus,
): StoryDungeonView {
  const monsters: StoryDungeonMonsterPreview[] = [];
  const combatTrial = storyTrialConfigByKey(template.key);
  for (const mk of combatTrial ? [combatTrial.monsterKey] : template.monsterKeys) {
    const m = monsterByKey(mk);
    if (m) monsters.push(monsterPreview(combatTrial ? storyTrialMonster(m, combatTrial) : m));
  }
  const boss = template.bossKey ? bossByKey(template.bossKey) : undefined;
  return {
    key: template.key,
    titleI18nKey: template.titleI18nKey,
    descriptionI18nKey: template.descriptionI18nKey,
    titleVi: template.titleVi,
    descriptionVi: template.descriptionVi,
    requiredQuestKey: template.requiredQuestKey,
    requiredQuestStep: template.requiredQuestStep ?? null,
    regionKey: template.regionKey,
    recommendedRealm: template.recommendedRealm,
    minRealmKey: template.minRealmKey ?? null,
    npcKey: template.npcKey ?? null,
    entryDialogueKey: template.entryDialogueKey ?? null,
    clearDialogueKey: template.clearDialogueKey ?? null,
    monsters,
    boss: boss ? bossPreview(boss) : null,
    rewardHint: template.rewardHint ?? null,
    oneTime: template.oneTime,
    status,
    ...(combatTrial ? { combatTrial: true } : {}),
  };
}

@Injectable()
export class StoryDungeonService {
  constructor(
    private readonly prisma: PrismaService,
    // Phase 12.8.B — claim path injects via Optional + token để Phase 12.8.A
    // tests trực tiếp construct service với chỉ `prisma` vẫn pass (read-only
    // path không cần các service runtime).
    @Optional() @Inject(CurrencyService) private readonly currency?: CurrencyService,
    @Optional() @Inject(InventoryService) private readonly inventory?: InventoryService,
    @Optional() @Inject(QuestService) private readonly quests?: QuestService,
    // Phase 33.3 — Story V2 (Phase 33 catalog) kill/collect step deep wire.
    // Optional → giữ Phase 12 story-dungeon path unchanged khi DI thiếu module.
    @Optional()
    @Inject(Phase33StoryService)
    private readonly phase33Story?: Phase33StoryService,
    @Optional() private readonly combat?: CombatService,
  ) {}

  // ──────────────────────────────────────────────────────────────────────
  // Phase 12.8.A read-only API
  // ──────────────────────────────────────────────────────────────────────

  async listForUser(userId: string): Promise<StoryDungeonView[]> {
    const ctx = await this.loadCtx(userId);
    return STORY_DUNGEONS.filter((t) => t.enabled).map((t) =>
      buildView(t, this.computeStatus(t, ctx)),
    );
  }

  async getByKey(userId: string, key: string): Promise<StoryDungeonView> {
    const template = storyDungeonByKey(key);
    if (!template || !template.enabled) {
      throw new StoryDungeonError('DUNGEON_NOT_FOUND');
    }
    const ctx = await this.loadCtx(userId);
    return buildView(template, this.computeStatus(template, ctx));
  }

  async getPreparation(userId: string, key: string) {
    if (key !== HAC_LAM_TRIAL_KEY || !this.combat) throw new StoryDungeonError('DUNGEON_NOT_FOUND');
    try {
      return await this.combat.previewStoryTrial(userId, key);
    } catch (error) {
      if (error instanceof CombatError && (error.code === 'NO_CHARACTER' || error.code === 'DUNGEON_NOT_FOUND')) {
        throw new StoryDungeonError(error.code);
      }
      throw error;
    }
  }

  /**
   * Phase 12.8.C — surface ACTIVE / CLEARED-but-unclaimed run cho FE list
   * UI biết "tôi đang trong run nào" + render run panel inline khi reload
   * trang. Trả `null` nếu không có run cần xử lý:
   *  - run đã CLAIMED không cần panel; trận chính tuyến FAILED mới nhất có thể thử lại.
   *  - 1 character chỉ có tối đa 1 ACTIVE run (`startRun` invariant
   *    `ALREADY_IN_RUN`); nếu có nhiều CLEARED chưa claim → ưu tiên cái
   *    `startedAt` mới nhất.
   *  - template legacy / disabled → trả `null` defensive (FE không có
   *    catalog entry để render).
   */
  async getActiveRun(userId: string): Promise<StoryDungeonRunView | null> {
    const characterId = await this.requireCharacterId(userId);
    let run = await this.prisma.storyDungeonRun.findFirst({
      where: {
        characterId,
        status: {
          in: [StoryDungeonRunStatus.ACTIVE, StoryDungeonRunStatus.CLEARED],
        },
      },
      orderBy: { startedAt: 'desc' },
    });
    if (!run) {
      const latest = await this.prisma.storyDungeonRun.findFirst({
        where: {
          characterId,
          templateKey: { in: STORY_DUNGEONS.filter((template) => template.enabled &&
            storyTrialConfigByKey(template.key)).map((template) => template.key) },
        },
        orderBy: { startedAt: 'desc' },
      });
      if (latest?.status === StoryDungeonRunStatus.FAILED) run = latest;
    }
    if (!run) return null;
    const template = storyDungeonByKey(run.templateKey);
    if (!template) return null;
    const encounter = storyTrialConfigByKey(template.key)
      ? await this.combat?.getStoryTrialEncounter(this.prisma, run) : undefined;
    return this.toView(run, template, encounter);
  }

  // ──────────────────────────────────────────────────────────────────────
  // Phase 12.8.B runtime API
  // ──────────────────────────────────────────────────────────────────────

  /**
   * POST /story/dungeons/:key/start.
   *
   * Validate ordered:
   *  1. NO_CHARACTER (caller chưa có character).
   *  2. DUNGEON_NOT_FOUND (key invalid hoặc enabled=false).
   *  3. DUNGEON_LOCKED (quest gate / minRealm gate fail per
   *     `computeStoryDungeonStatus` returning `'locked'`).
   *  4. DUNGEON_ALREADY_CLEARED (oneTime + đã có row claimedAt cho
   *     `(characterId, templateKey)`).
   *  5. Idempotent: nếu đã có ACTIVE run cùng templateKey → trả về run đó
   *     (không tạo mới). Nếu có ACTIVE run khác templateKey → ALREADY_IN_RUN.
   *  6. Tạo row mới `status=ACTIVE, currentStep=0`.
   */
  async startRun(userId: string, key: string): Promise<StoryDungeonRunView> {
    const template = storyDungeonByKey(key);
    if (!template || !template.enabled) {
      throw new StoryDungeonError('DUNGEON_NOT_FOUND');
    }

    const characterId = await this.requireCharacterId(userId);
    return this.prisma.$transaction(async (tx) => {
      await lockCharacter(tx, characterId);
      const ctx = await this.loadCtx(userId, tx);
      if (this.computeStatus(template, ctx) === 'locked') {
        throw new StoryDungeonError('DUNGEON_LOCKED');
      }
      if (template.oneTime && ctx.claimedTemplateKeys.has(template.key)) {
        throw new StoryDungeonError('DUNGEON_ALREADY_CLEARED');
      }

      const existing = await tx.storyDungeonRun.findFirst({
        where: {
          characterId,
          templateKey: template.key,
          status: {
            in: template.oneTime
              ? [StoryDungeonRunStatus.ACTIVE, StoryDungeonRunStatus.CLEARED]
              : [StoryDungeonRunStatus.ACTIVE],
          },
        },
        orderBy: { startedAt: 'desc' },
      });
      if (existing) return this.openRunTx(tx, existing, template);

      const otherActive = await tx.storyDungeonRun.findFirst({
        where: { characterId, status: StoryDungeonRunStatus.ACTIVE },
        select: { id: true },
      });
      if (otherActive) throw new StoryDungeonError('ALREADY_IN_RUN');
      if (template.monsterKeys.length === 0) throw new StoryDungeonError('DUNGEON_NOT_FOUND');

      const run = await tx.storyDungeonRun.create({
        data: {
          characterId,
          templateKey: template.key,
          status: StoryDungeonRunStatus.ACTIVE,
          currentStep: 0,
          killedMonsters: [],
        },
      });
      return this.openRunTx(tx, run, template);
    });
  }

  /**
   * POST /story/dungeons/:runId/advance.
   *
   * Resolve monster `template.monsterKeys[currentStep]` as killed:
   *   1. Validate run + ownership + status=ACTIVE + step trong range.
   *   2. CAS update `currentStep` (idx → idx+1), append `killedMonsters` JSON.
   *   3. fail-soft `QuestService.track('kill','monster',[monster.key,
   *      ...questTargetIds])` (mirror DungeonRunService.nextEncounter).
   *
   * Re-advance race: CAS guard `where { id, status: ACTIVE, currentStep: idx }`
   * — count !== 1 → RUN_NOT_ACTIVE.
   *
   * Note: advance KHÔNG auto-clear khi `currentStep` chạm cuối — caller phải
   * gọi `clear` riêng. Tách biệt để FE có animation kill cuối + dialog
   * trước khi confirm clear.
   */
  async advance(userId: string, runId: string): Promise<StoryDungeonRunView> {
    const characterId = await this.requireCharacterId(userId);
    const run = await this.prisma.storyDungeonRun.findUnique({ where: { id: runId } });
    if (!run) throw new StoryDungeonError('RUN_NOT_FOUND');
    if (run.characterId !== characterId) {
      throw new StoryDungeonError('RUN_NOT_OWNED');
    }
    if (run.status !== StoryDungeonRunStatus.ACTIVE) {
      throw new StoryDungeonError('RUN_NOT_ACTIVE');
    }

    const template = storyDungeonByKey(run.templateKey);
    if (!template) throw new StoryDungeonError('DUNGEON_NOT_FOUND');
    if (storyTrialConfigByKey(template.key)) throw new StoryDungeonError('RUN_COMBAT_REQUIRED');

    const idx = run.currentStep;
    if (idx >= template.monsterKeys.length) {
      // Edge case: index past end nhưng status vẫn ACTIVE — caller phải gọi
      // `clear` thay vì `advance`.
      throw new StoryDungeonError('RUN_STEP_INVALID');
    }
    const monsterKey = template.monsterKeys[idx];
    const monster = monsterByKey(monsterKey);
    if (!monster) throw new StoryDungeonError('DUNGEON_NOT_FOUND');

    const nowIso = new Date().toISOString();
    const killed = readKilledMonsters(run.killedMonsters);
    killed.push({ monsterKey, killedAt: nowIso });
    const nextIndex = idx + 1;

    const upd = await this.prisma.storyDungeonRun.updateMany({
      where: {
        id: run.id,
        status: StoryDungeonRunStatus.ACTIVE,
        currentStep: idx,
      },
      data: {
        currentStep: nextIndex,
        killedMonsters: killed as unknown as Prisma.InputJsonValue,
      },
    });
    if (upd.count !== 1) throw new StoryDungeonError('RUN_NOT_ACTIVE');

    // fail-soft quest kill tracking — mirror DungeonRunService.nextEncounter.
    if (this.quests) {
      const trackIds = new Set<string>([monster.key]);
      for (const id of monster.questTargetIds ?? []) trackIds.add(id);
      for (const id of trackIds) {
        try {
          await this.quests.track(characterId, 'kill', 'monster', id, 1);
        } catch {
          // fail-soft: quest tracking lỗi không break flow.
        }
      }
    }
    // Phase 33.3 — Story V2 kill step tracking, fail-soft, additive.
    if (this.phase33Story) {
      const trackIds = new Set<string>([monster.key]);
      for (const id of monster.questTargetIds ?? []) trackIds.add(id);
      for (const id of trackIds) {
        try {
          await this.phase33Story.track(characterId, 'kill', 'monster', id, 1);
        } catch {
          // fail-soft: Story V2 không break Phase 12 story-dungeon path.
        }
      }
    }

    const fresh = await this.prisma.storyDungeonRun.findUnique({ where: { id: run.id } });
    return this.toView(fresh!, template);
  }

  /**
   * POST /story/dungeons/:runId/clear.
   *
   * Validate ordered:
   *  1. NO_CHARACTER / RUN_NOT_FOUND / RUN_NOT_OWNED.
   *  2. status phải ACTIVE — re-clear khi đã CLEARED → RUN_NOT_ACTIVE
   *     (idempotency: 2nd call không double quest progress).
   *  3. `currentStep === monsterKeys.length` — chưa hết encounter → RUN_STEP_INVALID.
   *  4. CAS `status=ACTIVE → CLEARED + clearedAt=now`.
   *  5. Auto-advance quest step (set `stepProgress[requiredQuestStep]=count`)
   *     + auto-COMPLETE quest nếu mọi step done. Fail-soft khi quest đã
   *     CLAIMED/COMPLETED — KHÔNG throw 500.
   */
  async clear(userId: string, runId: string): Promise<StoryDungeonRunView> {
    const characterId = await this.requireCharacterId(userId);
    const run = await this.prisma.storyDungeonRun.findUnique({ where: { id: runId } });
    if (!run) throw new StoryDungeonError('RUN_NOT_FOUND');
    if (run.characterId !== characterId) {
      throw new StoryDungeonError('RUN_NOT_OWNED');
    }
    const template = storyDungeonByKey(run.templateKey);
    if (!template) throw new StoryDungeonError('DUNGEON_NOT_FOUND');
    const combatTrial = storyTrialConfigByKey(template.key);
    if (combatTrial && run.status === StoryDungeonRunStatus.CLEARED) {
      const encounter = await this.combat?.getStoryTrialEncounter(this.prisma, run);
      return this.toView(run, template, encounter);
    }
    if (run.status !== StoryDungeonRunStatus.ACTIVE) throw new StoryDungeonError('RUN_NOT_ACTIVE');

    if (run.currentStep < template.monsterKeys.length) {
      if (combatTrial) throw new StoryDungeonError('RUN_COMBAT_REQUIRED');
      throw new StoryDungeonError('RUN_STEP_INVALID');
    }

    return this.prisma.$transaction(async (tx) => {
      await lockCharacter(tx, characterId);
      const upd = await tx.storyDungeonRun.updateMany({
        where: { id: run.id, status: StoryDungeonRunStatus.ACTIVE },
        data: {
          status: StoryDungeonRunStatus.CLEARED,
          clearedAt: new Date(),
        },
      });
      if (upd.count !== 1) throw new StoryDungeonError('RUN_NOT_ACTIVE');

      await this.quests?.recordStoryDungeonClear(characterId, template, tx);
      const fresh = await tx.storyDungeonRun.findUniqueOrThrow({ where: { id: run.id } });
      return this.toView(fresh, template);
    });
  }

  async searchBackMountain(
    userId: string,
    runId: string,
    path: keyof typeof HAU_SON_SEARCH_COSTS,
  ): Promise<StoryDungeonRunView> {
    const characterId = await this.requireCharacterId(userId);
    const template = storyDungeonByKey(HAU_SON_DUNGEON_KEY)!;
    return this.prisma.$transaction(async (tx) => {
      await lockCharacter(tx, characterId);
      const run = await tx.storyDungeonRun.findUnique({ where: { id: runId } });
      if (!run) throw new StoryDungeonError('RUN_NOT_FOUND');
      if (run.characterId !== characterId) throw new StoryDungeonError('RUN_NOT_OWNED');
      if (run.templateKey !== template.key) throw new StoryDungeonError('RUN_SEARCH_UNAVAILABLE');
      if (run.status === StoryDungeonRunStatus.CLEARED || run.status === StoryDungeonRunStatus.CLAIMED) {
        return this.toView(run, template);
      }
      if (run.status !== StoryDungeonRunStatus.ACTIVE) throw new StoryDungeonError('RUN_NOT_ACTIVE');
      if (run.currentStep < template.monsterKeys.length) {
        const cost = HAU_SON_SEARCH_COSTS[path];
        const payment: Prisma.CharacterUpdateManyArgs = 'mp' in cost
          ? { where: { id: characterId, mp: { gte: cost.mp } }, data: { mp: { decrement: cost.mp } } }
          : { where: { id: characterId, stamina: { gte: cost.stamina } }, data: { stamina: { decrement: cost.stamina } } };
        const spent = await tx.character.updateMany(payment);
        if (spent.count !== 1) throw new StoryDungeonError('SEARCH_RESOURCE_LOW');
      }
      const changed = await tx.storyDungeonRun.updateMany({
        where: { id: run.id, status: StoryDungeonRunStatus.ACTIVE },
        data: {
          status: StoryDungeonRunStatus.CLEARED,
          clearedAt: new Date(),
          currentStep: template.monsterKeys.length,
        },
      });
      if (changed.count !== 1) throw new StoryDungeonError('RUN_NOT_ACTIVE');
      await this.quests?.recordStoryDungeonClear(characterId, template, tx);
      const fresh = await tx.storyDungeonRun.findUniqueOrThrow({ where: { id: runId } });
      return this.toView(fresh, template);
    });
  }

  /**
   * POST /story/dungeons/:runId/claim.
   *
   * Atomic flow trong 1 `prisma.$transaction`:
   *   1. CAS guard `updateMany({ where: { id, status: 'CLEARED', claimedAt: null } })`
   *      → set `status='CLAIMED'`, `claimedAt=now()`. Race-safe: 2 concurrent
   *      claim cùng runId, đúng 1 winner.
   *   2. Grant linhThach / tienNgoc qua `CurrencyService.applyTx` với
   *      `reason='STORY_DUNGEON_REWARD'` + `refType='StoryDungeonRun'` +
   *      `refId=runId`.
   *   3. Grant exp trực tiếp qua `tx.character.update({ increment })`.
   *   4. Grant items qua `InventoryService.grantTx` với cùng reason/refType/refId.
   *
   * @throws StoryDungeonError('RUN_ALREADY_CLAIMED') CAS lose / 2nd call.
   */
  async claim(userId: string, runId: string): Promise<StoryDungeonClaimResult> {
    if (!this.currency || !this.inventory) {
      // Defensive — controller wire mọi service. Test direct construct
      // service phải pass cả 3 dependency để không hit branch này.
      throw new StoryDungeonError('RUN_NO_REWARD');
    }
    const characterId = await this.requireCharacterId(userId);
    const run = await this.prisma.storyDungeonRun.findUnique({ where: { id: runId } });
    if (!run) throw new StoryDungeonError('RUN_NOT_FOUND');
    if (run.characterId !== characterId) {
      throw new StoryDungeonError('RUN_NOT_OWNED');
    }
    if (run.status === StoryDungeonRunStatus.CLAIMED || run.claimedAt !== null) {
      throw new StoryDungeonError('RUN_ALREADY_CLAIMED');
    }
    if (run.status !== StoryDungeonRunStatus.CLEARED) {
      throw new StoryDungeonError('RUN_NOT_CLEARED');
    }

    const template = storyDungeonByKey(run.templateKey);
    if (!template) throw new StoryDungeonError('DUNGEON_NOT_FOUND');
    const reward = template.rewardHint;
    if (!reward) throw new StoryDungeonError('RUN_NO_REWARD');

    const currency = this.currency;
    const inventory = this.inventory;

    return this.prisma.$transaction(async (tx) => {
      const claimedAt = new Date();
      await lockCharacter(tx, characterId);
      const upd = await tx.storyDungeonRun.updateMany({
        where: {
          id: run.id,
          status: StoryDungeonRunStatus.CLEARED,
          claimedAt: null,
        },
        data: {
          status: StoryDungeonRunStatus.CLAIMED,
          claimedAt,
        },
      });
      if (upd.count !== 1) {
        throw new StoryDungeonError('RUN_ALREADY_CLAIMED');
      }

      const linhThach = reward.linhThach ?? 0;
      const tienNgoc = reward.tienNgoc ?? 0;
      const exp = reward.exp ?? 0;

      if (linhThach > 0) {
        await currency.applyTx(tx, {
          characterId,
          currency: CurrencyKind.LINH_THACH,
          delta: BigInt(linhThach),
          reason: 'STORY_DUNGEON_REWARD',
          refType: 'StoryDungeonRun',
          refId: run.id,
        });
      }
      if (tienNgoc > 0) {
        await currency.applyTx(tx, {
          characterId,
          currency: CurrencyKind.TIEN_NGOC,
          delta: BigInt(tienNgoc),
          reason: 'STORY_DUNGEON_REWARD',
          refType: 'StoryDungeonRun',
          refId: run.id,
        });
      }
      if (exp > 0) {
        await tx.character.update({
          where: { id: characterId },
          data: { exp: { increment: BigInt(exp) } },
        });
      }

      const grantedItems: Array<{ itemKey: string; qty: number }> = [];
      if (reward.items && reward.items.length > 0) {
        const grantList = reward.items.map((it) => ({
          itemKey: it.itemKey,
          qty: it.qty,
        }));
        await inventory.grantTx(tx, characterId, grantList, {
          reason: 'STORY_DUNGEON_REWARD',
          refType: 'StoryDungeonRun',
          refId: run.id,
        });
        grantedItems.push(...grantList);
      }

      return {
        runId: run.id,
        templateKey: run.templateKey,
        claimedAt,
        granted: {
          linhThach,
          tienNgoc,
          exp,
          items: grantedItems,
        },
      };
    });
  }

  // ──────────────────────────────────────────────────────────────────────
  // Internal helpers
  // ──────────────────────────────────────────────────────────────────────

  private async openRunTx(
    tx: Prisma.TransactionClient,
    run: StoryDungeonRun,
    template: StoryDungeonTemplateDef,
  ): Promise<StoryDungeonRunView> {
    if (!storyTrialConfigByKey(template.key)) return this.toView(run, template);
    if (run.status === StoryDungeonRunStatus.CLEARED) {
      const encounter = await this.combat?.getStoryTrialEncounter(tx, run);
      return this.toView(run, template, encounter);
    }
    // A legacy run that defeated its final opponent already earned this clear.
    if (run.currentStep >= template.monsterKeys.length) {
      const cleared = await tx.storyDungeonRun.update({
        where: { id: run.id },
        data: { status: StoryDungeonRunStatus.CLEARED, clearedAt: new Date() },
      });
      await this.quests?.recordStoryDungeonClear(run.characterId, template, tx);
      return this.toView(cleared, template);
    }
    if (!this.combat) throw new StoryDungeonError('RUN_COMBAT_REQUIRED');
    try {
      const encounter = await this.combat.startStoryTrialTx(tx, run);
      return this.toView(run, template, encounter);
    } catch (error) {
      if (error instanceof CombatError && error.code === 'ALREADY_IN_FIGHT') {
        throw new StoryDungeonError(error.code);
      }
      throw error;
    }
  }

  private computeStatus(
    template: StoryDungeonTemplateDef,
    ctx: CharCtx,
  ): StoryDungeonAvailabilityStatus {
    if (template.oneTime && ctx.claimedTemplateKeys.has(template.key)) return 'cleared';
    return computeStoryDungeonStatus(template, {
      realmOrder: ctx.realmOrder,
      questStateByKey: ctx.questStateByKey,
      questStepProgress: ctx.questStepProgressByKey,
    });
  }

  private async loadCtx(userId: string, db: Prisma.TransactionClient = this.prisma): Promise<CharCtx> {
    const char = await db.character.findUnique({
      where: { userId },
      select: { id: true, realmKey: true },
    });
    if (!char) throw new StoryDungeonError('NO_CHARACTER');
    const realmOrder = realmByKey(char.realmKey)?.order ?? 0;
    const [rows, claimedRuns] = await Promise.all([
      db.questProgress.findMany({
        where: { characterId: char.id },
        select: { questKey: true, status: true, stepProgress: true },
      }),
      db.storyDungeonRun.findMany({
        where: { characterId: char.id, claimedAt: { not: null } },
        select: { templateKey: true },
      }),
    ]);
    const questStateByKey = new Map<string, QuestStateForStoryDungeon>();
    const questStepProgressByKey = new Map<string, Record<string, number>>();
    for (const r of rows) {
      const status = r.status as string;
      // Map Prisma `QuestStatus` (LOCKED|AVAILABLE|ACCEPTED|COMPLETED|CLAIMED)
      // → `QuestStateForStoryDungeon` (NOT_STARTED|AVAILABLE|ACCEPTED|COMPLETED|CLAIMED).
      // `LOCKED` collapse vào NOT_STARTED (compute coi như chưa qualify).
      switch (status) {
        case 'AVAILABLE':
        case 'ACCEPTED':
        case 'COMPLETED':
        case 'CLAIMED':
          questStateByKey.set(r.questKey, status);
          break;
        default:
          questStateByKey.set(r.questKey, 'NOT_STARTED');
      }
      questStepProgressByKey.set(r.questKey, readStepProgressJson(r.stepProgress));
    }
    return {
      claimedTemplateKeys: new Set(claimedRuns.map((run) => run.templateKey)),
      realmOrder,
      questStateByKey,
      questStepProgressByKey,
    };
  }

  private async requireCharacterId(userId: string): Promise<string> {
    const char = await this.prisma.character.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!char) throw new StoryDungeonError('NO_CHARACTER');
    return char.id;
  }

  private toView(
    run: StoryDungeonRun,
    template: StoryDungeonTemplateDef,
    encounter?: EncounterView | null,
  ): StoryDungeonRunView {
    const totalSteps = encounter ? encounter.dungeon.monsters.length : template.monsterKeys.length;
    const idx = encounter ? encounter.monsterIndex : run.currentStep;
    const currentMonsterKey =
      run.status === StoryDungeonRunStatus.ACTIVE && idx < totalSteps
        ? template.monsterKeys[idx]
        : null;
    const currentMonster = encounter
      ? run.status === StoryDungeonRunStatus.ACTIVE ? encounter.monster : null
      : currentMonsterKey ? monsterByKey(currentMonsterKey) ?? null : null;
    return {
      id: run.id,
      templateKey: run.templateKey,
      status: run.status,
      currentStep: idx,
      totalSteps,
      currentMonster,
      killedMonsters: readKilledMonsters(run.killedMonsters),
      startedAt: run.startedAt.toISOString(),
      clearedAt: run.clearedAt ? run.clearedAt.toISOString() : null,
      claimedAt: run.claimedAt ? run.claimedAt.toISOString() : null,
      rewardHint: template.rewardHint ?? null,
      ...(encounter ? { encounter } : {}),
    };
  }
}
