<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { HAU_SON_SEARCH_COSTS, KIM_SON_TRIAL_KEY, MOC_HUYEN_LAM_TRIAL_KEY } from '@xuantoi/shared';
import type { StoryTrialChoice } from '@/api/combat';
import type { StoryDungeonClaimResult, StoryDungeonSearchPath } from '@/api/storyDungeon';
import MButton from '@/components/ui/MButton.vue';
import StoryDungeonRewardModal from '@/components/StoryDungeonRewardModal.vue';
import StoryTrialCombatPanel from '@/components/StoryTrialCombatPanel.vue';
import StoryTrialPreparation from '@/components/StoryTrialPreparation.vue';
import { extractApiErrorCode } from '@/lib/apiError';
import { storyDungeonDestination, storyMapLockMessage, type StoryMapLandmark } from '@/lib/explorationWorld';
import { useGameStore } from '@/stores/game';
import { useStoryDungeonStore } from '@/stores/storyDungeon';
import { TRIAL_PILL_RECIPE_ROUTE } from '@/utils/storyItemGuidance';

const props = defineProps<{ landmark: StoryMapLandmark; dungeonKey: string; prepareKey?: string }>();
const emit = defineEmits<{ close: []; guide: [key: string]; impact: [monsterReplied: boolean, playerAttacked: boolean] }>();
const { t } = useI18n();
const game = useGameStore();
const store = useStoryDungeonStore();
const heading = ref<HTMLElement | null>(null);
const pending = ref(false);
const failure = ref<string | null>(null);
const reward = ref<StoryDungeonClaimResult | null>(null);
const template = computed(() => store.findDungeon(props.dungeonKey));
const run = computed(() => store.activeRun?.templateKey === props.dungeonKey ? store.activeRun : null);
const otherRun = computed(() => !run.value && store.activeRun?.status === 'ACTIVE' ? store.activeRun : null);
const encounter = computed(() => run.value?.encounter ?? null);
const busy = computed(() => pending.value || Boolean(store.submittingKey) || store.loading);
const path = computed(() => {
  const action = props.landmark.action;
  return action === 'stream' || action === 'tracks' ? action : null;
});
const legacyClear = computed(() => run.value?.status === 'ACTIVE' && run.value.currentStep >= run.value.totalSteps);
const canAfford = computed(() => path.value === 'stream'
  ? (game.character?.mp ?? 0) >= HAU_SON_SEARCH_COSTS.stream.mp
  : (game.character?.stamina ?? 0) >= HAU_SON_SEARCH_COSTS.tracks.stamina);
const questLink = computed(() => ({ path: '/quests', query: { focus: template.value?.requiredQuestKey } }));
const trialGuidance = computed(() => {
  switch (props.dungeonKey) {
    case MOC_HUYEN_LAM_TRIAL_KEY:
      return { ready: 'prepareMoc', to: '/inventory', label: 'shell.nav.inventory' };
    case KIM_SON_TRIAL_KEY:
      return { ready: 'prepareKim', to: '/skills', label: 'exploration.storyMap.skills' };
    default:
      return undefined;
  }
});

function guideToPreparation(): void {
  if (props.prepareKey) emit('guide', props.prepareKey);
}

async function submit(action: () => Promise<unknown>): Promise<void> {
  if (busy.value || store.lastError) return;
  pending.value = true;
  failure.value = null;
  try {
    await action();
  } catch (error) {
    failure.value = extractApiErrorCode(error) ?? 'UNKNOWN';
    await store.load();
  } finally {
    await game.fetchState().catch(() => null);
    pending.value = false;
  }
}

function startTrial(): void {
  void submit(() => store.start(props.dungeonKey));
}

function search(which: StoryDungeonSearchPath): void {
  if (!canAfford.value) return;
  void submit(async () => {
    if (!run.value) await store.start(props.dungeonKey);
    if (run.value?.status === 'ACTIVE' && !store.lastError) await store.search(which);
  });
}

function claim(): void {
  if (run.value?.status !== 'CLEARED') return;
  void submit(async () => { reward.value = await store.claim(); });
}

async function fight(choice: StoryTrialChoice): Promise<void> {
  const before = encounter.value;
  if (busy.value || store.lastError || !before?.trial) return;
  const turn = before.trial.turns;
  try {
    const after = await store.actInTrial(choice);
    if (!after?.trial || after.trial.turns <= turn) return;
    const newLines = after.log.slice(-((after.revision ?? after.log.length) - (before.revision ?? before.log.length)));
    emit('impact', newLines.some((line) => line.side === 'monster'), !('guard' in choice) && !('itemKey' in choice));
    if (after.status !== 'ACTIVE') await game.fetchState().catch(() => null);
  } catch {
    // The store reloads the encounter and the trial panel displays its error.
  }
}

function errorText(code: string): string {
  return t('storyDungeon.errors.' + code, t('storyDungeon.errors.UNKNOWN'));
}

onMounted(() => heading.value?.focus({ preventScroll: true }));
</script>

