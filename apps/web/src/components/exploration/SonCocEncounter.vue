<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { activeSkillsForSect, dungeonByKey, SKILL_BASIC_ATTACK, STAMINA_PER_ACTION, TALENTS } from '@xuantoi/shared';
import {
  abandonEncounter, getActiveEncounter, getLatestEncounter, performAction, startEncounter,
  type EncounterView,
} from '@/api/combat';
import { extractApiErrorCodeOrDefault } from '@/lib/apiError';
import type { WorldEffect } from '@/lib/worldArt';
import { SON_COC_DUNGEON } from '@/lib/explorationWorld';
import { useGameStore } from '@/stores/game';
import { useTalentsStore } from '@/stores/talents';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{
  close: [];
  state: [encounter: EncounterView | null];
  resume: [];
  impact: [monsterReplied: boolean, effect: WorldEffect];
}>();
const { t, te } = useI18n();
const game = useGameStore();
const talents = useTalentsStore();
const dungeonKey = SON_COC_DUNGEON.query.dungeon;
const dungeon = dungeonByKey(dungeonKey)!;
const encounter = ref<EncounterView | null>(null);
const heading = ref<HTMLHeadingElement | null>(null);
const busy = ref(false);
const synced = ref(false);
const otherFight = ref<EncounterView | null>(null);
const error = ref('');
const confirmRetreat = ref(false);
const active = computed(() => encounter.value?.status === 'ACTIVE');
const player = computed(() => game.character);
const skills = computed(() => activeSkillsForSect(player.value?.sectKey ?? null));
const activeTalents = computed(() => TALENTS.filter((talent) => talent.type === 'active' && talents.isLearned(talent.key)));
const stamina = computed(() => player.value?.stamina ?? 0);
const canStart = computed(() => !busy.value && synced.value && !otherFight.value &&
  stamina.value >= dungeon.staminaEntry);
const canAttack = computed(() => active.value && !busy.value && synced.value &&
  stamina.value >= STAMINA_PER_ACTION);
const title = computed(() => active.value
  ? t('exploration.combat.wave', { current: (encounter.value?.monsterIndex ?? 0) + 1, total: dungeon.monsters.length })
  : t('exploration.combat.' + (encounter.value?.status ?? 'ready')));

function setEncounter(value: EncounterView | null): void {
  encounter.value = value;
  emit('state', value);
}

async function readState(): Promise<void> {
  synced.value = false;
  const [current, latest] = await Promise.all([
    getActiveEncounter(),
    getLatestEncounter(dungeonKey),
    game.fetchState(),
  ]);
  otherFight.value = current && current.dungeon.key !== dungeonKey ? current : null;
  setEncounter(current?.dungeon.key === dungeonKey ? current : latest);
  synced.value = true;
}

async function refresh(resume = false): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    await readState();
    if (resume && active.value) emit('resume');
  } catch {
    error.value = t('exploration.combat.loadError');
  } finally {
    busy.value = false;
  }
}

async function submit(action: () => Promise<EncounterView>, effect?: WorldEffect): Promise<void> {
  if (busy.value || !synced.value) return;
  busy.value = true;
  error.value = '';
  confirmRetreat.value = false;
  const revision = encounter.value?.revision ?? 0;
  try {
    const next = await action();
    setEncounter(next);
    if (effect && (next.revision ?? 0) > revision) {
      const additions = next.log.slice(-((next.revision ?? 0) - revision));
      emit('impact', additions.some(({ side }) => side === 'monster'), effect);
    }
    await Promise.all([game.fetchState(), talents.fetchState().catch(() => null)]);
  } catch (cause) {
    const code = extractApiErrorCodeOrDefault(cause, 'UNKNOWN');
    const key = 'dungeon.errors.' + code;
    error.value = t(te(key) ? key : 'dungeon.errors.UNKNOWN');
    try {
      await readState();
    } catch {
      error.value = t('exploration.combat.loadError');
    }
  } finally {
    busy.value = false;
  }
}

function start(): void {
  if (canStart.value && !active.value) void submit(() => startEncounter(dungeonKey));
}

