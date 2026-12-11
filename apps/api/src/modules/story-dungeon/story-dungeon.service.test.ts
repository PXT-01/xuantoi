/**
 * Phase 12.8.A + 12.8.B Story Dungeon — integration tests.
 *
 * Phase 12.8.A coverage (read-only):
 *   1. catalog invariant         — `packages/shared/src/story-dungeons.test.ts`.
 *   2. listForUser baseline      — Phàm Nhân, KHÔNG quest accept → mọi entry locked.
 *   3. listForUser quest accepted — step progress đạt count → status=available.
 *   4. listForUser quest claimed  — status=cleared.
 *   5. listForUser realm gate    — Phàm Nhân không đủ minRealm Kim Đan → locked.
 *   6. getByKey returns single template view + status.
 *   7. getByKey throws DUNGEON_NOT_FOUND cho key không tồn tại / disabled.
 *   8. listForUser throws NO_CHARACTER nếu user chưa có character row.
 *
 * Phase 12.8.B coverage (runtime + quest integration, 15 spec cases):
 *   1. list available story dungeon (read-only path baseline).
 *   2. locked dungeon cannot start.
 *   3. start story dungeon success.
 *   4. one-time dungeon cannot start again after clear/claim.
 *   5. advance step success.
 *   6. invalid advance reject.
 *   7. clear success.
 *   8. clear updates quest progress.
 *   9. claim reward success.
 *  10. double claim reject / no double reward.
 *  11. concurrent claim race only one success.
 *  12. non-owner cannot advance/claim run.
 *  13. retry clear does not double quest progress.
 *  14. existing dungeon-run tests vẫn pass (separate `dungeon-run.service.test.ts`).
 *  15. existing quest tests vẫn pass (separate `quest.service.test.ts`).
 */

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CurrencyKind, Prisma, StoryDungeonRunStatus } from '@prisma/client';
import { storyDungeonByKey } from '@xuantoi/shared';
import { PrismaService } from '../../common/prisma.service';
import { CharacterService } from '../character/character.service';
import { AlchemyService } from '../character/alchemy.service';
import type { EncounterView } from '../combat/combat.service';
import { HomesteadService } from '../homestead/homestead.service';
import { StoryDialogueService } from '../story-dialogue/story-dialogue.service';
import { ShopService } from '../shop/shop.service';
import { NpcAffinityService } from '../npc-affinity/npc-affinity.service';
import { RealtimeService } from '../realtime/realtime.service';
import type { RemoteConfigService } from '../remote-config/remote-config.service';
import { WorldCapService } from '../world-content/world-cap.service';
import {
  StoryDungeonError,
  StoryDungeonService,
} from './story-dungeon.service';
import {
  TEST_DATABASE_URL,
  makeStoryDungeonService,
  makeUserChar,
  wipeAll,
} from '../../test-helpers';

let prisma: PrismaService;
let service: StoryDungeonService;
/** Phase 12.8.B runtime fixture — wired via DI helper (currency/inventory/quests). */
let runtime: ReturnType<typeof makeStoryDungeonService>;

beforeAll(() => {
  process.env.DATABASE_URL = TEST_DATABASE_URL;
  prisma = new PrismaService();
  service = new StoryDungeonService(prisma);
  runtime = makeStoryDungeonService(prisma);
});

beforeEach(async () => {
  await wipeAll(prisma);
});

afterAll(async () => {
  await prisma.$disconnect();
});

afterEach(() => vi.restoreAllMocks());

const KEY_PHAMNHAN = 'story_dgn_phamnhan_back_mountain';
const KEY_LUYENKHI = 'story_dgn_luyenkhi_hac_lam_trial';
const KEY_TRUC_CO = 'story_dgn_truc_co_co_thu_ky';
const KEY_KIM_DAN = 'story_dgn_kim_dan_kim_son_thien_lo';
const QUEST_PHAMNHAN_REALM = 'phamnhan_realm_01';
const QUEST_LUYENKHI = 'luyenkhi_main_01';
const QUEST_TRUC_CO = 'truc_co_main_01';
const QUEST_KIM_DAN = 'kim_dan_main_01';

async function seedQuest(
  prisma: PrismaService,
  characterId: string,
  questKey: string,
  status: 'ACCEPTED' | 'COMPLETED' | 'CLAIMED',
  stepProgress: Record<string, number>,
): Promise<void> {
  await prisma.questProgress.create({
    data: {
      characterId,
      questKey,
      status,
      acceptedAt: new Date(),
      stepProgress: stepProgress as Prisma.InputJsonValue,
      completedAt: status === 'ACCEPTED' ? null : new Date(),
      claimedAt: status === 'CLAIMED' ? new Date() : null,
    },
  });
}

describe('StoryDungeonService.listForUser', () => {
  it('throws NO_CHARACTER nếu user chưa có character row', async () => {
    const user = await prisma.user.create({
      data: { email: 'no-char@xt.local', passwordHash: 'x' },
    });
    await expect(service.listForUser(user.id)).rejects.toThrow(
      new StoryDungeonError('NO_CHARACTER'),
    );
  });

  it('Phàm Nhân không có quest accepted → mọi entry status=locked', async () => {
    const { userId } = await makeUserChar(prisma, { realmKey: 'phamnhan' });
    const list = await service.listForUser(userId);
    expect(list.length).toBeGreaterThanOrEqual(3);
    for (const v of list) {
      expect(v.status, `${v.key}`).toBe('locked');
    }
  });

  it('quest accepted + step progress đạt count → status=available cho entry tương ứng', async () => {
    const { userId, characterId } = await makeUserChar(prisma, { realmKey: 'phamnhan' });
    // phamnhan_realm_01 step_01 (talk count=1).
    await seedQuest(prisma, characterId, QUEST_PHAMNHAN_REALM, 'ACCEPTED', {
      step_01: 1,
    });
    const list = await service.listForUser(userId);
    const entry = list.find((v) => v.key === KEY_PHAMNHAN)!;
    expect(entry.status).toBe('available');
    // Các entry khác vẫn locked vì quest tương ứng chưa accept.
    const luyen = list.find((v) => v.key === KEY_LUYENKHI)!;
    expect(luyen.status).toBe('locked');
  });

  it('quest accepted nhưng step progress chưa đạt count → status=locked', async () => {
    const { userId, characterId } = await makeUserChar(prisma, { realmKey: 'phamnhan' });
    await seedQuest(prisma, characterId, QUEST_PHAMNHAN_REALM, 'ACCEPTED', {
      step_01: 0,
    });
    const list = await service.listForUser(userId);
    const entry = list.find((v) => v.key === KEY_PHAMNHAN)!;
    expect(entry.status).toBe('locked');
  });

  it('quest CLAIMED → status=cleared', async () => {
    const { userId, characterId } = await makeUserChar(prisma, { realmKey: 'phamnhan' });
    await seedQuest(prisma, characterId, QUEST_PHAMNHAN_REALM, 'CLAIMED', {
      step_01: 1,
      step_02: 1,
      step_03: 1,
    });
    const list = await service.listForUser(userId);
    const entry = list.find((v) => v.key === KEY_PHAMNHAN)!;
    expect(entry.status).toBe('cleared');
  });

  it('quest COMPLETED → status=available (mọi step coi như đã đạt)', async () => {
    const { userId, characterId } = await makeUserChar(prisma, { realmKey: 'luyenkhi' });
    await seedQuest(prisma, characterId, QUEST_LUYENKHI, 'COMPLETED', {
      step_01: 0,
      step_02: 0,
    });
    const list = await service.listForUser(userId);
    const entry = list.find((v) => v.key === KEY_LUYENKHI)!;
    expect(entry.status).toBe('available');
  });

  it('Phàm Nhân không đủ minRealm Kim Đan → entry Kim Đan vẫn locked dù quest accepted', async () => {
    const { userId, characterId } = await makeUserChar(prisma, { realmKey: 'phamnhan' });
    await seedQuest(prisma, characterId, 'kim_dan_main_01', 'ACCEPTED', {
      step_01: 1,
      step_02: 1,
    });
    const list = await service.listForUser(userId);
    const entry = list.find((v) => v.key === KEY_KIM_DAN)!;
    expect(entry.status).toBe('locked');
  });

  it('view shape — boss preview + monster preview + rewardHint hydrated', async () => {
    const { userId } = await makeUserChar(prisma, { realmKey: 'phamnhan' });
    const list = await service.listForUser(userId);
    const entry = list.find((v) => v.key === KEY_PHAMNHAN)!;
    expect(entry.titleVi.length).toBeGreaterThan(0);
    expect(entry.descriptionVi.length).toBeGreaterThan(0);
    expect(entry.regionKey).toBe('son_coc');
    expect(entry.recommendedRealm).toBe('phamnhan');
    expect(entry.requiredQuestKey).toBe(QUEST_PHAMNHAN_REALM);
    expect(entry.requiredQuestStep).toBe('step_01');
    expect(entry.monsters.length).toBe(3);
    for (const m of entry.monsters) {
      expect(m.key.length).toBeGreaterThan(0);
      expect(m.name.length).toBeGreaterThan(0);
    }
    expect(entry.rewardHint?.linhThach).toBe(80);
    expect(entry.rewardHint?.exp).toBe(150);
    expect(entry.rewardHint?.items?.length).toBe(1);
  });
});

