import { expect, test, type Page } from '@playwright/test';
import type { CoopArenaView } from '@xuantoi/shared';
import { apiBase, flushAuthRateLimits, registerAndOnboard } from './helpers';
import { playerApi } from './opening-story-helpers';

const arena = '/explore/san-hop-luc';

async function openEncounter(page: Page): Promise<void> {
  const interact = page.getByTestId('exploration-interact');
  if (await interact.innerText() !== 'Tiếp cận Yêu Vương Thổ Huyết') {
    await page.getByTestId('exploration-landmark-arena-boss').click();
    await expect(interact).toHaveText('Tiếp cận Yêu Vương Thổ Huyết', { timeout: 12_000 });
  }
  await interact.click();
}

test.describe('Co-op Arena on the local stack', () => {
  test.skip(process.env.E2E_FULL !== '1', 'Requires the local API, PostgreSQL and Redis');
  test.beforeEach(async () => flushAuthRateLimits());

  test('plays a shared tactical encounter through the 2D arena across desktop and mobile', async ({ page, browser, baseURL }, info) => {
    test.setTimeout(120_000);
    const leader = await registerAndOnboard(page);
    const mobile = await browser.newContext({
      baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
    });
    try {
      const partner = await mobile.newPage();
      const member = await registerAndOnboard(partner);
      const leaderApi = playerApi(page);
      const memberApi = playerApi(partner);
      await leaderApi('/party', { name: 'Đội đánh Yêu Vương' });
      const { invite } = await leaderApi('/party/invites', { inviteeUserId: member.userId });
      await memberApi('/party/invites/' + invite.id + '/accept', {});

      await page.goto('/explore/tram-vien-chinh');
      await page.getByTestId('exploration-landmark-coop-arena-gate').click();
      const interact = page.getByTestId('exploration-interact');
      await expect(interact).toHaveText('Qua lối Sân Hợp Lực', { timeout: 12_000 });
      await interact.click();
      await expect(page).toHaveURL((url) => url.pathname === arena);
      await openEncounter(page);
      await page.getByTestId('coop-arena-create').click();
      await expect(page.getByTestId('coop-arena-start')).toBeDisabled();

      await partner.goto(arena);
      await expect(partner.getByTestId('exploration-scene')).toHaveAttribute('data-world-art', 'draft', { timeout: 15_000 });
      await openEncounter(partner);
      await partner.getByTestId('coop-arena-join').tap();
      await expect(page.getByTestId('coop-arena-roster')).toContainText(member.charName, { timeout: 12_000 });
      await page.getByTestId('coop-arena-start').click();
      await expect(page.getByTestId('arena-scene-ally')).toHaveCount(1);
      let state: CoopArenaView = await leaderApi('/coop/boss/arena');
      const runId = state.run!.id;
      const players = new Map([[leader.userId, page], [member.userId, partner]]);
      let defended = 0;
      let captured = false;
      while (state.run?.status === 'IN_PROGRESS') {
        const turn = state.arena!;
        const player = players.get(turn.actorUserId!)!;
        const action = player.getByTestId(turn.heavy ? 'coop-arena-guard' : 'coop-arena-strike');
        await expect(action).toBeEnabled({ timeout: 12_000 });
        if (turn.heavy) {
          await expect(player.getByTestId('coop-arena-telegraph')).toBeVisible();
          await expect(player.getByTestId('arena-scene-telegraph')).toHaveCount(1);
          defended++;
          if (!captured && player === partner) {
            await expect(action).toBeInViewport({ ratio: 1 });
            await partner.screenshot({ path: info.outputPath('arena-telegraph-mobile.png') });
            captured = true;
          }
        }
        const response = player.waitForResponse((reply) => reply.request().method() === 'POST'
          && new URL(reply.url()).pathname === '/api/coop/boss/runs/' + runId + '/arena');
        await action.click();
        const replay = await response;
        expect(replay.ok()).toBe(true);
        state = (await replay.json()).data;
        expect(state.arena?.turns).toBe(turn.turns + 1);
        if (state.arena?.turns === 4) {
          await partner.goto(arena + '?focus=arena-boss');
          await expect(partner.getByTestId('coop-arena-turn')).toBeVisible();
          const recovered: CoopArenaView = await memberApi('/coop/boss/arena');
          expect(recovered.run?.id).toBe(runId);
          expect(recovered.arena?.turns).toBe(4);
        }
      }
      expect(defended).toBeGreaterThan(0);
      expect(state.run?.status).toBe('CLEARED');
      expect(state.arena?.bossHp).toBe(0);
      await expect(page.getByTestId('coop-arena-claim')).toBeVisible({ timeout: 12_000 });
      await expect(partner.getByTestId('coop-arena-claim')).toBeVisible({ timeout: 12_000 });
      await Promise.all([page.getByTestId('coop-arena-claim').click(), partner.getByTestId('coop-arena-claim').tap()]);
      await expect(page.getByTestId('coop-arena-claimed')).toBeVisible();
      await expect(partner.getByTestId('coop-arena-claimed')).toBeVisible();
      const duplicate = await page.request.post(apiBase() + '/api/coop/boss/runs/' + runId + '/claim-reward', { data: {} });
      expect(duplicate.status()).toBe(409);
      expect((await duplicate.json()).error.code).toBe('REWARD_ALREADY_CLAIMED');
      await page.goto(arena + '?focus=arena-boss');
      await expect(page.getByTestId('coop-arena-claimed')).toBeVisible();
      await page.screenshot({ path: info.outputPath('arena-claimed-desktop.png') });
    } finally {
      await mobile.close();
    }
  });
});