function attack(key: string): void {
  const current = encounter.value;
  if (!current || !canAttack.value || confirmRetreat.value) return;
  const skillKey = key === SKILL_BASIC_ATTACK.key ? undefined : key;
  const skill = skills.value.find((entry) => entry.key === key);
  const elements = { kim: 'blade', hoa: 'fire', thuy: 'water', moc: 'wood', tho: 'earth' } as const;
  const effect = skill?.selfHealRatio ? 'heal' : /^loi_|_loi_/.test(key) ? 'lightning' : skill?.element ? elements[skill.element] : 'blade';
  void submit(() => performAction(current.id, { skillKey, expectedRevision: current.revision }), effect);
}

function hotkey(event: KeyboardEvent): void {
  if (!props.open || !active.value || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  if (!/^[1-4]$/.test(event.key)) return;
  const skill = skills.value[Number(event.key) - 1];
  if (!skill) return;
  event.preventDefault();
  attack(skill.key);
}

function retreat(): void {
  const current = encounter.value;
  if (current && confirmRetreat.value) void submit(() => abandonEncounter(current.id));
}

watch(() => props.open, async (open) => {
  if (!open) {
    confirmRetreat.value = false;
    return;
  }
  await nextTick();
  heading.value?.focus({ preventScroll: true });
});
onMounted(() => {
  void refresh(true);
  void talents.fetchState().catch(() => null);
});
</script>

<template>
  <section class="cave-combat" aria-labelledby="cave-combat-title" :aria-busy="busy" data-testid="cave-combat" @keydown="hotkey">
    <header class="cave-combat-header">
      <h2 id="cave-combat-title" ref="heading" tabindex="-1" aria-live="polite" data-testid="cave-combat-title">{{ title }}</h2>
      <button type="button" :disabled="busy" data-testid="cave-combat-close" @click="emit('close')">
        {{ t(active ? 'exploration.combat.leave' : 'common.close') }}
      </button>
    </header>
    <div v-if="player" class="cave-combat-vitals">
      <span>HP <b data-testid="cave-player-hp">{{ player.hp }}/{{ player.hpMax }}</b></span>
      <span>MP <b data-testid="cave-player-mp">{{ player.mp }}/{{ player.mpMax }}</b></span>
      <span>{{ t('exploration.combat.stamina') }} <b>{{ player.stamina }}/{{ player.staminaMax }}</b></span>
    </div>
    <p v-if="busy" role="status">{{ t('exploration.combat.syncing') }}</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <button v-if="!synced && !busy" type="button" @click="refresh()">{{ t('exploration.combat.refresh') }}</button>
    <template v-if="synced">
      <template v-if="active && encounter?.monster">
        <div class="cave-combat-enemy">
          <span>{{ encounter.monster.name }} · {{ encounter.monsterHp }}/{{ encounter.monster.hp }} HP</span>
          <progress :value="encounter.monsterHp" :max="encounter.monster.hp" :aria-label="encounter.monster.name + ' HP'" />
        </div>
        <p>{{ t(stamina < STAMINA_PER_ACTION ? 'dungeon.errors.STAMINA_LOW' : 'exploration.combat.turnCost', { cost: STAMINA_PER_ACTION }) }}</p>
        <div v-if="confirmRetreat" class="cave-combat-actions">
          <p>{{ t('exploration.combat.retreatNote') }}</p>
          <button type="button" :disabled="busy" @click="retreat()">{{ t('exploration.combat.confirmRetreat') }}</button>
          <button type="button" @click="confirmRetreat = false">{{ t('common.cancel') }}</button>
        </div>
        <div v-else class="cave-combat-actions">
          <button
            v-for="(skill, index) in skills.slice(0, 4)"
            :key="skill.key"
            type="button"
            :disabled="!canAttack"
            :data-testid="'cave-skill-' + skill.key"
            :aria-keyshortcuts="String(index + 1)"
            @click="attack(skill.key)"
          ><kbd aria-hidden="true">{{ index + 1 }}</kbd> {{ skill.name }}</button>
        </div>
        <template v-if="!confirmRetreat">
          <details v-if="skills.length > 4 || activeTalents.length">
            <summary>{{ t('exploration.combat.moreSkills') }}</summary>
            <div class="cave-combat-actions cave-combat-more">
              <button
                v-for="skill in skills.slice(4)"
                :key="skill.key"
                type="button"
                :disabled="!canAttack"
                @click="attack(skill.key)"
              >{{ skill.name }}</button>
              <button
                v-for="talent in activeTalents"
                :key="talent.key"
                type="button"
                :disabled="!canAttack || talents.cooldownOf(talent.key) > 0"
                @click="attack(talent.key)"
              >{{ talent.name }}<template v-if="talents.cooldownOf(talent.key) > 0"> · {{ t('dungeon.talents.cooldownLabel', { turns: talents.cooldownOf(talent.key) }) }}</template></button>
            </div>
          </details>
          <button class="cave-combat-retreat" type="button" :disabled="busy" @click="confirmRetreat = true">{{ t('exploration.combat.retreat') }}</button>
        </template>
      </template>
      <template v-else-if="otherFight">
        <p>{{ t('exploration.combat.otherFight') }}</p>
        <RouterLink
          :to="otherFight.trial ? { path: '/story-dungeons', query: { dungeon: otherFight.dungeon.key } } : SON_COC_DUNGEON"
        >{{ t('exploration.combat.findFight') }}</RouterLink>
      </template>
      <template v-else>
        <p v-if="encounter?.status === 'WON'">
          {{ t('exploration.combat.report') }} <RouterLink to="/quests">{{ t('shell.nav.quests') }}</RouterLink>
        </p>
        <p v-if="encounter?.status === 'LOST'">{{ t('exploration.combat.recover') }} <RouterLink to="/inventory">{{ t('shell.nav.inventory') }}</RouterLink></p>
        <p v-if="stamina < dungeon.staminaEntry">{{ t('dungeon.errors.STAMINA_LOW') }}</p>
        <p v-if="encounter?.reward && encounter.status === 'WON'" data-testid="cave-reward">
          {{ t('exploration.combat.payout', encounter.reward) }}
          <span v-for="(item, index) in encounter.reward.loot" :key="item.itemKey + '.' + index"> · {{ item.itemName }} ×{{ item.qty }}</span>
        </p>
        <div class="cave-combat-actions">
          <button type="button" :disabled="!canStart" data-testid="cave-combat-start" @click="start()">
            {{ t(encounter ? 'exploration.combat.retry' : 'exploration.combat.start', { cost: dungeon.staminaEntry }) }}
          </button>
        </div>
      </template>
    </template>
    <details v-if="encounter?.log.length" class="cave-combat-log">
      <summary>{{ t('exploration.combat.log') }}</summary>
      <ol>
        <li v-for="(line, index) in encounter.log" :key="index" :class="'cave-log-' + line.side">{{ line.text }}</li>
      </ol>
    </details>
    <p v-if="encounter?.log.length" class="cave-combat-last" aria-live="polite">{{ encounter.log.at(-1)?.text }}</p>
  </section>
</template>

<style scoped>
.cave-combat { display: grid; gap: 0.55rem; text-align: start; min-width: 0; }
.cave-combat-header, .cave-combat-actions, .cave-combat-vitals { display: flex; flex-wrap: wrap; gap: 0.45rem 0.75rem; align-items: center; }
.cave-combat-header { justify-content: space-between; }
.cave-combat h2 { color: #fae0a5; font-weight: 700; font-size: 1.1rem; }
.cave-combat p, .cave-combat-log { color: #c9d7d1; margin: 0; }
.cave-combat a { color: #a7ebce; text-decoration: underline; }
.cave-combat button { min-height: 44px; border: 1px solid #a79764; background: #222e2b; border-radius: 0.35rem; padding: 0.35rem 0.65rem; color: #fff0bc; }
.cave-combat button:hover:not(:disabled) { background: #35443a; }
.cave-combat button:disabled { opacity: 0.55; }
.cave-combat-vitals { color: #d4dcd8; font-variant-numeric: tabular-nums; }
.cave-combat-enemy { display: grid; gap: 0.25rem; color: #ffddce; }
.cave-combat progress { height: 0.65rem; width: min(100%, 23rem); accent-color: #e98472; }
.cave-combat-more { margin-block-start: 0.4rem; }
.cave-combat-retreat { justify-self: start; }
.cave-combat summary { cursor: pointer; color: #d8e4df; }
.cave-combat [role="alert"], .cave-log-monster { color: #ffb7a3; }
.cave-combat-log ol { max-height: 9rem; overflow: auto; padding-inline-start: 1.5rem; }
.cave-combat-last { padding-inline-start: 0.6rem; border-inline-start: 2px solid #a79764; }
</style>
