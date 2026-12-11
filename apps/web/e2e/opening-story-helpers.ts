import { expect, type Page } from '@playwright/test';
import { apiBase, registerAndOnboard } from './helpers';

const lang = 'npc_lang_van_sinh';
const admission = 'phamnhan_main_01';
const seed = 'phamnhan_realm_01';

export function playerApi(page: Page) {
  return async (path: string, data?: object) => {
    const url = apiBase() + '/api' + path;
    const response = data ? await page.request.post(url, { data }) : await page.request.get(url);
    const payload = await response.json();
    expect(response.ok(), path + ' ' + JSON.stringify(payload.error ?? {})).toBe(true);
    return payload.data;
  };
}

export async function claimAdmission(page: Page) {
  await registerAndOnboard(page, { sectKey: 'huyen_thuy' });
  const api = playerApi(page);
  await api('/quests/accept', { questKey: admission });
  await api('/story/dialogue/' + lang + '/choice', {
    nodeId: 'story_dlg_lang_van_sinh_admission', choiceKey: 'report_to_moc_thanh_y',
  });
  await api('/story/dialogue/npc_moc_thanh_y/choice', {
    nodeId: 'story_dlg_moc_thanh_y_back_mountain', choiceKey: 'prepare_for_son_coc',
  });
  let { encounter } = await api('/combat/encounter/start', { dungeonKey: 'son_coc' });
  for (let turn = 0; turn < 10 && encounter.monsterIndex === 0; turn++) {
    ({ encounter } = await api('/combat/encounter/' + encounter.id + '/action', {}));
  }
  expect(encounter.monsterIndex).toBe(1);
  await api('/combat/encounter/' + encounter.id + '/abandon', {});
  await api('/quests/claim', { questKey: admission });
  return api;
}

async function acceptSeed(api: ReturnType<typeof playerApi>) {
  await api('/quests/accept', { questKey: seed });
  await api('/story/dialogue/' + lang + '/choice', {
    nodeId: 'story_dlg_lang_van_sinh_seed_truth', choiceKey: 'accept',
  });
}

export async function readyForHauSon(page: Page) {
  const api = await claimAdmission(page);
  await acceptSeed(api);
  return api;
}

export async function advanceToLuyenKhi(api: ReturnType<typeof playerApi>) {
  await acceptSeed(api);
  const { run } = await api('/story/dungeons/story_dgn_phamnhan_back_mountain/start', {});
  await api('/story/dungeons/' + run.id + '/search', { path: 'stream' });
  await api('/story/dungeons/' + run.id + '/claim', {});
  await api('/story/dialogue/' + lang + '/choice', {
    nodeId: 'story_dlg_lang_van_sinh_seed_return', choiceKey: 'report',
  });
  await api('/quests/claim', { questKey: seed });
  const { items } = await api('/inventory');
  await api('/inventory/use', { inventoryItemId: items.find((item: { itemKey: string }) => item.itemKey === 'co_thien_dan').id });
  let outcome;
  for (let attempt = 0; attempt < 8 && !outcome?.success; attempt++) {
    ({ outcome } = await api('/character/breakthrough/attempt', {}));
  }
  expect(outcome.character.realmKey).toBe('luyenkhi');
}
