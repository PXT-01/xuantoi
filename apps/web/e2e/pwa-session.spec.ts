import { expect, test } from '@playwright/test';
import { registerAndOnboard } from './helpers';

test('service worker evicts legacy API responses and keeps the offline shell', async ({ page, context }) => {
  test.skip(
    process.env.E2E_FULL !== '1' || process.env.E2E_PWA !== '1',
    'Set E2E_FULL=1 and E2E_PWA=1 against a preview of the built app and a local API',
  );

  const player = await registerAndOnboard(page, { emailPrefix: 'e2e_pwa_session' });
  const statePath = '/api/character/state';
  const shellPath = '/qa-pwa-offline-shell';
  await page.route('**/qa-pwa-legacy-cache', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Legacy cache</title>' }),
  );
  await page.goto('/qa-pwa-legacy-cache');
  await page.evaluate(async (path) => {
    const cache = await caches.open('xuantoi-api');
    await cache.put(path, new Response('cached character payload'));
  }, statePath);
  expect(await page.evaluate(() => caches.has('xuantoi-api'))).toBe(true);

  await page.goto('/home');
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await expect.poll(() => page.evaluate(() => caches.has('xuantoi-api'))).toBe(false);

  const loggedInState = await page.evaluate(async (path) => {
    const response = await fetch(path);
    return { status: response.status, data: await response.json() };
  }, statePath);
  expect(loggedInState.status).toBe(200);
  expect(loggedInState.data?.data?.character?.name).toBe(player.charName);

  expect((await page.request.post('/api/_auth/logout')).ok()).toBe(true);
  expect((await page.request.get(statePath)).status()).toBe(401);

  await context.setOffline(true);
  try {
    const offlineStatus = await page.evaluate(
      (path) => fetch(path).then((response) => response.status, () => 'network error'),
      statePath,
    );
    expect(offlineStatus).toBe('network error');
    const shell = await page.goto(shellPath);
    expect(shell?.status()).toBe(200);
    await expect(page.locator('#app')).toBeAttached();
  } finally {
    await context.setOffline(false);
  }
});