describe('StoryDungeonService.getByKey', () => {
  it('trả về template + status', async () => {
    const { userId } = await makeUserChar(prisma, { realmKey: 'phamnhan' });
    const view = await service.getByKey(userId, KEY_PHAMNHAN);
    expect(view.key).toBe(KEY_PHAMNHAN);
    expect(view.status).toBe('locked');
  });

  it('throws DUNGEON_NOT_FOUND cho key không tồn tại', async () => {
    const { userId } = await makeUserChar(prisma, { realmKey: 'phamnhan' });
    await expect(
      service.getByKey(userId, 'story_dgn_xxx_does_not_exist'),
    ).rejects.toThrow(new StoryDungeonError('DUNGEON_NOT_FOUND'));
  });

  it('reflects quest progress mutation between calls (server-authoritative)', async () => {
    const { userId, characterId } = await makeUserChar(prisma, { realmKey: 'phamnhan' });
    let view = await service.getByKey(userId, KEY_PHAMNHAN);
    expect(view.status).toBe('locked');
    await seedQuest(prisma, characterId, QUEST_PHAMNHAN_REALM, 'ACCEPTED', {
      step_01: 1,
    });
    view = await service.getByKey(userId, KEY_PHAMNHAN);
    expect(view.status).toBe('available');
  });
});

// ============================================================================
// Phase 12.8.B — Runtime + Quest Integration tests (15 spec cases)
// ============================================================================

/**
 * Helper Phase 12.8.B — bootstrap player + quest accept để dungeon `available`.
 * Mirror compute logic: seed `phamnhan_realm_01` ACCEPTED + step_01 progress=1.
 */
async function bootstrapPhamNhanReady(
  realmKey: string = 'phamnhan',
): Promise<{ userId: string; characterId: string }> {
  const { userId, characterId } = await makeUserChar(prisma, { realmKey });
  await seedQuest(prisma, characterId, QUEST_PHAMNHAN_REALM, 'ACCEPTED', {
    step_01: 1,
  });
  return { userId, characterId };
}

async function advanceUntilCleared(userId: string, runId: string, templateKey = KEY_PHAMNHAN): Promise<void> {
  const template = storyDungeonByKey(templateKey)!;
  for (let i = 0; i < template.monsterKeys.length; i++) {
    await runtime.story.advance(userId, runId);
  }
  await runtime.story.clear(userId, runId);
}

type TrialAction = Omit<Parameters<typeof runtime.combat.action>[2], 'expectedTurn'>;

async function fightTrial(
  userId: string,
  initial: EncounterView,
  choose: (state: EncounterView) => TrialAction,
  replay = false,
): Promise<EncounterView> {
  let fight = initial;
  for (let turn = 0; turn < 18 && fight.status === 'ACTIVE'; turn++) {
    expect(fight.trial?.turns).toBe(turn);
    const action = { ...choose(fight), expectedTurn: turn };
    if (replay) {
      const [first, duplicate] = await Promise.all([
        runtime.combat.action(userId, fight.id, action),
        runtime.combat.action(userId, fight.id, action),
      ]);
      expect(duplicate.trial).toEqual(first.trial);
      fight = first;
    } else {
      fight = await runtime.combat.action(userId, fight.id, action);
    }
  }
  return fight;
}

async function prepareTrial(sect: 'Thanh Vân Môn' | 'Huyền Thuỷ Cung') {
  const { id: sectId } = await prisma.sect.create({ data: { name: sect } });
  const offense = sect === 'Thanh Vân Môn';
  const setup = offense
    ? { power: 14, spirit: 8, hp: 120, hpMax: 120, mp: 60, mpMax: 60 }
    : { power: 8, spirit: 14, hp: 156, hpMax: 156, mp: 84, mpMax: 84 };
  const fixture = await makeUserChar(prisma, { ...setup, sectId });
  await seedQuest(prisma, fixture.characterId, QUEST_LUYENKHI, 'ACCEPTED', { step_01: 1 });
  const weapon = await prisma.inventoryItem.create({ data: { characterId: fixture.characterId, itemKey: 'so_kiem' } });
  await runtime.inventory.equip(fixture.userId, weapon.id);
  if (!offense) {
    const armor = await prisma.inventoryItem.create({ data: { characterId: fixture.characterId, itemKey: 'pham_giap' } });
    await runtime.inventory.equip(fixture.userId, armor.id);
    await prisma.inventoryItem.create({ data: { characterId: fixture.characterId, itemKey: 'huyet_chi_dan', qty: 2 } });
  }
  return fixture;
}

async function prepareLaterTrial(realmKey: 'truc_co' | 'kim_dan', mp?: number) {
  const isTrucCo = realmKey === 'truc_co';
  const name = isTrucCo ? 'Huyền Thuỷ Cung' : 'Thanh Vân Môn';
  const { id: sectId } = await prisma.sect.upsert({ where: { name }, update: {}, create: { name } });
  // Ordinary sect base stats at realm entry, after the major breakthrough increases.
  const stats = isTrucCo ? { hp: 187, mp: 101, power: 8, spirit: 14 } : { hp: 173, mp: 86, power: 14, spirit: 8 };
  const fixture = await makeUserChar(prisma, { ...stats, hpMax: stats.hp, mpMax: stats.mp, mp: mp ?? stats.mp, realmKey, sectId });
  for (const itemKey of ['huyen_kiem', isTrucCo ? 'pham_giap' : 'linh_giap']) {
    const item = await prisma.inventoryItem.create({ data: { characterId: fixture.characterId, itemKey } });
    await runtime.inventory.equip(fixture.userId, item.id);
  }
  await seedQuest(prisma, fixture.characterId, isTrucCo ? QUEST_TRUC_CO : QUEST_KIM_DAN, 'ACCEPTED',
    isTrucCo ? { step_01: 1, step_02: 1 } : { step_01: 1 });
  return fixture;
}

