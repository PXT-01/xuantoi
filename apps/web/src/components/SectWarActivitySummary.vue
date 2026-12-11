<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { SectWarCurrent } from '@/api/sectWar';
import { SECT_WAR_ACTIONS, SECT_WAR_OVERVIEW } from '@/composables/sectWarActivity';
import { SECT_HALL_BOARD_ROUTE } from '@/lib/explorationWorld';

const props = defineProps<{
  state: SectWarCurrent | null;
  member: boolean;
  loading: boolean;
  error: string | null;
  dailyRewardClaimed?: boolean;
  onMap?: boolean;
}>();

const emit = defineEmits<{ retry: []; daily: [] }>();
const { t } = useI18n();
const me = computed(() => props.state?.me);
const hasSect = computed(() => me.value?.hasSect ?? props.member);
const actions = computed(() => props.state?.activities.filter((activity) => activity.key !== 'boss_top_damage') ?? []);

function weeklyCapReached(key: string, cap: number | undefined): boolean {
  if (!cap) return false;
  const contribution = me.value?.breakdown.find((row) => row.activityKey === key);
  return (contribution?.points ?? 0) >= cap;
}
</script>

<template>
  <section
    class="xt-material-panel rounded-xl border border-amber-300/30 p-3 space-y-2"
    data-testid="sect-war-activity-summary"
    :aria-busy="loading"
  >
    <router-link
      :to="hasSect ? SECT_WAR_OVERVIEW : '/sect'"
      class="text-sm font-semibold text-amber-200 underline decoration-amber-400/40 hover:text-amber-100"
      data-testid="sect-war-activity-open"
    >
      {{ t('sectWar.activitySummary.title') }}
    </router-link>
    <router-link
      v-if="!onMap"
      :to="SECT_HALL_BOARD_ROUTE"
      class="block text-xs text-emerald-200 underline"
      data-testid="sect-war-activity-map"
    >{{ t('exploration.areas.sanh-tong-mon') }}</router-link>
    <p v-if="loading" role="status" class="text-xs text-ink-300">{{ t('sectWar.loading') }}</p>
    <div v-else-if="error" class="space-y-1">
      <p role="alert" class="text-xs text-rose-200">{{ t(`sectWar.errors.${error}`, t('sectWar.errors.UNKNOWN')) }}</p>
      <button type="button" class="text-xs text-amber-200 underline" @click="emit('retry')">{{ t('common.retry') }}</button>
    </div>
    <router-link v-else-if="!hasSect" to="/sect" class="block text-xs text-ink-200 underline hover:text-amber-100">
      {{ t('sectWar.activitySummary.join') }}
    </router-link>
    <template v-else-if="me">
      <p class="text-xs text-ink-200" data-testid="sect-war-activity-score">
        {{ t('sectWar.activitySummary.points', { mine: me.personalPoints, sect: me.sectPoints ?? 0 }) }}
        <span v-if="me.sectRank !== null"> · {{ t('sectWar.activitySummary.rank', { rank: me.sectRank }) }}</span>
      </p>
      <ul class="flex flex-wrap gap-2 text-xs">
        <li v-for="action in actions" :key="action.key">
          <span v-if="(action.key === 'daily_login' && dailyRewardClaimed) || weeklyCapReached(action.key, action.weeklyCap)" class="text-ink-300">
            {{ t(`sectWar.activitySummary.${action.key}`) }}
            · {{ t(action.key === 'daily_login' && dailyRewardClaimed ? 'sectWar.activitySummary.claimed' : 'sectWar.activitySummary.capped') }}
          </span>
          <button
            v-else-if="onMap && action.key === 'daily_login'"
            type="button"
            class="inline-flex min-h-11 items-center gap-1 rounded border border-amber-300/30 px-2 py-1 text-amber-100 hover:bg-amber-900/30"
            data-testid="sect-war-activity-action-daily_login"
            @click="emit('daily')"
          >
            {{ t('sectWar.activitySummary.daily_login') }}
            <span class="text-emerald-200">+{{ action.points }}</span>
          </button>
          <router-link
            v-else
            :to="SECT_WAR_ACTIONS[action.key]"
            class="inline-flex items-center gap-1 rounded border border-amber-300/30 px-2 py-1 text-amber-100 hover:bg-amber-900/30"
            :data-testid="`sect-war-activity-action-${action.key}`"
          >
            {{ t(`sectWar.activitySummary.${action.key}`) }}
            <span class="text-emerald-200">+{{ action.points }}</span>
          </router-link>
        </li>
      </ul>
    </template>
  </section>
</template>