<template>
  <section class="story-map-panel" aria-labelledby="story-map-panel-name" data-testid="story-map-panel">
    <header class="flex flex-wrap items-center justify-between gap-2">
      <h2 id="story-map-panel-name" ref="heading" tabindex="-1" class="font-semibold text-amber-100">{{ t('exploration.landmarks.' + landmark.key) }}</h2>
      <button type="button" class="story-map-close" :disabled="busy" data-testid="story-map-close" @click="emit('close')">
        {{ t(encounter?.status === 'ACTIVE' ? 'exploration.combat.leave' : 'common.close') }}
      </button>
    </header>
    <p v-if="busy" role="status">{{ t('common.loading') }}</p>
    <p v-if="failure" role="alert" class="text-rose-200">{{ errorText(failure) }}</p>
    <template v-if="store.lastError">
      <p role="alert">{{ errorText(store.lastError) }}</p>
      <MButton :disabled="busy" @click="store.load()">{{ t('common.retry') }}</MButton>
    </template>
    <template v-else-if="template">
      <template v-if="template.status === 'cleared' && !run">
        <p data-testid="story-map-claimed">{{ t('exploration.storyMap.claimed') }}</p>
        <RouterLink :to="questLink">{{ t('exploration.storyMap.journal') }}</RouterLink>
      </template>
      <template v-else-if="template.status === 'locked' && !run">
        <p role="status" data-testid="story-map-locked">{{ t(storyMapLockMessage(dungeonKey)) }}</p>
        <RouterLink :to="questLink">{{ t('exploration.storyMap.journal') }}</RouterLink>
      </template>
      <template v-else-if="otherRun">
        <p>{{ errorText('ALREADY_IN_RUN') }}</p>
        <RouterLink :to="storyDungeonDestination(otherRun.templateKey)">{{ t('storyDungeon.resume') }}</RouterLink>
      </template>
      <template v-else-if="landmark.action === 'prepare'">
        <StoryTrialPreparation :dungeon-key="dungeonKey" />
        <div class="flex flex-wrap gap-3">
          <RouterLink to="/equipment">{{ t('shell.nav.equipment') }}</RouterLink>
          <RouterLink :to="TRIAL_PILL_RECIPE_ROUTE">{{ t('inventory.itemGuide.links.brewBloodPill') }}</RouterLink>
        </div>
      </template>
      <template v-else-if="landmark.action === 'trial'">
        <StoryTrialCombatPanel v-if="encounter?.trial" :key="encounter.id"
                               :encounter="encounter" :submitting="busy" :action-error="store.submittingError"
                               @action="fight" />
        <template v-if="run?.status !== 'CLEARED' && encounter?.status !== 'ACTIVE'">
          <p v-if="trialGuidance">{{ t('exploration.storyMap.' + trialGuidance.ready) }}</p>
          <div class="flex flex-wrap items-center gap-3">
            <MButton :disabled="busy" data-testid="story-map-trial-start" @click="startTrial">
              {{ t(run?.status === 'FAILED' ? 'home.storyGuide.retryDungeon' : run ? 'storyDungeon.resume' : 'storyDungeon.start') }}
            </MButton>
            <button v-if="prepareKey" type="button" :disabled="busy" class="underline text-emerald-200"
                    @click="guideToPreparation">{{ t('exploration.landmarks.' + prepareKey) }}</button>
            <RouterLink v-else-if="trialGuidance" :to="trialGuidance.to">{{ t(trialGuidance.label) }}</RouterLink>
          </div>
        </template>
      </template>
      <template v-else-if="path && run?.status !== 'CLEARED' && !legacyClear">
        <p>{{ t('storyDungeon.search.resources', { mp: game.character?.mp ?? 0, stamina: game.character?.stamina ?? 0 }) }}</p>
        <p v-if="!canAfford" role="status">{{ errorText('SEARCH_RESOURCE_LOW') }}</p>
        <MButton :disabled="busy || !canAfford" :data-testid="'story-map-search-' + path" @click="search(path)">
          {{ path === 'stream' ? t('storyDungeon.search.stream', { cost: HAU_SON_SEARCH_COSTS.stream.mp }) :
            t('storyDungeon.search.tracks', { cost: HAU_SON_SEARCH_COSTS.tracks.stamina }) }}
        </MButton>
      </template>
      <template v-else-if="path || (landmark.action === 'seed' && run?.status !== 'CLEARED')">
        <MButton v-if="legacyClear && landmark.action === 'seed'" :disabled="busy" data-testid="story-map-legacy-clear"
                 @click="submit(() => store.clear())">{{ t('storyDungeon.run.clear') }}</MButton>
        <p v-else-if="run?.status !== 'CLEARED' && !legacyClear">{{ t('exploration.storyMap.findSeed') }}</p>
        <button v-else-if="path" type="button" class="underline text-emerald-200" :disabled="busy"
                data-testid="story-map-guide-seed" @click="emit('guide', 'hau-seed')">{{ t('exploration.storyMap.goSeed') }}</button>
      </template>
      <template v-if="run?.status === 'CLEARED' && (landmark.action === 'seed' || landmark.action === 'trial')">
        <p v-if="landmark.action === 'seed'">{{ t('exploration.storyMap.seedFound') }}</p>
        <MButton :disabled="busy" data-testid="story-map-claim" @click="claim">{{ t('storyDungeon.run.claim') }}</MButton>
      </template>
    </template>
    <p v-else-if="store.loaded && !busy" role="status">{{ t('storyDungeon.empty') }}</p>
    <StoryDungeonRewardModal :result="reward" @close="reward = null" />
  </section>
</template>

<style scoped>
.story-map-panel { display: grid; gap: 0.7rem; min-width: 0; color: #dae3dc; }
.story-map-panel a { color: #a9e8cc; text-decoration: underline; }
.story-map-close { min-height: 44px; padding: 0.35rem 0.65rem; border: 1px solid #a79764; border-radius: 0.35rem; color: #fff0bc; }
.story-map-close:disabled { opacity: 0.55; }
</style>
