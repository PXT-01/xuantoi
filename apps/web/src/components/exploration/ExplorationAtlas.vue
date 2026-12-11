<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { EXPLORATION_MAPS, EXPLORATION_ROADS, explorationRoute, storyMapLockMessage } from '@/lib/explorationWorld';
import type { Point } from '@/lib/explorationMovement';
import { useStoryDungeonStore } from '@/stores/storyDungeon';

const props = defineProps<{ current: string; destination: string | null }>();
const emit = defineEmits<{ close: []; follow: [key: string] }>();
const { t } = useI18n();
const dungeons = useStoryDungeonStore();
const dialog = ref<HTMLDialogElement>();
const selected = ref(props.destination ?? props.current);
const routes = computed(() => explorationRoute(props.current, selected.value));
const selectedMap = computed(() => EXPLORATION_MAPS.find((area) => area.key === selected.value));
const trial = computed(() => selectedMap.value?.dungeonKey ? dungeons.findDungeon(selectedMap.value.dungeonKey) : undefined);
const routeName = computed(() => [props.current, ...routes.value.map((road) => road.to.key)].map(areaName).join(' → '));

function roadKey(from: string, to: string): string {
  return [from, to].sort().join('/');
}

const roads = [...new Map(EXPLORATION_ROADS.map((road) => [roadKey(road.from.key, road.to.key), road])).entries()];
const highlightedRoads = computed(() => new Set(routes.value.map((road) => roadKey(road.from.key, road.to.key))));

function areaName(key: string): string {
  return t('exploration.areas.' + key);
}

function pointStyle({ x, y }: Point) {
  return { left: `${x}%`, top: `${y}%` };
}

function roadStyle(from: Point, to: Point) {
  const dx = to.x - from.x;
  const dy = (to.y - from.y) * 2 / 3; // The atlas has a 3:2 aspect ratio.
  return {
    ...pointStyle(from),
    width: `${Math.hypot(dx, dy)}%`,
    transform: `rotate(${Math.atan2(dy, dx)}rad)`,
  };
}

function close(): void {
  dialog.value?.close();
}

function follow(): void {
  if (!routes.value.length) return;
  emit('follow', selected.value);
  close();
}

onMounted(() => dialog.value?.showModal());
</script>

<template>
  <dialog ref="dialog" class="xt-atlas" aria-labelledby="atlas-title" data-testid="exploration-atlas" @close="emit('close')">
    <header class="atlas-heading">
      <h2 id="atlas-title">{{ t('exploration.atlas.title') }}</h2>
      <button class="atlas-button" type="button" autofocus @click="close">{{ t('common.close') }}</button>
    </header>
    <div class="atlas-chart" :aria-label="t('exploration.atlas.title')" role="group">
      <span
        v-for="[key, road] in roads"
        :key="key"
        class="atlas-road"
        :class="{ 'atlas-road--active': highlightedRoads.has(key) }"
        :style="roadStyle(road.from.atlasPosition, road.to.atlasPosition)"
        aria-hidden="true"
      />
      <button
        v-for="map in EXPLORATION_MAPS"
        :key="map.key"
        class="atlas-stop"
        :style="pointStyle(map.atlasPosition)"
        type="button"
        :aria-label="areaName(map.key)"
        :aria-current="map.key === current ? 'location' : undefined"
        :aria-pressed="map.key === selected"
        :data-testid="'atlas-stop-' + map.key"
        @click="selected = map.key"
      >
        <span class="atlas-dot" aria-hidden="true" />
        <span class="atlas-stop-name" aria-hidden="true">{{ areaName(map.key) }}</span>
      </button>
    </div>
    <div class="atlas-controls">
      <label class="atlas-choice">
        {{ t('exploration.atlas.destination') }}
        <select v-model="selected" data-testid="atlas-destination">
          <option v-for="map in EXPLORATION_MAPS" :key="map.key" :value="map.key">{{ areaName(map.key) }}</option>
        </select>
      </label>
      <button class="atlas-button atlas-button--follow" type="button" :disabled="!routes.length" data-testid="atlas-follow" @click="follow">
        {{ t('exploration.atlas.follow') }}
      </button>
      <p class="atlas-route" role="status" data-testid="atlas-route">
        {{ routes.length ? routeName : t('exploration.atlas.current', { area: areaName(current) }) }}
      </p>
      <p v-if="trial?.status === 'locked'" class="atlas-trial" data-testid="atlas-trial-locked">
        {{ t(storyMapLockMessage(selectedMap?.dungeonKey)) }}
        <RouterLink :to="{ path: '/quests', query: { focus: trial.requiredQuestKey } }">{{ t('exploration.storyMap.journal') }}</RouterLink>
      </p>
      <div v-else-if="selectedMap?.dungeonKey && dungeons.lastError" class="atlas-trial atlas-error">
        <p role="alert">{{ t('exploration.atlas.statusUnavailable') }}</p>
        <button class="atlas-button" type="button" :disabled="dungeons.loading" @click="dungeons.load()">{{ t('common.retry') }}</button>
      </div>
      <p v-else-if="selectedMap?.dungeonKey && dungeons.loading" class="atlas-trial" role="status">{{ t('common.loading') }}</p>
    </div>
  </dialog>
