import { HAC_LAM_TRIAL_KEY } from '@xuantoi/shared';
import type { RouteLocationRaw } from 'vue-router';
import { HOMESTEAD_FIELDS_ROUTE } from '@/lib/explorationWorld';

interface ItemLink {
  label: string;
  to: RouteLocationRaw;
}

interface StoryItemGuidance {
  sources: readonly ItemLink[];
  use: ItemLink;
}

export const TRIAL_PILL_RECIPE = 'recipe_huyet_chi_dan';
export const HAC_LAM_ROUTE = { path: '/story-dungeons', query: { dungeon: HAC_LAM_TRIAL_KEY } };
export const TRIAL_PILL_RECIPE_ROUTE = { path: '/alchemy', query: { recipe: TRIAL_PILL_RECIPE } };

const backMountain = {
  path: '/story-dungeons', query: { dungeon: 'story_dgn_phamnhan_back_mountain' },
};
const brew: ItemLink = { label: 'brewBloodPill', to: TRIAL_PILL_RECIPE_ROUTE };
const blackwood: ItemLink = { label: 'blackwood', to: HAC_LAM_ROUTE };
const shop: ItemLink = { label: 'shop', to: '/shop' };

const guides: ReadonlyMap<string, StoryItemGuidance> = new Map([
  ['linh_thao', { sources: [{ label: 'herbSprout', to: HOMESTEAD_FIELDS_ROUTE }], use: brew }],
  ['huyet_tinh', { sources: [shop], use: brew }],
  ['huyet_chi_dan', { sources: [brew, shop], use: { label: 'healInBlackwood', to: HAC_LAM_ROUTE } }],
  ['linh_lo_dan', {
    sources: [{ label: 'backMountain', to: backMountain }],
    use: { label: 'restoreMpInBlackwood', to: HAC_LAM_ROUTE },
  }],
  ['co_thien_dan', {
    sources: [
      { label: 'seedQuest', to: { path: '/quests', query: { focus: 'phamnhan_realm_01' } } },
      blackwood,
    ],
    use: { label: 'buildQi', to: { path: '/inventory', query: { item: 'co_thien_dan' } } },
  }],
  ['so_kiem', {
    sources: [
      { label: 'admissionQuest', to: { path: '/quests', query: { focus: 'phamnhan_main_01' } } },
      shop,
    ],
    use: { label: 'blackwoodWeapon', to: HAC_LAM_ROUTE },
  }],
  ['pham_giap', {
    sources: [shop],
    use: { label: 'blackwoodArmor', to: HAC_LAM_ROUTE },
  }],
]);

export function storyItemGuidance(itemKey: string): StoryItemGuidance | undefined {
  return guides.get(itemKey);
}