describe('Later story combat trials', () => {
  it('uses post-action MP to mitigate Cổ Thụ and resumes a historical partial run', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const reserved = await prepareLaterTrial('truc_co', 42);
    const spent = await prepareLaterTrial('truc_co', 41);
    const legacyKill = { monsterKey: 'thanh_mang_xa', killedAt: new Date().toISOString() };
    const legacy = await prisma.storyDungeonRun.create({ data: {
      characterId: reserved.characterId, templateKey: KEY_TRUC_CO, currentStep: 1, killedMonsters: [legacyKill],
    } });
    expect((await runtime.story.getByKey(reserved.userId, KEY_TRUC_CO))).toMatchObject({
      combatTrial: true, monsters: [{ key: 'co_thu_chi_linh' }],
    });
    const resumed = await runtime.story.startRun(reserved.userId, KEY_TRUC_CO);
    expect(resumed).toMatchObject({ id: legacy.id, totalSteps: 1, killedMonsters: [legacyKill] });
    const other = await runtime.story.startRun(spent.userId, KEY_TRUC_CO);
    await expect(runtime.story.advance(reserved.userId, resumed.id)).rejects.toThrow('RUN_COMBAT_REQUIRED');
    await expect(runtime.story.clear(reserved.userId, resumed.id)).rejects.toThrow('RUN_COMBAT_REQUIRED');
    const traces = await Promise.all([
      { ...reserved, runId: resumed.id }, { ...spent, runId: other.id },
    ].map(async ({ userId, runId }) => {
      await runtime.combat.action(userId, runId, { expectedTurn: 0 });
      const before = await runtime.combat.action(userId, runId, { expectedTurn: 1 });
      expect(before.trial).toMatchObject({ telegraph: 'ROOT_DRAIN', mechanic: 'ROOT_DRAIN', minReserveMp: 36 });
      const after = await runtime.combat.action(userId, runId, { expectedTurn: 2, skillKey: 'ngung_thien_chuong' });
      return { damage: before.trial!.hp - after.trial!.hp, after };
    }));
    expect(traces[0].after.trial).toMatchObject({ mp: 36 });
    expect(traces[1].after.trial).toMatchObject({ mp: 35 });
    expect(traces[0].damage * 3).toBeLessThan(traces[1].damage);
    expect(traces[0].after.log.some((line) => line.text.includes('Linh lực dự trữ'))).toBe(true);
    await expect(runtime.quests.progress(reserved.userId, { questKey: QUEST_TRUC_CO, stepId: 'step_03' }))
      .rejects.toThrow('QUEST_STEP_KIND_MISMATCH');
    const mana = await prisma.inventoryItem.create({ data: { characterId: reserved.characterId, itemKey: 'hoi_nguyen_dan' } });
    const recovered = await runtime.combat.action(reserved.userId, resumed.id, { expectedTurn: 3, itemKey: mana.itemKey });
    expect(recovered.trial).toMatchObject({ mp: 101, pillsUsed: 1 });
    let fight = recovered;
    while (fight.status === 'ACTIVE' && fight.trial!.turns < 12) {
      fight = await runtime.combat.action(reserved.userId, resumed.id,
        { expectedTurn: fight.trial!.turns, skillKey: 'kim_quang_tram' });
    }
    expect(fight.status).toBe('WON');
    expect((await runtime.story.getActiveRun(reserved.userId))?.killedMonsters.map((entry) => entry.monsterKey))
      .toEqual(['thanh_mang_xa', 'co_thu_chi_linh']);
    expect((await prisma.questProgress.findUniqueOrThrow({
      where: { characterId_questKey: { characterId: reserved.characterId, questKey: QUEST_TRUC_CO } },
    })).stepProgress).toMatchObject({ step_03: 1 });
    const claims = await Promise.allSettled([runtime.story.claim(reserved.userId, resumed.id), runtime.story.claim(reserved.userId, resumed.id)]);
    expect(claims.filter((claim) => claim.status === 'fulfilled')).toHaveLength(1);
    expect(await prisma.itemLedger.count({ where: { characterId: reserved.characterId, refId: resumed.id, itemKey: 'tinh_thiet' } })).toBe(1);
  });

  it('interrupts the assassin, rejects proof from regional kills, and allows a failed attempt to be retried', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const { userId, characterId } = await prepareLaterTrial('kim_dan');
    const questWhere = { characterId_questKey: { characterId, questKey: QUEST_KIM_DAN } };
    await runtime.quests.track(characterId, 'kill', 'monster', 'tich_thien_sat_thu');
    expect((await prisma.questProgress.findUniqueOrThrow({ where: questWhere })).stepProgress).toEqual({ step_01: 1 });
    const run = await runtime.story.startRun(userId, KEY_KIM_DAN);
    expect(run.encounter?.monster?.key).toBe('tich_thien_sat_thu');
    await expect(runtime.combat.action(userId, run.id, { expectedTurn: 0, guard: true })).rejects.toThrow('INVALID_COMBAT_ACTION');
    const lost = await fightTrial(userId, run.encounter!, () => ({}));
    expect(lost.status).toBe('LOST');
    expect((await runtime.story.getActiveRun(userId))).toMatchObject({ id: run.id, status: 'FAILED', killedMonsters: [] });
    expect((await prisma.questProgress.findUniqueOrThrow({ where: questWhere })).stepProgress).toEqual({ step_01: 1 });
    const retry = await runtime.story.startRun(userId, KEY_KIM_DAN);
    expect(retry.id).not.toBe(run.id);
    await runtime.combat.action(userId, retry.id, { expectedTurn: 0 });
    const charged = await runtime.combat.action(userId, retry.id, { expectedTurn: 1 });
    expect(charged.trial?.telegraph).toBe('ASSASSIN_STRIKE');
    expect((await runtime.story.getActiveRun(userId))?.encounter?.trial).toEqual(charged.trial);
    const interrupt = { expectedTurn: 2, skillKey: 'ngung_thien_chuong' };
    const [safe, replay] = await Promise.all([
      runtime.combat.action(userId, retry.id, interrupt), runtime.combat.action(userId, retry.id, interrupt),
    ]);
    expect(replay.trial).toEqual(safe.trial);
    expect(safe.trial).toMatchObject({ hp: charged.trial?.hp, mp: charged.trial!.mp - 6, counterReady: true });
    let fight = safe;
    while (fight.status === 'ACTIVE' && fight.trial!.turns < 12) {
      fight = await runtime.combat.action(userId, retry.id, { expectedTurn: fight.trial!.turns,
        ...(fight.trial!.telegraph ? { skillKey: 'ngung_thien_chuong' } : {}) });
    }
    expect(fight.status).toBe('WON');
    expect((await prisma.questProgress.findUniqueOrThrow({ where: questWhere })).stepProgress).toEqual({ step_01: 1, step_02: 1 });
    expect((await runtime.story.getActiveRun(userId))).toMatchObject({ id: retry.id, status: 'CLEARED',
      killedMonsters: [{ monsterKey: 'tich_thien_sat_thu' }] });
  });

  it.each(['ACTIVE', 'CLEARED', 'CLAIMED'] as const)('honors an already finished legacy Kim Sơn run (%s)', async (status) => {
    const { userId, characterId } = await prepareLaterTrial('kim_dan');
    const finished = await prisma.storyDungeonRun.create({ data: {
      characterId, templateKey: KEY_KIM_DAN, status, currentStep: 4,
      clearedAt: status === 'ACTIVE' ? null : new Date(), claimedAt: status === 'CLAIMED' ? new Date() : null,
    } });
    if (status === 'CLAIMED') {
      await expect(runtime.story.startRun(userId, KEY_KIM_DAN)).rejects.toThrow('DUNGEON_ALREADY_CLEARED');
      await expect(runtime.story.claim(userId, finished.id)).rejects.toThrow('RUN_ALREADY_CLAIMED');
    } else {
      const resumed = await runtime.story.startRun(userId, KEY_KIM_DAN);
      expect(resumed).toMatchObject({ id: finished.id, status: 'CLEARED', currentStep: 4, totalSteps: 4 });
      expect(resumed.encounter).toBeUndefined();
    }
    const journal = await runtime.quests.listForUser(userId);
    expect(journal.find((quest) => quest.key === QUEST_KIM_DAN)?.steps[1].done).toBe(true);
    expect(await prisma.encounter.count({ where: { characterId } })).toBe(0);
    expect(await prisma.currencyLedger.count({ where: { characterId, refId: finished.id } })).toBe(0);
  });
});