</template>

<style scoped>
.xt-atlas {
  position: fixed;
  inset: 0;
  width: min(47rem, calc(100% - 1rem), max(30rem, calc((94dvh - 15rem) * 1.5)));
  max-height: min(94dvh, 54rem);
  margin: auto;
  padding: clamp(0.65rem, 2vw, 1rem);
  overflow-y: auto;
  overscroll-behavior: contain;
  border: 1px solid #8c7950;
  border-radius: 0.65rem;
  background: #182720;
  color: #f3e3bd;
}
.xt-atlas::backdrop { background: #080e0bd9; }
.atlas-heading { display: flex; align-items: center; justify-content: space-between; gap: 0.6rem; margin-bottom: 0.55rem; }
.atlas-heading h2 { font: 700 clamp(1.25rem, 4vw, 1.75rem)/1.15 var(--xt-font-display, Georgia, serif); }
.atlas-button, .atlas-choice select {
  min-height: 2.75rem;
  padding: 0.3rem 0.7rem;
  border: 1px solid #a89162;
  border-radius: 0.35rem;
  background: #223830;
  color: #fff0cb;
}
.atlas-button:disabled { opacity: 0.55; }
.atlas-button--follow:not(:disabled) { background: #e6c982; color: #182720; font-weight: 700; }
.atlas-chart {
  position: relative;
  isolation: isolate;
  aspect-ratio: 3 / 2;
  overflow: clip;
  border: 1px solid #a89162;
  border-radius: 0.35rem;
  background:
    radial-gradient(ellipse at 26% 59%, #4868657d, transparent 46%),
    radial-gradient(ellipse at 64% 37%, #5f574169, transparent 55%),
    repeating-linear-gradient(0deg, #a9946024 0 1px, transparent 1px 1.5rem),
    repeating-linear-gradient(90deg, #a9946024 0 1px, transparent 1px 1.5rem),
    #182d32;
}
.atlas-road {
  position: absolute;
  height: 0;
  border-top: 2px dashed #ae9e72;
  transform-origin: left;
  pointer-events: none;
}
.atlas-road--active { z-index: 1; border-top: 3px solid #ffde87; filter: drop-shadow(0 1px 1px #38250e); }
.atlas-stop {
  position: absolute;
  z-index: 2;
  display: grid;
  place-items: center;
  min-width: 44px;
  min-height: 44px;
  transform: translate(-50%, -50%);
}
.atlas-dot {
  width: 0.78rem;
  height: 0.78rem;
  border: 2px solid #ffeac4;
  border-radius: 50%;
  background: #483926;
  box-shadow: 0 0 0 2px #292217;
}
.atlas-stop[aria-current] .atlas-dot { background: #b8eed0; box-shadow: 0 0 0 3px #244b3d; }
.atlas-stop[aria-pressed='true'] { z-index: 3; }
.atlas-stop[aria-pressed='true'] .atlas-dot { outline: 2px solid #ffe29a; outline-offset: 3px; }
.atlas-stop-name {
  position: absolute;
  top: calc(50% + 0.75rem);
  left: 50%;
  width: max-content;
  max-width: 7.5rem;
  padding: 0.12rem 0.3rem;
  transform: translateX(-50%);
  border-radius: 0.25rem;
  background: #1b261ef5;
  color: #fff0cb;
  font-size: 0.78rem;
  line-height: 1.2;
}
.atlas-controls { display: grid; grid-template-columns: 1fr auto; gap: 0.5rem; align-items: end; margin-top: 0.55rem; }
.atlas-choice { display: grid; min-width: 0; gap: 0.25rem; font-size: 0.84rem; }
.atlas-choice select { width: 100%; min-width: 0; }
.atlas-route, .atlas-trial { grid-column: 1 / -1; font-size: 0.84rem; }
.atlas-route { color: #dbeddf; }
.atlas-trial { color: #f4d99d; }
.atlas-trial a { color: #b8eed0; text-decoration: underline; }
.atlas-error { display: flex; flex-wrap: wrap; align-items: center; gap: 0.45rem; }
.atlas-stop:focus-visible, .atlas-button:focus-visible, .atlas-choice select:focus-visible { outline: 2px solid #d5f6db; outline-offset: 2px; }
@media (max-width: 600px) {
  .atlas-stop:not([aria-current], [aria-pressed='true']) .atlas-stop-name { display: none; }
  .atlas-stop-name { max-width: 5.5rem; font-size: 0.7rem; }
}
</style>
