import { createRequire } from 'node:module';
import { expect, test, type Page } from '@playwright/test';
import type { SkillState } from '../src/api/skill';
import { apiBase, flushAuthRateLimits, registerAndOnboard, selectExplorationLandmark, type SeedResult } from './helpers';
import { playerApi } from './opening-story-helpers';

const seedDatabase = process.env.E2E_LATE_MAPS_SEED_DATABASE_URL;
const { MOC_HUYEN_LAM_TRIAL_KEY } = createRequire(import.meta.url)('@xuantoi/shared') as typeof import('@xuantoi/shared');
const market = '/explore/phuong-thi';
const forest = '/explore/moc-huyen-lam';
const forge = '/explore/kim-son-thien-lo';
const forestQuest = 'truc_co_main_01';
const forgeQuest = 'kim_dan_main_01';
const forgeInterrupt = 'ngung_thien_chuong';

async function prepareSavedCharacter(page: Page, player: SeedResult, where: 'forest' | 'forge') {
  // The fixture jumps to the required quest steps; gameplay still goes through the real API.
  const url = new URL(seedDatabase!);
  if (!['127.0.0.1', 'localhost'].includes(url.hostname) || !/^\/xuantoi_(http|e2e|test\w*)$/.test(url.pathname)) {
    throw new Error('Use a local Xuân Tôi E2E database for E2E_LATE_MAPS_SEED_DATABASE_URL');
  }
  const requireFromApi = createRequire(new URL('../../api/package.json', import.meta.url));
  const { PrismaClient } = requireFromApi('@prisma/client') as typeof import('../../api/node_modules/@prisma/client');
  const db = new PrismaClient({ datasourceUrl: seedDatabase });
  const forestTrial = where === 'forest';
  let legacyId: string | undefined;
  try {
    await db.character.findFirstOrThrow({ where: { id: player.characterId, userId: player.userId } });
    await db.character.update({
      where: { id: player.characterId },
      data: forestTrial
        ? { realmKey: 'truc_co', hp: 187, hpMax: 187, mp: 42, mpMax: 101, power: 8, spirit: 14 }
        : { realmKey: 'kim_dan', hp: 173, hpMax: 173, mp: 86, mpMax: 86, power: 14, spirit: 8 },
    });
    await db.questProgress.create({
      data: {
        characterId: player.characterId,
        questKey: forestTrial ? forestQuest : forgeQuest,
        status: 'ACCEPTED',
        acceptedAt: new Date(),
        stepProgress: forestTrial ? { step_01: 1, step_02: 1 } : { step_01: 1 },
      },
    });
    if (forestTrial) {
      const saved = await db.storyDungeonRun.create({
        data: {
          characterId: player.characterId, templateKey: MOC_HUYEN_LAM_TRIAL_KEY, currentStep: 1,
          killedMonsters: [{ monsterKey: 'thanh_mang_xa', killedAt: new Date().toISOString() }],
        },
      });
      legacyId = saved.id;
    } else {
      await db.characterSkill.upsert({
        where: { characterId_skillKey: { characterId: player.characterId, skillKey: forgeInterrupt } },
        create: { characterId: player.characterId, skillKey: forgeInterrupt, masteryLevel: 4, source: 'realm_unlock' },
        update: { masteryLevel: 4 },
      });
    }
    const api = playerApi(page);
    for (const itemKey of ['huyen_kiem', forestTrial ? 'pham_giap' : 'linh_giap']) {
      const item = await db.inventoryItem.create({ data: { characterId: player.characterId, itemKey } });
      await api('/inventory/equip', { inventoryItemId: item.id });
    }
  } finally {
    await db.$disconnect();
  }
  return legacyId;
}

