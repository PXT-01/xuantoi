<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  activeSkillsForSect,
  realmByKey,
  skillCanInterruptStoryTrial,
  SKILL_BASIC_ATTACK,
  storyTrialSkillAvailable,
  type SkillDef,
} from '@xuantoi/shared';
import type { EncounterView, StoryTrialChoice } from '@/api/combat';
import { listInventory, type InventoryView } from '@/api/inventory';
import { useGameStore } from '@/stores/game';
import { useSkillStore } from '@/stores/skill';
import CombatEncounterDetails from '@/components/CombatEncounterDetails.vue';
import MButton from '@/components/ui/MButton.vue';

const props = defineProps<{
  encounter: EncounterView;
  submitting: boolean;
  actionError: string | null;
}>();

const emit = defineEmits<{
  action: [choice: StoryTrialChoice];
}>();

const { t } = useI18n();
const game = useGameStore();
const skillBook = useSkillStore();
const inventory = ref<InventoryView[]>([]);
const inventoryLoading = ref(false);
const inventoryError = ref(false);
const skillCostsLoading = ref(false);
const skillCostsError = ref(false);
const trial = computed(() => props.encounter.trial);
const fighting = computed(() => props.encounter.status === 'ACTIVE');
const telegraph = computed(() => fighting.value ? trial.value?.telegraph : null);
const mechanic = computed(() => trial.value?.mechanic ?? trial.value?.telegraph ?? 'SHADOW_STRIKE');
const skills = computed(() => {
  const sect = game.character?.sectKey ?? null;
  const realm = game.character?.realmKey ?? '';
  return activeSkillsForSect(sect).filter((skill) => storyTrialSkillAvailable(skill, sect, realm));
});
const effectiveCosts = computed(() => new Map(skillBook.learned.map((skill) => [skill.skillKey, skill.effective?.mpCost])));
const warningSkills = computed(() => {
  if (telegraph.value === 'ROOT_DRAIN') return skills.value.filter((skill) => skill.key === SKILL_BASIC_ATTACK.key);
  if (telegraph.value === 'ASSASSIN_STRIKE') {
    return skills.value
      .filter((skill) => skillCanInterruptStoryTrial(skill) && mpCost(skill) <= (trial.value?.mp ?? 0))
      .sort((left, right) => mpCost(left) - mpCost(right))
      .slice(0, 1);
  }
  return [];
});
const otherSkills = computed(() => skills.value.filter((skill) => !warningSkills.value.includes(skill)));
const telegraphText = computed(() => {
  switch (telegraph.value) {
    case 'ROOT_DRAIN':
      return trial.value?.minReserveMp === undefined
        ? t('storyDungeon.trial.rootDrain')
        : t('storyDungeon.trial.rootDrainReserve', { mp: trial.value.minReserveMp });
    case 'ASSASSIN_STRIKE':
      return t('storyDungeon.trial.assassinStrike');
    default:
      return t('storyDungeon.trial.telegraph');
  }
});
const pills = computed(() => {
  const realmOrder = realmByKey(game.character?.realmKey ?? '')?.order ?? 0;
  return inventory.value.filter(({ item, locked, qty }) => {
    const effect = item.effect;
    return !locked && qty > 0 && (item.kind === 'PILL_HP' || item.kind === 'PILL_MP')
      && (item.targetRealmOrder ?? 0) <= realmOrder
      && effect && Object.keys(effect).every((key) => key === 'hp' || key === 'mp')
      && ((effect.hp ?? 0) > 0 || (effect.mp ?? 0) > 0);
  });
});

function mpCost(skill: SkillDef): number {
  return effectiveCosts.value.get(skill.key) ?? skill.mpCost;
}

async function loadSkillCosts(): Promise<void> {
  if (!fighting.value || skillCostsLoading.value) return;
  skillCostsLoading.value = true;
  skillCostsError.value = false;
  try {
    await skillBook.fetchState();
  } catch {
    skillCostsError.value = true;
  } finally {
    skillCostsLoading.value = false;
  }
}

