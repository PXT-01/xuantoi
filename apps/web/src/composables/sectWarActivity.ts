import { ref, shallowRef } from 'vue';
import type { SectWarActivityKey } from '@xuantoi/shared';
import type { RouteLocationRaw } from 'vue-router';
import { getSectWarCurrent, type SectWarCurrent } from '@/api/sectWar';
import { extractApiErrorCodeOrDefault } from '@/lib/apiError';

export const SECT_WAR_OVERVIEW = { path: '/sect-war', query: { tab: 'overview' } };
export const DAILY_REWARD_HASH = '#daily-reward';

export const SECT_WAR_ACTIONS: Record<SectWarActivityKey, RouteLocationRaw> = {
  daily_login: { path: '/home', hash: DAILY_REWARD_HASH },
  dungeon_clear: '/dungeon-run',
  boss_participation: '/boss',
  boss_top_damage: '/boss',
  quest_complete: '/quests',
};

export function useSectWarActivity() {
  const state = shallowRef<SectWarCurrent | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);
  let revision = 0;

  async function refresh(): Promise<void> {
    const id = ++revision;
    loading.value = true;
    error.value = null;
    try {
      const latest = await getSectWarCurrent();
      if (revision === id) state.value = latest;
    } catch (cause) {
      if (revision === id) error.value = extractApiErrorCodeOrDefault(cause, 'UNKNOWN');
    } finally {
      if (revision === id) loading.value = false;
    }
  }

  return { state, loading, error, refresh };
}