async function travel(page: Page, landmarkKey: string, actionName: RegExp, input: 'click' | 'tap' = 'click') {
  const interact = page.getByTestId('exploration-interact');
  if (!actionName.test(await interact.innerText())) {
    await selectExplorationLandmark(page, landmarkKey, input);
    await expect(interact).toHaveText(actionName, { timeout: 12_000 });
  }
  expect(await page.getByTestId('exploration-scene').evaluate((scene) => [scene.scrollLeft, scene.scrollTop])).toEqual([0, 0]);
  await interact[input]();
}

function basic(page: Page) {
  return page.getByTestId('story-trial-skill-basic_attack');
}

function interrupt(page: Page) {
  return page.getByTestId('story-trial-skill-' + forgeInterrupt);
}

async function waitForEnemySprite(page: Page, landmarkKey: string) {
  const scene = page.getByTestId('exploration-scene');
  await expect(scene.locator('canvas')).toBeVisible();
  await expect(scene.getByTestId('exploration-landmark-' + landmarkKey))
    .toHaveAttribute('data-world-actor', /\S+/, { timeout: 15_000 });
}

async function fightToVictory(page: Page, api: ReturnType<typeof playerApi>, strike = false) {
  for (let turn = 0; turn < 12; turn++) {
    const { encounter } = (await api('/story/dungeons')).activeRun;
    if (encounter.status === 'WON') return;
    expect(encounter.status).toBe('ACTIVE');
    await (strike && encounter.trial.telegraph === 'ASSASSIN_STRIKE' ? interrupt(page) : basic(page)).click();
    await expect(page.getByTestId('story-trial-turns')).toHaveText(String(encounter.trial.turns + 1));
  }
  await expect(page.getByTestId('story-trial-result')).toBeVisible();
}