async function loadPills(): Promise<void> {
  if (!fighting.value || inventoryLoading.value) return;
  inventoryLoading.value = true;
  inventoryError.value = false;
  try {
    inventory.value = await listInventory();
  } catch {
    inventoryError.value = true;
  } finally {
    inventoryLoading.value = false;
  }
}

onMounted(loadPills);
onMounted(loadSkillCosts);
watch(() => trial.value?.pillsUsed, loadPills);
watch(() => props.actionError, (error) => {
  if (error === 'PILL_NOT_AVAILABLE') void loadPills();
  if (error === 'MP_LOW') void loadSkillCosts();
});

function interruptsStrike(skill: SkillDef): boolean {
  return telegraph.value === 'ASSASSIN_STRIKE' && skillCanInterruptStoryTrial(skill);
}

function submit(choice: StoryTrialChoice): void {
  if (!props.submitting && fighting.value) emit('action', choice);
}

function useSkill(skill: SkillDef): void {
  submit(skill.key === SKILL_BASIC_ATTACK.key ? {} : { skillKey: skill.key });
}

function needsPill(pill: InventoryView): boolean {
  const state = trial.value;
  const effect = pill.item.effect;
  if (!state || !effect) return false;
  return ((effect.hp ?? 0) > 0 && state.hp < state.hpMax)
    || ((effect.mp ?? 0) > 0 && state.mp < state.mpMax);
}
</script>

