import { expect, test, type Page } from '@playwright/test';
import { apiBase, flushAuthRateLimits, selectExplorationLandmark } from './helpers';
import { readyForHauSon } from './opening-story-helpers';

const hauSon = 'story_dgn_phamnhan_back_mountain';
const hacLam = 'story_dgn_luyenkhi_hac_lam_trial';
const lang = 'npc_lang_van_sinh';
const seed = 'phamnhan_realm_01';
const blackwood = 'luyenkhi_main_01';

async function travel(page: Page, key: string, pattern: RegExp, input: 'click' | 'tap' = 'click') {
  const interact = page.getByTestId('exploration-interact');
  // A previously visited landmark can already be in range after loading the map.
  if (pattern.test(await interact.innerText())) {
    await interact[input]();
  } else {
    await selectExplorationLandmark(page, key, input);
    await expect(interact).toHaveText(pattern, { timeout: 12_000 });
    await interact[input]();
  }
}

test.describe('Opening story on the 2D maps', () => {
  test.skip(process.env.E2E_FULL !== '1', 'Requires local API, PostgreSQL and Redis');
  test.beforeEach(async () => flushAuthRateLimits());

  test('stream branch, defeat and retry, guard and claim on the arena map', async ({ page }, info) => {
    test.setTimeout(140_000);
    const api = await readyForHauSon(page);
    await page.goto('/home');
    await expect(page.getByTestId('home-story-guide').getByRole('link', { name: 'Vào bí cảnh', exact: true }))
      .toHaveAttribute('href', '/explore/hau-son', { timeout: 15_000 });
    await page.goto('/explore');
    await travel(page, 'mountain', /Qua lối Hậu Sơn/);
    await expect(page).toHaveURL(/\/explore\/hau-son$/);
    await travel(page, 'hau-stream', /Tiếp cận Lối ven suối/);
    const stream = page.getByTestId('story-map-search-stream');
    await expect(stream).toContainText('15 MP');
    const before = (await api('/character/state')).character;
    await stream.click();
    await expect(page.getByTestId('story-map-guide-seed')).toBeEnabled();
    const { activeRun: hauRun } = await api('/story/dungeons');
    expect(hauRun).toMatchObject({ templateKey: hauSon, status: 'CLEARED', killedMonsters: [] });
    expect((await api('/character/state')).character.mp).toBe(before.mp - 15);
    await page.getByTestId('story-map-guide-seed').click();
    await expect(page.getByTestId('exploration-interact')).toHaveText(/Tiếp cận Hạt Giống/);
    await page.reload();
    await travel(page, 'hau-seed', /Tiếp cận Hạt Giống/);
    await page.getByTestId('story-map-claim').click();
    const reward = page.getByTestId('story-dungeon-reward-modal');
    await expect(reward).toContainText('Linh Lộ Đan');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('story-map-claimed')).toBeVisible();
    await page.getByTestId('story-map-close').click();
    await travel(page, 'courtyard', /Qua lối Sân Hoa Thiên/);
    await expect(page).toHaveURL(/\/explore$/);

    await api('/story/dialogue/' + lang + '/choice', {
      nodeId: 'story_dlg_lang_van_sinh_seed_return', choiceKey: 'report',
    });
    await api('/quests/claim', { questKey: seed });
    const { items } = await api('/inventory');
    await api('/inventory/use', { inventoryItemId: items.find((item: { itemKey: string }) => item.itemKey === 'co_thien_dan').id });
    let attempt = 0;
    let breakthrough;
    do {
      ({ outcome: breakthrough } = await api('/character/breakthrough/attempt', {}));
    } while (!breakthrough.success && ++attempt < 8);
    expect(breakthrough.character.realmKey).toBe('luyenkhi');
    await api('/quests/accept', { questKey: blackwood });
    await api('/story/dialogue/' + lang + '/choice', {
      nodeId: 'story_dlg_lang_van_sinh_blackwood_departure', choiceKey: 'follow_blackwood_trace',
    });
    await api('/shop/buy', { itemKey: 'pham_giap', qty: 1 });
    await api('/shop/buy', { itemKey: 'huyet_chi_dan', qty: 1 });
    const gear = (await api('/inventory')).items;
    for (const itemKey of ['so_kiem', 'pham_giap']) {
      await api('/inventory/equip', { inventoryItemId: gear.find((item: { itemKey: string }) => item.itemKey === itemKey).id });
    }
    let { run } = await api('/story/dungeons/' + hacLam + '/start', {});
    let encounter = run.encounter;
    for (let turn = 0; turn < 45 && encounter.status === 'ACTIVE'; turn++) {
      ({ encounter } = await api('/combat/encounter/' + encounter.id + '/action', { guard: true, expectedTurn: encounter.trial.turns }));
    }
    expect(encounter.status).toBe('LOST');
    const firstRun = run.id;
    await page.reload();
    await travel(page, 'blackwood', /Qua lối Hắc Lâm/);
    await expect(page).toHaveURL(/\/explore\/hac-lam$/);
    await travel(page, 'hac-prepare', /Tiếp cận Chỗ chuẩn bị/);
    await page.getByTestId('story-trial-preparation').locator('summary').click();
    await expect(page.getByTestId('story-trial-preparation').locator('table')).toBeVisible();
    await page.getByTestId('story-map-close').click();
    await travel(page, 'hac-trial', /Tiếp cận Tịch Linh Ảnh/);
    await expect(page.getByTestId('story-trial-result')).toContainText('đã bại');
    await page.getByTestId('story-map-trial-start').click();
    await expect(page.getByTestId('story-trial-turns')).toHaveText('0');
    ({ activeRun: run } = await api('/story/dungeons'));
    expect(run.id).not.toBe(firstRun);

    let guarded = false;
    for (let turn = 0; turn < 28; turn++) {
      const { activeRun } = await api('/story/dungeons');
      const current = activeRun.encounter;
      if (current.status !== 'ACTIVE') {
        expect(current.status).toBe('WON');
        run = activeRun;
        break;
      }
      if (current.trial.telegraph === 'SHADOW_STRIKE') {
        if (!guarded) {
          await page.reload();
          await expect(page.getByTestId('story-map-telegraph')).toBeVisible();
          await expect(page.getByTestId('story-trial-telegraph')).toHaveAttribute('data-telegraph', 'SHADOW_STRIKE');
          await expect(page.getByTestId('story-trial-guard')).toBeInViewport();
          await page.screenshot({ path: info.outputPath('hac-lam-desktop.png') });
        }
        await page.getByTestId('story-trial-guard').click();
        await expect(page.getByTestId('story-trial-counter')).toBeVisible();
        guarded = true;
      } else {
        const pill = page.getByTestId('story-trial-pill-huyet_chi_dan').first();
        const basic = page.getByTestId('story-trial-skill-basic_attack');
        if (!current.trial.counterReady && current.trial.hpMax - current.trial.hp >= 20 && await pill.isVisible() && await pill.isEnabled()) await pill.click();
        else await basic.click();
      }
      await expect(page.getByTestId('story-trial-turns')).toHaveText(String(current.trial.turns + 1));
    }
    expect(guarded).toBe(true);
    await page.getByTestId('story-map-claim').click();
    await expect(reward).toContainText('Cổ Thiên Đan');
    const replay = await page.request.post(apiBase() + '/api/story/dungeons/' + run.id + '/claim', { data: {} });
    expect(replay.status()).toBe(409);
    await api('/story/dialogue/' + lang + '/choice', {
      nodeId: 'story_dlg_lang_van_sinh_blackwood_return', choiceKey: 'report_the_diversion',
    });
    await api('/quests/claim', { questKey: blackwood });
    const { quests } = await api('/quests/me');
    expect(quests.find((q: { key: string }) => q.key === 'phase21_ch01_main_01')?.status).toBe('AVAILABLE');
  });

  test.describe('mobile', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

    test('blocks an early trial and resumes the footprint branch started on the old route', async ({ page }, info) => {
      test.setTimeout(80_000);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const api = await readyForHauSon(page);
      await page.goto('/explore/hac-lam');
      await travel(page, 'hac-trial', /Tiếp cận Tịch Linh Ảnh/, 'tap');
      await expect(page.getByTestId('story-map-locked')).toBeVisible();
      await expect(page.getByTestId('story-map-trial-start')).toHaveCount(0);
      await api('/story/dungeons/' + hauSon + '/start', {});
      await page.goto('/explore/hau-son');
      await expect(page.getByTestId('exploration-scene')).toHaveAttribute('data-world-art', 'hau-son', { timeout: 15_000 });
      await travel(page, 'hau-tracks', /Tiếp cận Lối theo dấu chân/, 'tap');
      const tracks = page.getByTestId('story-map-search-tracks');
      await expect(tracks).toContainText('10 thể lực');
      await page.screenshot({ path: info.outputPath('hau-son-mobile.png') });
      const before = (await api('/character/state')).character;
      await tracks.tap();
      await expect(page.getByTestId('story-map-guide-seed')).toBeEnabled();
      const { activeRun: run } = await api('/story/dungeons');
      expect(run.status).toBe('CLEARED');
      await api('/story/dungeons/' + run.id + '/search', { path: 'tracks' });
      const after = (await api('/character/state')).character;
      expect(after.stamina).toBe(before.stamina - 10);
      expect(after.mp).toBe(before.mp);
      await page.getByTestId('story-map-guide-seed').tap();
      await expect(page.getByTestId('exploration-interact')).toHaveText(/Tiếp cận Hạt Giống/, { timeout: 12_000 });
      await page.getByTestId('exploration-interact').tap();
      await page.getByTestId('story-map-claim').tap();
      await expect(page.getByTestId('story-dungeon-reward-modal')).toContainText('Linh Lộ Đan');
    });
  });
});