test.describe('Mộc Huyền Lâm and Kim Sơn on the 2D maps', () => {
  test.skip(process.env.E2E_FULL !== '1' || !seedDatabase, 'Requires the local API, Redis and E2E_LATE_MAPS_SEED_DATABASE_URL');
  test.beforeEach(async () => flushAuthRateLimits());

  test('previews the locked forest, resumes an older run, preserves MP and claims once', async ({ page }, info) => {
    test.setTimeout(100_000);
    const player = await registerAndOnboard(page, { sectKey: 'huyen_thuy' });
    const api = playerApi(page);
    await page.goto(market);
    await travel(page, 'forest-road', /Qua lối Đường đến Mộc Huyền Lâm/);
    await expect(page).toHaveURL(new RegExp(forest + '$'));
    await travel(page, 'moc-trial', /Tiếp cận Cổ Thụ Chi Linh/);
    await expect(page.getByTestId('story-map-locked')).toContainText('Trúc Cơ');
    await expect(page.getByTestId('story-map-trial-start')).toHaveCount(0);

    const oldRunId = await prepareSavedCharacter(page, player, 'forest');
    await page.reload();
    await travel(page, 'moc-trial', /Tiếp cận Cổ Thụ Chi Linh/);
    const start = page.getByTestId('story-map-trial-start');
    await expect(start).toContainText('Tiếp tục');
    await start.click();
    await expect(basic(page)).toBeEnabled();
    for (let turn = 1; turn <= 2; turn++) {
      await basic(page).click();
      await expect(page.getByTestId('story-trial-turns')).toHaveText(String(turn));
    }
    const { activeRun: before } = await api('/story/dungeons');
    expect(before.id).toBe(oldRunId);
    expect(before.encounter.trial).toMatchObject({ turns: 2, telegraph: 'ROOT_DRAIN', minReserveMp: 36 });
    await page.reload();
    const warning = page.getByTestId('story-trial-telegraph');
    await expect(page.getByTestId('story-map-telegraph')).toHaveAttribute('data-telegraph', 'ROOT_DRAIN');
    await expect(warning).toContainText('36 MP');
    await expect(warning.getByTestId('story-trial-skill-basic_attack')).toBeInViewport();
    await waitForEnemySprite(page, 'moc-trial');
    await page.screenshot({ path: info.outputPath('moc-huyen-lam-desktop.png') });
    await basic(page).click();
    await expect(page.getByTestId('story-trial-turns')).toHaveText('3');
    const { activeRun: after } = await api('/story/dungeons');
    expect(after.encounter.trial.mp).toBe(before.encounter.trial.mp);
    expect(after.encounter.log.some((entry: { text: string }) => entry.text.includes('Linh lực dự trữ'))).toBe(true);
    await fightToVictory(page, api);
    await page.getByTestId('story-map-claim').click();
    await expect(page.getByTestId('story-dungeon-reward-use')).toHaveAttribute('href', '/inventory?item=cuu_huyen_dan');
    const replay = await page.request.post(apiBase() + '/api/story/dungeons/' + oldRunId + '/claim', { data: {} });
    expect(replay.status()).toBe(409);
    const { quests } = await api('/quests/me');
    expect(quests.find((q: { key: string }) => q.key === forestQuest)?.steps).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'step_03', currentCount: 1 }),
    ]));
    await page.getByTestId('story-dungeon-reward-close').click();
    await expect(page.getByTestId('story-map-panel').locator('a')).toHaveAttribute('href', '/quests?focus=' + forestQuest);
    await page.getByTestId('story-map-close').click();
    await travel(page, 'foothill-market', /Qua lối Phường Thị/);
    await expect(page).toHaveURL(new RegExp(market + '$'));
  });

  test.describe('mobile', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

    test('reloads during the assassin warning and interrupts with the skill beside it', async ({ page }, info) => {
      test.setTimeout(100_000);
      const player = await registerAndOnboard(page);
      const api = playerApi(page);
      await prepareSavedCharacter(page, player, 'forge');
      const { skill }: { skill: SkillState } = await api('/character/skill');
      const mpCost = skill.learned.find((entry) => entry.skillKey === forgeInterrupt)?.effective?.mpCost;
      expect(mpCost).toBeGreaterThan(0);
      expect(mpCost).toBeLessThan(6);
      await page.goto(market);
      await travel(page, 'forge-road', /Qua lối Đường đến Kim Sơn/, 'tap');
      await expect(page).toHaveURL(new RegExp(forge + '$'));
      await expect(page.getByTestId('exploration-scene')).toHaveAttribute('data-world-art', 'draft', { timeout: 15_000 });
      await travel(page, 'kim-trial', /Tiếp cận Tịch Thiên Sát Thủ/, 'tap');
      await expect(page.getByRole('link', { name: 'Xem kỹ năng' })).toHaveAttribute('href', '/skills');
      await page.getByTestId('story-map-trial-start').click();
      for (let turn = 1; turn <= 2; turn++) {
        await basic(page).click();
        await expect(page.getByTestId('story-trial-turns')).toHaveText(String(turn));
      }
      const { activeRun: before } = await api('/story/dungeons');
      await page.reload();
      const warning = page.getByTestId('story-trial-telegraph');
      await expect(page.getByTestId('story-map-telegraph')).toHaveAttribute('data-telegraph', 'ASSASSIN_STRIKE');
      await expect(warning.getByTestId('story-trial-skill-' + forgeInterrupt)).toBeInViewport();
      await expect(interrupt(page)).toContainText(`−${mpCost} MP`);
      await waitForEnemySprite(page, 'kim-trial');
      await page.screenshot({ path: info.outputPath('kim-son-mobile.png') });
      await interrupt(page).click();
      await expect(page.getByTestId('story-trial-counter')).toBeVisible();
      const { activeRun: after } = await api('/story/dungeons');
      expect(after.encounter.trial).toMatchObject({ turns: 3, hp: before.encounter.trial.hp, mp: before.encounter.trial.mp - mpCost! });
      await fightToVictory(page, api, true);
      await page.getByTestId('story-map-claim').click();
      const useReward = page.getByTestId('story-dungeon-reward-use');
      await expect(useReward).toHaveAttribute('href', '/spiritual-root');
      await useReward.click();
      await expect(page).toHaveURL(/\/spiritual-root$/);
    });
  });
});