<template>
  <div v-if="trial" class="xt-combat-stage rounded border border-ink-300/40 p-4 space-y-3" data-testid="story-trial">
    <div
      v-if="telegraph"
      class="space-y-2 rounded border border-rose-400/60 bg-rose-900/40 p-3 text-sm text-rose-100"
      data-testid="story-trial-telegraph"
      :data-telegraph="telegraph"
    >
      <p role="status">{{ telegraphText }}</p>
      <p v-if="telegraph === 'ASSASSIN_STRIKE' && !warningSkills.length && !skillCostsError" class="text-xs text-rose-200">
        {{ t(skillCostsLoading ? 'common.loading' : 'storyDungeon.trial.noInterrupt') }}
      </p>
      <MButton
        v-if="telegraph === 'SHADOW_STRIKE'"
        :disabled="submitting"
        data-testid="story-trial-guard"
        class="border-rose-400/70"
        @click="submit({ guard: true })"
      >
        {{ t('storyDungeon.trial.guard') }}
      </MButton>
      <div v-if="warningSkills.length" class="flex flex-wrap gap-2">
        <MButton
          v-for="skill in warningSkills"
          :key="skill.key"
          :disabled="submitting"
          :title="skill.description"
          :data-testid="`story-trial-skill-${skill.key}`"
          class="border-sky-300/60"
          @click="useSkill(skill)"
        >
          {{ skill.name }}
          <span v-if="mpCost(skill)" class="text-xs text-ink-300"> −{{ mpCost(skill) }} MP</span>
          <span v-if="interruptsStrike(skill)" class="block text-xs text-sky-200">{{ t('storyDungeon.trial.interrupt') }}</span>
        </MButton>
      </div>
    </div>
    <dl class="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
      <div><dt class="text-xs text-ink-300">HP</dt><dd data-testid="story-trial-hp">{{ trial.hp }} / {{ trial.hpMax }}</dd></div>
      <div>
        <dt class="text-xs text-ink-300">MP</dt>
        <dd data-testid="story-trial-mp">{{ trial.mp }} / {{ trial.mpMax }}</dd>
        <dd
          v-if="fighting && mechanic === 'ROOT_DRAIN' && !telegraph && trial.minReserveMp !== undefined"
          class="text-xs text-ink-300"
          data-testid="story-trial-reserve-mp"
        >
          {{ t('storyDungeon.trial.reserveMp', { mp: trial.minReserveMp }) }}
        </dd>
      </div>
      <div><dt class="text-xs text-ink-300">{{ t('storyDungeon.trial.turns') }}</dt><dd data-testid="story-trial-turns">{{ trial.turns }}</dd></div>
      <div><dt class="text-xs text-ink-300">{{ t('storyDungeon.trial.pills') }}</dt><dd>{{ trial.pillsUsed }}</dd></div>
    </dl>

    <p v-if="fighting && trial.counterReady" role="status" data-testid="story-trial-counter" class="text-sm text-emerald-200">
      {{ t('storyDungeon.trial.counter') }}
    </p>
    <p v-if="encounter.status === 'WON'" role="status" data-testid="story-trial-result" class="text-sm text-emerald-200">
      {{ t(mechanic === 'SHADOW_STRIKE' ? 'storyDungeon.trial.victory' : 'storyDungeon.trial.victoryRecorded') }}
    </p>
    <p
      v-else-if="encounter.status === 'LOST' || encounter.status === 'ABANDONED'"
      role="status"
      data-testid="story-trial-result"
      class="text-sm text-rose-200"
    >
      {{
        t(encounter.status === 'ABANDONED' ? 'storyDungeon.trial.abandoned'
          : mechanic === 'SHADOW_STRIKE' ? 'storyDungeon.trial.defeat' : 'storyDungeon.trial.defeatRetry')
      }}
    </p>

    <CombatEncounterDetails :encounter="encounter" />

    <div v-if="fighting" class="space-y-2" :aria-busy="submitting">
      <p v-if="actionError" role="alert" class="text-sm text-rose-200" data-testid="story-trial-error">
        {{ t(`storyDungeon.trialErrors.${actionError}`, t('dungeon.errors.UNKNOWN')) }}
      </p>
      <div v-if="skillCostsError" class="flex flex-wrap items-center gap-2">
        <p role="alert" class="text-xs text-rose-200">{{ t('storyDungeon.trial.skillCostsUnavailable') }}</p>
        <MButton :disabled="submitting" @click="loadSkillCosts">{{ t('common.retry') }}</MButton>
      </div>
      <div class="flex flex-wrap gap-2">
        <MButton
          v-for="skill in otherSkills"
          :key="skill.key"
          :disabled="submitting || trial.mp < mpCost(skill)"
          :title="skill.description"
          :data-testid="`story-trial-skill-${skill.key}`"
          :class="{ 'border-sky-300/60': interruptsStrike(skill) }"
          @click="useSkill(skill)"
        >
          {{ skill.name }}
          <span v-if="mpCost(skill)" class="text-xs text-ink-300"> −{{ mpCost(skill) }} MP</span>
          <span v-if="interruptsStrike(skill)" class="block text-xs text-sky-200">{{ t('storyDungeon.trial.interrupt') }}</span>
          <span v-if="interruptsStrike(skill)" class="block text-xs text-sky-200">{{ t('storyDungeon.trial.interrupt') }}</span>
        </MButton>
      </div>
      <p v-if="submitting" role="status" class="text-xs text-ink-300">{{ t('common.loading') }}</p>
      <p v-else-if="inventoryLoading" role="status" class="text-xs text-ink-300">{{ t('storyDungeon.trial.loadingPills') }}</p>
      <div v-else-if="inventoryError" class="flex flex-wrap items-center gap-2">
        <p role="alert" class="text-xs text-rose-200">{{ t('inventory.loadFailToast') }}</p>
        <MButton @click="loadPills">{{ t('common.retry') }}</MButton>
      </div>
      <div v-else class="flex flex-wrap gap-2">
        <MButton
          v-for="pill in pills"
          :key="pill.id"
          :disabled="submitting || !needsPill(pill)"
          :title="needsPill(pill) ? pill.item.description : t('storyDungeon.trialErrors.PILL_NOT_NEEDED')"
          :data-testid="`story-trial-pill-${pill.itemKey}`"
          @click="submit({ itemKey: pill.itemKey })"
        >
          {{ pill.item.name }} ×{{ pill.qty }}
          <span v-if="pill.item.effect?.hp" class="text-xs text-emerald-200"> +{{ pill.item.effect.hp }} HP</span>
          <span v-if="pill.item.effect?.mp" class="text-xs text-sky-200"> +{{ pill.item.effect.mp }} MP</span>
        </MButton>
      </div>
    </div>
  </div>
</template>