describe('Phase 12.8.B — StoryDungeonService runtime', () => {
  // [Test 1] list available story dungeon
  it('[1] list available story dungeon — entry phamnhan available sau khi quest accepted', async () => {
    const { userId } = await bootstrapPhamNhanReady();
    const list = await runtime.story.listForUser(userId);
    const entry = list.find((v) => v.key === KEY_PHAMNHAN)!;
    expect(entry.status).toBe('available');
    expect(entry.monsters.length).toBeGreaterThan(0);
  });

  // [Test 2] locked dungeon cannot start
  it('[2] locked dungeon cannot start — DUNGEON_LOCKED', async () => {
    const { userId } = await makeUserChar(prisma, { realmKey: 'phamnhan' });
    // Không seed quest → status=locked.
    await expect(runtime.story.startRun(userId, KEY_PHAMNHAN)).rejects.toThrow(
      new StoryDungeonError('DUNGEON_LOCKED'),
    );
  });

  // [Test 3] start story dungeon success
  it('[3] start story dungeon success — row ACTIVE + currentStep=0', async () => {
    const { userId, characterId } = await bootstrapPhamNhanReady();
    const run = await runtime.story.startRun(userId, KEY_PHAMNHAN);
    expect(run.status).toBe(StoryDungeonRunStatus.ACTIVE);
    expect(run.currentStep).toBe(0);
    expect(run.totalSteps).toBe(3);
    expect(run.currentMonster).not.toBeNull();
    expect(run.killedMonsters).toEqual([]);
    expect(run.clearedAt).toBeNull();
    expect(run.claimedAt).toBeNull();

    const dbRow = await prisma.storyDungeonRun.findUnique({ where: { id: run.id } });
    expect(dbRow).toBeTruthy();
    expect(dbRow?.characterId).toBe(characterId);
    expect(dbRow?.templateKey).toBe(KEY_PHAMNHAN);
  });

  it('[3.idem] start retry cùng templateKey — trả lại run ACTIVE hiện có (idempotent)', async () => {
    const { userId } = await bootstrapPhamNhanReady();
    const first = await runtime.story.startRun(userId, KEY_PHAMNHAN);
    const second = await runtime.story.startRun(userId, KEY_PHAMNHAN);
    expect(second.id).toBe(first.id);
    const count = await prisma.storyDungeonRun.count({});
    expect(count).toBe(1);
  });

  // [Test 4] one-time dungeon cannot start again after clear/claim
  it('[4] one-time dungeon cannot start again after clear/claim — DUNGEON_ALREADY_CLEARED', async () => {
    const { userId } = await bootstrapPhamNhanReady();
    const run = await runtime.story.startRun(userId, KEY_PHAMNHAN);
    await advanceUntilCleared(userId, run.id);
    await runtime.story.claim(userId, run.id);
    await expect(runtime.story.startRun(userId, KEY_PHAMNHAN)).rejects.toThrow(
      new StoryDungeonError('DUNGEON_ALREADY_CLEARED'),
    );
  });

  // [Test 5] advance step success
  it('[5] advance step success — currentStep++ + killedMonsters appended', async () => {
    const { userId } = await bootstrapPhamNhanReady();
    const run = await runtime.story.startRun(userId, KEY_PHAMNHAN);
    const advanced = await runtime.story.advance(userId, run.id);
    expect(advanced.currentStep).toBe(1);
    expect(advanced.killedMonsters.length).toBe(1);
    const template = storyDungeonByKey(KEY_PHAMNHAN)!;
    expect(advanced.killedMonsters[0].monsterKey).toBe(template.monsterKeys[0]);
  });

  // [Test 6] invalid advance reject
  it('[6.a] invalid advance reject — RUN_NOT_ACTIVE khi run đã CLEARED', async () => {
    const { userId } = await bootstrapPhamNhanReady();
    const run = await runtime.story.startRun(userId, KEY_PHAMNHAN);
    await advanceUntilCleared(userId, run.id);
    await expect(runtime.story.advance(userId, run.id)).rejects.toThrow(
      new StoryDungeonError('RUN_NOT_ACTIVE'),
    );
  });

  it('[6.b] invalid advance reject — RUN_NOT_FOUND cho id sai', async () => {
    const { userId } = await bootstrapPhamNhanReady();
    await expect(runtime.story.advance(userId, 'cnotaid')).rejects.toThrow(
      new StoryDungeonError('RUN_NOT_FOUND'),
    );
  });

  it('[6.c] invalid advance reject — RUN_STEP_INVALID nếu currentStep đã chạm cuối nhưng còn ACTIVE (defensive)', async () => {
    const { userId, characterId } = await bootstrapPhamNhanReady();
    const template = storyDungeonByKey(KEY_PHAMNHAN)!;
    // Defensive: tạo row giả lập state inconsistent (status=ACTIVE,
    // currentStep=length) — service phải reject thay vì throw out-of-range.
    const row = await prisma.storyDungeonRun.create({
      data: {
        characterId,
        templateKey: KEY_PHAMNHAN,
        status: StoryDungeonRunStatus.ACTIVE,
        currentStep: template.monsterKeys.length,
        killedMonsters: [] as Prisma.InputJsonValue,
      },
    });
    await expect(runtime.story.advance(userId, row.id)).rejects.toThrow(
      new StoryDungeonError('RUN_STEP_INVALID'),
    );
  });

  // [Test 7] clear success
  it('[7] clear success — status CLEARED + clearedAt set', async () => {
    const { userId } = await bootstrapPhamNhanReady();
    const run = await runtime.story.startRun(userId, KEY_PHAMNHAN);
    const template = storyDungeonByKey(KEY_PHAMNHAN)!;
    for (let i = 0; i < template.monsterKeys.length; i++) {
      await runtime.story.advance(userId, run.id);
    }
    const cleared = await runtime.story.clear(userId, run.id);
    expect(cleared.status).toBe(StoryDungeonRunStatus.CLEARED);
    expect(cleared.clearedAt).not.toBeNull();
    expect(cleared.claimedAt).toBeNull();
  });

  it('[7.invalid] clear khi chưa hết encounter → RUN_STEP_INVALID', async () => {
    const { userId } = await bootstrapPhamNhanReady();
    const run = await runtime.story.startRun(userId, KEY_PHAMNHAN);
    await runtime.story.advance(userId, run.id); // currentStep=1 < total=3.
    await expect(runtime.story.clear(userId, run.id)).rejects.toThrow(
      new StoryDungeonError('RUN_STEP_INVALID'),
    );
  });

  // [Test 8] clear updates quest progress
  it('[8] clear updates quest progress — stepProgress[step_01]=1 + auto-COMPLETE nếu mọi step done', async () => {
    const { userId, characterId } = await makeUserChar(prisma, { realmKey: 'phamnhan' });
    // Seed quest ACCEPTED nhưng step_01 chưa progress (0). story dungeon
    // template require step_01 — set progress=1 để compute=`available` ngay
    // từ start.
    await seedQuest(prisma, characterId, QUEST_PHAMNHAN_REALM, 'ACCEPTED', {
      step_01: 1,
      step_02: 1,
      step_03: 1,
    });
    const run = await runtime.story.startRun(userId, KEY_PHAMNHAN);
    await advanceUntilCleared(userId, run.id);
    const after = await prisma.questProgress.findUnique({
      where: {
        characterId_questKey: {
          characterId,
          questKey: QUEST_PHAMNHAN_REALM,
        },
      },
    });
    // Mọi step done → auto-COMPLETED.
    expect(after?.status).toBe('COMPLETED');
    expect(after?.completedAt).not.toBeNull();
  });

  it('finds the Seed on clear and leaves the return conversation pending', async () => {
    const { userId, characterId } = await makeUserChar(prisma, { realmKey: 'phamnhan' });
    // Seed quest ACCEPTED, step_01=1 (đã đạt), step_02/step_03 chưa.
    await seedQuest(prisma, characterId, QUEST_PHAMNHAN_REALM, 'ACCEPTED', {
      step_01: 1,
      step_02: 0,
      step_03: 0,
    });
    const run = await runtime.story.startRun(userId, KEY_PHAMNHAN);
    await advanceUntilCleared(userId, run.id);
    const after = await prisma.questProgress.findUnique({
      where: {
        characterId_questKey: {
          characterId,
          questKey: QUEST_PHAMNHAN_REALM,
        },
      },
    });
    // Chưa đủ step → vẫn ACCEPTED, KHÔNG auto-COMPLETE.
    expect(after?.status).toBe('ACCEPTED');
    expect(after?.completedAt).toBeNull();
    expect(after?.stepProgress).toMatchObject({ step_01: 1, step_02: 1, step_03: 0 });
  });

  it.each([
    { path: 'stream', spent: { mp: 15, stamina: 0 } },
    { path: 'tracks', spent: { mp: 0, stamina: 10 } },
  ] as const)('finds the Hậu Sơn seed through $path and spends only once', async ({ path, spent }) => {
    const { userId, characterId } = await bootstrapPhamNhanReady();
    const run = await runtime.story.startRun(userId, KEY_PHAMNHAN);
    const before = await prisma.character.findUniqueOrThrow({ where: { id: characterId } });
    const [cleared, replay] = await Promise.all([
      runtime.story.searchBackMountain(userId, run.id, path),
      runtime.story.searchBackMountain(userId, run.id, path),
    ]);
    expect(cleared).toMatchObject({ id: run.id, status: 'CLEARED', currentStep: run.totalSteps, killedMonsters: [] });
    expect(replay).toEqual(cleared);
    const after = await prisma.character.findUniqueOrThrow({ where: { id: characterId } });
    expect({ mp: before.mp - after.mp, stamina: before.stamina - after.stamina }).toEqual(spent);
    const objective = (await runtime.quests.listForUser(userId)).find(({ key }) => key === QUEST_PHAMNHAN_REALM);
    expect(objective?.steps.map(({ done }) => done)).toEqual([true, true, false]);
    expect(await prisma.itemLedger.count({ where: { characterId, refId: run.id } })).toBe(0);
  });

  it('keeps the Hậu Sơn run open for the other route with insufficient MP', async () => {
    const { userId, characterId } = await bootstrapPhamNhanReady();
    await prisma.character.update({ where: { id: characterId }, data: { mp: 0 } });
    const run = await runtime.story.startRun(userId, KEY_PHAMNHAN);
    await expect(runtime.story.searchBackMountain(userId, run.id, 'stream')).rejects.toThrow('SEARCH_RESOURCE_LOW');
    expect(await runtime.story.getActiveRun(userId)).toMatchObject({ id: run.id, status: 'ACTIVE', currentStep: 0 });
    await expect(runtime.story.searchBackMountain(userId, run.id, 'tracks')).resolves.toMatchObject({ status: 'CLEARED' });
  });

  it('turns harvested Linh Thảo and shop Huyết Tinh into healing in Hắc Lâm', async () => {
    const { userId, characterId } = await prepareTrial('Thanh Vân Môn');
    await prisma.character.update({ where: { id: characterId }, data: { linhThach: 330, hp: 83 } });
    const balanceConfig = { getValue: async () => undefined } as Pick<RemoteConfigService, 'getValue'>;
    const homestead = new HomesteadService(
      prisma, runtime.currency, runtime.inventory, new WorldCapService(prisma), balanceConfig as RemoteConfigService,
    );
    const now = new Date('2026-11-28T04:00:00Z');
    await homestead.plantField(characterId, { slotIndex: 0, cropKey: 'linh_thao_mam' }, now);
    await homestead.harvestField(characterId, { slotIndex: 0 }, new Date(now.getTime() + 31 * 60_000));
    const shop = new ShopService(prisma, runtime.currency, runtime.inventory);
    await shop.buy(userId, 'huyet_tinh', 1);
    const alchemy = new AlchemyService(prisma, runtime.currency, runtime.inventory);
    await expect(alchemy.attemptCraft(characterId, 'recipe_huyet_chi_dan', () => 0.1)).resolves.toMatchObject({
      success: true,
      outputItem: 'huyet_chi_dan',
      inputsConsumed: [{ itemKey: 'linh_thao', qty: 1 }, { itemKey: 'huyet_tinh', qty: 1 }],
    });

    const run = await runtime.story.startRun(userId, KEY_LUYENKHI);
    const hurt = await runtime.combat.action(userId, run.id, { expectedTurn: 0 });
    const treated = await runtime.combat.action(userId, run.id, { itemKey: 'huyet_chi_dan', expectedTurn: 1 });
    expect(treated.trial?.pillsUsed).toBe(1);
    expect(treated.trial!.hp).toBeGreaterThan(hurt.trial!.hp);
    expect(await prisma.itemLedger.count({ where: { characterId, refId: run.id, itemKey: 'huyet_chi_dan' } })).toBe(1);
  });

  it('connects admission, Hậu Sơn, the breakthrough, and the Hắc Lâm report', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const { userId, characterId } = await makeUserChar(prisma, { realmKey: 'phamnhan' });
    const dialogue = new StoryDialogueService(prisma, runtime.currency, new NpcAffinityService(prisma, runtime.inventory));
    const lang = 'npc_lang_van_sinh';
    const moc = 'npc_moc_thanh_y';
    const admission = 'phamnhan_main_01';

    await runtime.quests.accept(userId, admission);
    expect((await dialogue.getDialogue(userId, lang)).nodeId).toBe('story_dlg_lang_van_sinh_admission');
    await dialogue.applyChoice(userId, lang, 'story_dlg_lang_van_sinh_admission', 'report_to_moc_thanh_y');
    expect((await dialogue.getDialogue(userId, moc)).nodeId).toBe('story_dlg_moc_thanh_y_back_mountain');
    await dialogue.applyChoice(userId, moc, 'story_dlg_moc_thanh_y_back_mountain', 'prepare_for_son_coc');
    await runtime.quests.track(characterId, 'kill', 'monster', 'son_thu', 3);
    expect((await runtime.quests.claim(userId, admission)).granted.items).toContainEqual({ itemKey: 'so_kiem', qty: 1 });

    await runtime.quests.accept(userId, QUEST_PHAMNHAN_REALM);
    expect((await runtime.story.getByKey(userId, KEY_PHAMNHAN)).status).toBe('locked');
    await dialogue.applyChoice(userId, lang, 'story_dlg_lang_van_sinh_seed_truth', 'decline');
    expect((await dialogue.getDialogue(userId, lang)).nodeId).toBe('story_dlg_lang_van_sinh_seed_permission');
    await dialogue.applyChoice(userId, lang, 'story_dlg_lang_van_sinh_seed_permission', 'accept');
    const [run, repeatedStart] = await Promise.all([
      runtime.story.startRun(userId, KEY_PHAMNHAN),
      runtime.story.startRun(userId, KEY_PHAMNHAN),
    ]);
    expect(repeatedStart.id).toBe(run.id);
    await advanceUntilCleared(userId, run.id);
    expect((await runtime.story.startRun(userId, KEY_PHAMNHAN)).id).toBe(run.id);
    expect((await dialogue.getDialogue(userId, lang)).nodeId).toBe('story_dlg_lang_van_sinh_seed_return');
    await dialogue.applyChoice(userId, lang, 'story_dlg_lang_van_sinh_seed_return', 'report');
    await expect(runtime.quests.claim(userId, QUEST_PHAMNHAN_REALM)).resolves.toMatchObject({
      questKey: QUEST_PHAMNHAN_REALM,
    });
    await runtime.story.claim(userId, run.id);
    await expect(runtime.story.getByKey(userId, KEY_PHAMNHAN)).resolves.toMatchObject({ status: 'cleared' });
    expect(await prisma.storyDungeonRun.count({ where: { characterId, templateKey: KEY_PHAMNHAN } })).toBe(1);

    const seedPill = await prisma.inventoryItem.findFirstOrThrow({
      where: { characterId, itemKey: 'co_thien_dan' },
    });
    await expect(runtime.quests.accept(userId, QUEST_LUYENKHI)).rejects.toThrow('QUEST_LOCKED_REALM');
    await runtime.inventory.use(userId, seedPill.id);
    const character = new CharacterService(prisma, new RealtimeService());
    await expect(character.breakthrough(userId)).resolves.toMatchObject({ realmKey: 'luyenkhi' });

    await runtime.quests.accept(userId, QUEST_LUYENKHI);
    await expect(runtime.story.startRun(userId, KEY_LUYENKHI)).rejects.toThrow('DUNGEON_LOCKED');
    expect((await dialogue.getDialogue(userId, lang)).nodeId).toBe('story_dlg_lang_van_sinh_blackwood_departure');
    await dialogue.applyChoice(userId, lang, 'story_dlg_lang_van_sinh_blackwood_departure', 'follow_blackwood_trace');
    const weapon = await prisma.inventoryItem.findFirstOrThrow({ where: { characterId, itemKey: 'so_kiem' } });
    await runtime.inventory.equip(userId, weapon.id);
    const shop = new ShopService(prisma, runtime.currency, runtime.inventory);
    await shop.buy(userId, 'huyet_chi_dan', 1);
    const trial = await runtime.story.startRun(userId, KEY_LUYENKHI);
    const result = await fightTrial(userId, trial.encounter!, (fight) => {
      if (fight.trial?.telegraph) return { guard: true };
      return fight.trial?.turns === 4 ? { itemKey: 'huyet_chi_dan' } : {};
    });
    expect(result.status).toBe('WON');
    await runtime.story.claim(userId, trial.id);
    expect((await dialogue.getDialogue(userId, lang)).nodeId).toBe('story_dlg_lang_van_sinh_blackwood_return');
    await dialogue.applyChoice(userId, lang, 'story_dlg_lang_van_sinh_blackwood_return', 'report_the_diversion');
    await runtime.quests.claim(userId, QUEST_LUYENKHI);
    const journal = await runtime.quests.listForUser(userId);
    expect(journal.find((quest) => quest.key === 'phase21_ch01_main_01')?.status).toBe('AVAILABLE');
  });

  it('runs both preparations through combat and settles concurrent turns and rewards once', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const attacker = await prepareTrial('Thanh Vân Môn');
    const defender = await prepareTrial('Huyền Thuỷ Cung');
    const burstStart = await runtime.story.startRun(attacker.userId, KEY_LUYENKHI);
    const sustainStart = await runtime.story.startRun(defender.userId, KEY_LUYENKHI);
    expect(burstStart.encounter?.id).toBe(burstStart.id);
    expect(sustainStart.encounter?.monster?.key).toBe('tich_linh_anh');
    await expect(runtime.story.advance(attacker.userId, burstStart.id)).rejects.toThrow('RUN_COMBAT_REQUIRED');
    await expect(runtime.story.clear(attacker.userId, burstStart.id)).rejects.toThrow('RUN_COMBAT_REQUIRED');
    await expect(runtime.combat.start(defender.userId, KEY_LUYENKHI)).rejects.toThrow('DUNGEON_NOT_FOUND');
    await expect(runtime.combat.action(defender.userId, burstStart.id, { expectedTurn: 0 })).rejects.toThrow('ENCOUNTER_NOT_FOUND');

    const burst = await fightTrial(attacker.userId, burstStart.encounter!, () => ({ skillKey: 'kiem_khi_chem' }), true);
    const sustain = await fightTrial(defender.userId, sustainStart.encounter!, (fight) => {
      if (fight.trial?.telegraph) return { guard: true };
      if (fight.trial?.turns === 4) return { itemKey: 'huyet_chi_dan' };
      return {};
    }, true);
    expect(burst.status).toBe('WON');
    expect(sustain.status).toBe('WON');
    expect(burst.trial?.pillsUsed).toBe(0);
    expect(sustain.trial?.pillsUsed).toBe(1);
    expect(burst.trial!.turns).toBeLessThan(sustain.trial!.turns);
    expect(burst.trial!.hp).toBeLessThan(sustain.trial!.hp);
    expect(burst.trial!.mp).toBeLessThan(sustain.trial!.mp);
    expect(sustain.log.some((entry) => entry.text.includes('Thủ thế thành công'))).toBe(true);
    const proof = await prisma.questProgress.findUniqueOrThrow({
      where: { characterId_questKey: { characterId: attacker.characterId, questKey: QUEST_LUYENKHI } },
    });
    expect(proof.stepProgress).toMatchObject({ step_01: 1, step_02: 1, step_03: 1 });
    expect((await runtime.story.getActiveRun(attacker.userId))?.killedMonsters).toHaveLength(1);
    expect(await prisma.itemLedger.count({ where: { characterId: defender.characterId, refId: sustainStart.id, reason: 'USE' } })).toBe(1);
    const claims = await Promise.allSettled([
      runtime.story.claim(attacker.userId, burstStart.id),
      runtime.story.claim(attacker.userId, burstStart.id),
    ]);
    expect(claims.filter((claim) => claim.status === 'fulfilled')).toHaveLength(1);
    expect(await prisma.currencyLedger.count({ where: { characterId: attacker.characterId, refId: burstStart.id } })).toBe(1);
    expect(await prisma.itemLedger.count({ where: { characterId: attacker.characterId, refId: burstStart.id } })).toBe(1);
  });

  it('resumes the encounter, retains a loss, and opens a new attempt without evidence', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const { userId, characterId } = await prepareTrial('Thanh Vân Môn');
    await prisma.character.update({ where: { id: characterId }, data: { stamina: 0 } });
    const run = await runtime.story.startRun(userId, KEY_LUYENKHI);
    const first = await runtime.combat.action(userId, run.id, { expectedTurn: 0 });
    const charged = await runtime.combat.action(userId, run.id, { expectedTurn: 1 });
    expect(first.trial?.turns).toBe(1);
    expect(charged.trial?.telegraph).toBe('SHADOW_STRIKE');
    expect((await runtime.story.getActiveRun(userId))?.encounter?.trial).toEqual(charged.trial);
    expect((await runtime.story.startRun(userId, KEY_LUYENKHI)).id).toBe(run.id);
    let failed = charged;
    while (failed.trial!.turns < 6 && failed.status === 'ACTIVE') {
      failed = await runtime.combat.action(userId, failed.id, { expectedTurn: failed.trial!.turns });
    }
    expect(failed.status).toBe('LOST');
    expect((await runtime.story.getActiveRun(userId))?.status).toBe('FAILED');
    await expect(runtime.story.claim(userId, run.id)).rejects.toThrow('RUN_NOT_CLEARED');
    const proof = await prisma.questProgress.findUniqueOrThrow({
      where: { characterId_questKey: { characterId, questKey: QUEST_LUYENKHI } },
    });
    expect(proof.stepProgress).toEqual({ step_01: 1 });
    const retry = await runtime.story.startRun(userId, KEY_LUYENKHI);
    expect(retry.id).not.toBe(run.id);
    expect(retry.encounter?.trial).toMatchObject({ turns: 0, hp: 120, pillsUsed: 0 });
    const won = await fightTrial(userId, retry.encounter!, (fight) => fight.trial?.telegraph ? { guard: true } : {});
    expect(won.status).toBe('WON');
    expect((await prisma.character.findUniqueOrThrow({ where: { id: characterId } })).stamina).toBe(0);
  });

  it('previews actual gear and the same damage, MP cost and guard effects seen in combat', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const { userId, characterId } = await prepareTrial('Thanh Vân Môn');
    const unlocked = await prisma.inventoryItem.create({ data: { characterId, itemKey: 'huyet_chi_dan', qty: 2 } });
    await prisma.inventoryItem.create({ data: { characterId, itemKey: 'huyet_chi_dan', qty: 3, locked: true } });
    const weapon = await prisma.inventoryItem.findFirstOrThrow({ where: { characterId, itemKey: 'so_kiem' } });
    await prisma.inventoryItem.update({ where: { id: weapon.id }, data: { refineLevel: 5 } });
    const character = await prisma.character.findUniqueOrThrow({ where: { id: characterId } });
    const [burst, endurance] = await runtime.story.getPreparation(userId, KEY_LUYENKHI);
    expect(burst.equippedItems).toContainEqual({ itemKey: 'so_kiem', slot: 'WEAPON', owned: true, equipped: true });
    expect(endurance.equippedItems).toContainEqual({ itemKey: 'pham_giap', slot: 'ARMOR', owned: false, equipped: false });
    expect(burst.stats.attack).toBeGreaterThan(19);
    expect(endurance.stats.defense).toBeGreaterThan(burst.stats.defense);
    expect(endurance.pills).toEqual([{ itemKey: 'huyet_chi_dan', qty: 2, hp: 60, mp: 0 }]);
    expect((await prisma.inventoryItem.findUniqueOrThrow({ where: { id: unlocked.id } })).qty).toBe(2);
    const armor = await prisma.inventoryItem.create({ data: { characterId, itemKey: 'pham_giap' } });
    await runtime.inventory.equip(userId, armor.id);
    const run = await runtime.story.startRun(userId, KEY_LUYENKHI);
    await expect(runtime.combat.action(userId, run.id, { expectedTurn: 0, skillKey: 'van_kiem_quy_tong' })).rejects.toThrow('SKILL_NOT_USABLE');
    const attack = await runtime.combat.action(userId, run.id, { expectedTurn: 0, skillKey: burst.skill!.key });
    expect(run.encounter!.monsterHp - attack.monsterHp).toBe(burst.skill!.min);
    expect(character.mp - attack.trial!.mp).toBe(burst.skill!.mpCost);
    const charged = await runtime.combat.action(userId, run.id, { expectedTurn: 1 });
    const guarded = await runtime.combat.action(userId, run.id, { expectedTurn: 2, guard: true });
    expect(charged.trial!.hp - guarded.trial!.hp).toBe(endurance.strikeDamage.guardedMin);
    const counter = await runtime.combat.action(userId, run.id, { expectedTurn: 3 });
    expect(guarded.monsterHp - counter.monsterHp).toBe(endurance.counterDamage.min);
  });

  it('keeps the final attack replayable when recording proof fails', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const { userId, characterId } = await prepareTrial('Thanh Vân Môn');
    const start = await runtime.story.startRun(userId, KEY_LUYENKHI);
    for (let turn = 0; turn < 3; turn++) {
      await runtime.combat.action(userId, start.id, { expectedTurn: turn, skillKey: 'kiem_khi_chem' });
    }
    const before = await prisma.character.findUniqueOrThrow({ where: { id: characterId } });
    const finalAction = { expectedTurn: 3, skillKey: 'kiem_khi_chem' };
    vi.spyOn(runtime.quests, 'recordStoryDungeonClear').mockRejectedValueOnce(new Error('test write failure'));
    await expect(runtime.combat.action(userId, start.id, finalAction)).rejects.toThrow('test write failure');
    const resumed = await runtime.story.getActiveRun(userId);
    expect(resumed).toMatchObject({ status: 'ACTIVE', encounter: { trial: { turns: 3, mp: before.mp } } });
    expect(await prisma.currencyLedger.count({ where: { characterId, refId: start.id } })).toBe(0);
    await expect(runtime.combat.action(userId, start.id, finalAction)).resolves.toMatchObject({ status: 'WON' });
  });

  it('resumes a pre-upgrade partial run and preserves an already claimed clear', async () => {
    const { userId, characterId } = await prepareTrial('Thanh Vân Môn');
    const legacyKill = { monsterKey: 'hac_yeu_xa', killedAt: new Date().toISOString() };
    const legacy = await prisma.storyDungeonRun.create({
      data: { characterId, templateKey: KEY_LUYENKHI, currentStep: 1, killedMonsters: [legacyKill] },
    });
    const resumed = await runtime.story.startRun(userId, KEY_LUYENKHI);
    expect(resumed).toMatchObject({ id: legacy.id, killedMonsters: [legacyKill], encounter: { trial: { turns: 0 } } });
    const old = await makeUserChar(prisma);
    await seedQuest(prisma, old.characterId, QUEST_LUYENKHI, 'ACCEPTED', { step_01: 1 });
    const claimed = await prisma.storyDungeonRun.create({
      data: { characterId: old.characterId, templateKey: KEY_LUYENKHI, status: 'CLAIMED', claimedAt: new Date(), clearedAt: new Date(), currentStep: 4 },
    });
    const quests = await runtime.quests.listForUser(old.userId);
    expect(quests.find((entry) => entry.key === QUEST_LUYENKHI)?.steps.map((step) => step.done)).toEqual([true, true, true, false]);
    await expect(runtime.story.startRun(old.userId, KEY_LUYENKHI)).rejects.toThrow('DUNGEON_ALREADY_CLEARED');
    await expect(runtime.story.claim(old.userId, claimed.id)).rejects.toThrow('RUN_ALREADY_CLAIMED');
    expect(await prisma.currencyLedger.count({ where: { characterId: old.characterId } })).toBe(0);
  });

  it('recovers the objective from a legacy cleared run without issuing rewards', async () => {
    const { userId, characterId } = await makeUserChar(prisma);
    await seedQuest(prisma, characterId, QUEST_PHAMNHAN_REALM, 'ACCEPTED', { step_01: 1 });
    await prisma.storyDungeonRun.create({
      data: {
        characterId, templateKey: KEY_PHAMNHAN, status: 'CLAIMED', claimedAt: new Date(),
        clearedAt: new Date(), currentStep: 3, killedMonsters: [],
      },
    });
    const list = await runtime.quests.listForUser(userId);
    const quest = list.find((row) => row.key === QUEST_PHAMNHAN_REALM);
    expect(quest?.steps.map((step) => step.done)).toEqual([true, true, false]);
    expect(await prisma.currencyLedger.count({ where: { characterId } })).toBe(0);
  });

  // [Test 9] claim reward success
  it('[9] claim reward success — currency/exp/item granted + status=CLAIMED + ledger rows ghi đúng', async () => {
    const { userId, characterId } = await bootstrapPhamNhanReady();
    const run = await runtime.story.startRun(userId, KEY_PHAMNHAN);
    await advanceUntilCleared(userId, run.id);
    const charBefore = await prisma.character.findUnique({ where: { id: characterId } });
    const linhBefore = charBefore!.linhThach;
    const expBefore = charBefore!.exp;

    const result = await runtime.story.claim(userId, run.id);
    expect(result.runId).toBe(run.id);
    const template = storyDungeonByKey(KEY_PHAMNHAN)!;
    const reward = template.rewardHint!;
    expect(result.granted.linhThach).toBe(reward.linhThach ?? 0);
    expect(result.granted.exp).toBe(reward.exp ?? 0);
    expect(result.granted.items.length).toBe(reward.items?.length ?? 0);

    const charAfter = await prisma.character.findUnique({ where: { id: characterId } });
    expect(charAfter?.linhThach).toBe(linhBefore + BigInt(reward.linhThach ?? 0));
    expect(charAfter?.exp).toBe(expBefore + BigInt(reward.exp ?? 0));

    const ledger = await prisma.currencyLedger.findFirst({
      where: {
        characterId,
        reason: 'STORY_DUNGEON_REWARD',
        refType: 'StoryDungeonRun',
        refId: run.id,
      },
    });
    expect(ledger).toBeTruthy();
    expect(ledger?.currency).toBe(CurrencyKind.LINH_THACH);
    expect(ledger?.delta).toBe(BigInt(reward.linhThach ?? 0));

    const itemLedger = await prisma.itemLedger.findFirst({
      where: {
        characterId,
        reason: 'STORY_DUNGEON_REWARD',
        refType: 'StoryDungeonRun',
        refId: run.id,
      },
    });
    expect(itemLedger).toBeTruthy();

    const dbRow = await prisma.storyDungeonRun.findUnique({ where: { id: run.id } });
    expect(dbRow?.status).toBe(StoryDungeonRunStatus.CLAIMED);
    expect(dbRow?.claimedAt).not.toBeNull();
  });

  // [Test 10] double claim reject / no double reward
  it('[10] double claim reject / no double reward — lần 2 throws RUN_ALREADY_CLAIMED', async () => {
    const { userId, characterId } = await bootstrapPhamNhanReady();
    const run = await runtime.story.startRun(userId, KEY_PHAMNHAN);
    await advanceUntilCleared(userId, run.id);
    await runtime.story.claim(userId, run.id);

    await expect(runtime.story.claim(userId, run.id)).rejects.toThrow(
      new StoryDungeonError('RUN_ALREADY_CLAIMED'),
    );

    const ledgerCount = await prisma.currencyLedger.count({
      where: {
        characterId,
        reason: 'STORY_DUNGEON_REWARD',
        refType: 'StoryDungeonRun',
        refId: run.id,
      },
    });
    expect(ledgerCount).toBe(1);

    const itemLedgerCount = await prisma.itemLedger.count({
      where: {
        characterId,
        reason: 'STORY_DUNGEON_REWARD',
        refType: 'StoryDungeonRun',
        refId: run.id,
      },
    });
    const template = storyDungeonByKey(KEY_PHAMNHAN)!;
    expect(itemLedgerCount).toBe(template.rewardHint!.items?.length ?? 0);
  });

  // [Test 11] concurrent claim race only one success
  it('[11] concurrent claim race — chỉ 1 winner, ledger không nhân đôi', async () => {
    const { userId, characterId } = await bootstrapPhamNhanReady();
    const run = await runtime.story.startRun(userId, KEY_PHAMNHAN);
    await advanceUntilCleared(userId, run.id);

    const settled = await Promise.allSettled([
      runtime.story.claim(userId, run.id),
      runtime.story.claim(userId, run.id),
    ]);
    const won = settled.filter((s) => s.status === 'fulfilled');
    const lost = settled.filter((s) => s.status === 'rejected');
    expect(won.length).toBe(1);
    expect(lost.length).toBe(1);

    const ledgerCount = await prisma.currencyLedger.count({
      where: {
        characterId,
        reason: 'STORY_DUNGEON_REWARD',
        refType: 'StoryDungeonRun',
        refId: run.id,
      },
    });
    expect(ledgerCount).toBe(1);
  });

  // [Test 12] non-owner cannot advance/claim run
  it('[12.a] non-owner cannot advance — RUN_NOT_OWNED', async () => {
    const owner = await bootstrapPhamNhanReady();
    const intruder = await bootstrapPhamNhanReady();
    const run = await runtime.story.startRun(owner.userId, KEY_PHAMNHAN);
    await expect(runtime.story.advance(intruder.userId, run.id)).rejects.toThrow(
      new StoryDungeonError('RUN_NOT_OWNED'),
    );
  });

  it('[12.b] non-owner cannot claim — RUN_NOT_OWNED', async () => {
    const owner = await bootstrapPhamNhanReady();
    const intruder = await bootstrapPhamNhanReady();
    const run = await runtime.story.startRun(owner.userId, KEY_PHAMNHAN);
    await advanceUntilCleared(owner.userId, run.id);
    await expect(runtime.story.claim(intruder.userId, run.id)).rejects.toThrow(
      new StoryDungeonError('RUN_NOT_OWNED'),
    );
  });

  it('[12.c] non-owner cannot clear — RUN_NOT_OWNED', async () => {
    const owner = await bootstrapPhamNhanReady();
    const intruder = await bootstrapPhamNhanReady();
    const run = await runtime.story.startRun(owner.userId, KEY_PHAMNHAN);
    const template = storyDungeonByKey(KEY_PHAMNHAN)!;
    for (let i = 0; i < template.monsterKeys.length; i++) {
      await runtime.story.advance(owner.userId, run.id);
    }
    await expect(runtime.story.clear(intruder.userId, run.id)).rejects.toThrow(
      new StoryDungeonError('RUN_NOT_OWNED'),
    );
  });

  // [Test 13] retry clear does not double quest progress
  it('[13] retry clear does not double quest progress — CAS guard chặn double clear', async () => {
    const { userId, characterId } = await bootstrapPhamNhanReady();
    const run = await runtime.story.startRun(userId, KEY_PHAMNHAN);
    const template = storyDungeonByKey(KEY_PHAMNHAN)!;
    for (let i = 0; i < template.monsterKeys.length; i++) {
      await runtime.story.advance(userId, run.id);
    }
    await runtime.story.clear(userId, run.id);
    // 2nd clear → RUN_NOT_ACTIVE (status đã CLEARED).
    await expect(runtime.story.clear(userId, run.id)).rejects.toThrow(
      new StoryDungeonError('RUN_NOT_ACTIVE'),
    );

    const after = await prisma.questProgress.findUnique({
      where: {
        characterId_questKey: {
          characterId,
          questKey: QUEST_PHAMNHAN_REALM,
        },
      },
    });
    // step_01 progress vẫn = stepDef.count (1), không double bump.
    const sp = (after?.stepProgress as Record<string, number>) ?? {};
    expect(sp.step_01).toBe(1);
  });

  it('[13.b] clear khi quest đã CLAIMED không throw 500 (fail-soft)', async () => {
    const { userId, characterId } = await makeUserChar(prisma, { realmKey: 'phamnhan' });
    // Seed quest đã CLAIMED nhưng dungeon vẫn `cleared` (status=cleared
    // KHÔNG block start... wait — actually computeStoryDungeonStatus =
    // 'cleared' khi quest CLAIMED → start sẽ pass since status !== 'locked').
    // Để test fail-soft branch, ta seed quest CLAIMED + then start +
    // advance + clear → code path applyQuestStepAdvance gặp status=CLAIMED
    // → return early không throw.
    await seedQuest(prisma, characterId, QUEST_PHAMNHAN_REALM, 'CLAIMED', {
      step_01: 1,
      step_02: 1,
      step_03: 1,
    });
    // Tuy nhiên oneTime dungeon: nếu (characterId, templateKey) đã có row
    // claimedAt thì block. Đây là quest CLAIMED chứ KHÔNG phải dungeon
    // claimed → start vẫn pass.
    const run = await runtime.story.startRun(userId, KEY_PHAMNHAN);
    const template = storyDungeonByKey(KEY_PHAMNHAN)!;
    for (let i = 0; i < template.monsterKeys.length; i++) {
      await runtime.story.advance(userId, run.id);
    }
    // Clear KHÔNG throw dù quest đã CLAIMED.
    const cleared = await runtime.story.clear(userId, run.id);
    expect(cleared.status).toBe(StoryDungeonRunStatus.CLEARED);
    // Quest vẫn CLAIMED (không revert).
    const after = await prisma.questProgress.findUnique({
      where: {
        characterId_questKey: {
          characterId,
          questKey: QUEST_PHAMNHAN_REALM,
        },
      },
    });
    expect(after?.status).toBe('CLAIMED');
  });
});
