<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { HAU_SON_SEARCH_COSTS, type CoopArenaView, type MyPartyDungeonRoomResponse } from '@xuantoi/shared';
import type { EncounterView } from '@/api/combat';
import { gatherNode, gatheredNodes } from '@/api/worldGather';
import AppShell from '@/components/shell/AppShell.vue';
import NpcDialogueModal from '@/components/NpcDialogueModal.vue';
import StoryDialogueModal from '@/components/StoryDialogueModal.vue';
import ExpeditionCampPanel from '@/components/exploration/ExpeditionCampPanel.vue';
import CoopArenaPanel from '@/components/exploration/CoopArenaPanel.vue';
import ExplorationAtlas from '@/components/exploration/ExplorationAtlas.vue';
import PhaserWorld from '@/components/exploration/PhaserWorld.vue';
import HomesteadMapPanel from '@/components/exploration/HomesteadMapPanel.vue';
import SectHallPanel from '@/components/exploration/SectHallPanel.vue';
import SonCocEncounter from '@/components/exploration/SonCocEncounter.vue';
import StoryMapPanel from '@/components/exploration/StoryMapPanel.vue';
import { extractApiErrorCode } from '@/lib/apiError';
import {
  distanceBetween, findWalkingPath, isWalkable, movePlayer,
  WORLD_HEIGHT, WORLD_WIDTH, type Point,
} from '@/lib/explorationMovement';
import {
  EXPLORATION_MAPS, HOA_THIEN, INTERACTION_RANGE, PARTY_FIELD, SON_COC_CAVE, SON_COC_ENEMY_SPRITES,
  explorationMapByPath, explorationRoute, storyMapLockMessage, type Landmark,
} from '@/lib/explorationWorld';
import { actorArt, mapArt, worldViewport, type Facing, type WorldEffect } from '@/lib/worldArt';
import type { WorldSceneOptions, WorldSnapshot } from '@/lib/worldScene';
import { useGameStore } from '@/stores/game';
import { useAuthStore } from '@/stores/auth';
import { useNpcStore } from '@/stores/npc';
import { useStoryDialogueStore } from '@/stores/storyDialogue';
import { useStoryDungeonStore } from '@/stores/storyDungeon';
import { useToastStore } from '@/stores/toast';

type Direction = Facing;

const PartyDungeonPanel = defineAsyncComponent(() => import('@/components/PartyDungeonPanel.vue'));

const movementKeys: Readonly<Record<string, Direction>> = {
  w: 'up', ArrowUp: 'up', a: 'left', ArrowLeft: 'left',
  s: 'down', ArrowDown: 'down', d: 'right', ArrowRight: 'right',
};
const controls: { direction: Direction; icon: string }[] = [
  { direction: 'up', icon: '↑' }, { direction: 'left', icon: '←' },
  { direction: 'down', icon: '↓' }, { direction: 'right', icon: '→' },
];
const speed = 265;
const { t } = useI18n();
const router = useRouter();
const route = useRoute();
const game = useGameStore();
const auth = useAuthStore();
const storyDialogue = useStoryDialogueStore();
const npcStore = useNpcStore();
const storyDungeons = useStoryDungeonStore();
const toast = useToastStore();
const area = computed(() => EXPLORATION_MAPS.find((entry) => entry.key === route.params.area) ?? HOA_THIEN);
const scene = ref<HTMLElement | null>(null);
const board = ref<HTMLElement | null>(null);
const people = ref<HTMLDetailsElement | null>(null);
const atlasOpen = ref(false);
const serviceDialog = ref<HTMLDialogElement | null>(null);
const position = ref<Point>({ ...area.value.walkable.spawn });
const destination = ref<Point | null>(null);
const tracked = ref<Landmark | null>(null);
const conversation = ref<Landmark | null>(null);
const questDialogue = ref(false);
const moving = ref(false);
const facing = ref<Facing>('down');
const running = ref(false);
const overview = ref<boolean | null>(null);
const worldReady = ref(false);
const worldPainted = ref(false);
const worldError = ref(false);
const reducedMotion = ref(true);
const collected = ref<string[]>([]);
const gathering = ref(false);
const screen = ref({ width: 900, height: 600 });
let sceneResize: ResizeObserver | undefined;
const profileError = ref<'missing' | 'unavailable' | null>(null);
const loadingProfile = ref(false);
const caveEncounter = ref<EncounterView | null>(null);
const arenaView = ref<CoopArenaView | null>(null);
const fieldView = ref<MyPartyDungeonRoomResponse | null>(null);
const arenaFormation = [{ x: 753, y: 527 }, { x: 656, y: 582 }, { x: 474, y: 582 }, { x: 406, y: 530 }, { x: 565, y: 529 }];
const battleFeedback = ref({ sequence: 0, monsterReplied: false, playerAttacked: false, effect: 'blade' as WorldEffect });

const nearby = computed(() => {
  if (tracked.value && distanceBetween(position.value, tracked.value.point) <= INTERACTION_RANGE) {
    return tracked.value;
  }
  let closest: Landmark | undefined;
  let limit = INTERACTION_RANGE;
  for (const landmark of area.value.landmarks) {
    if (landmark.kind === 'gather' && collected.value.includes(landmark.key)) continue;
    const distance = distanceBetween(position.value, landmark.point);
    if (distance > limit) continue;
    closest = landmark;
    limit = distance;
  }
  return closest;
});
const storyteller = computed(() => conversation.value?.kind === 'story' ? conversation.value : null);
const serviceResident = computed(() => conversation.value?.kind === 'service' ? conversation.value : null);
const storySpot = computed(() => conversation.value?.kind === 'story-map' ? conversation.value : null);
const homesteadSpot = computed(() => conversation.value?.kind === 'homestead' ? conversation.value : null);
const sectHallSpot = computed(() => conversation.value?.kind === 'sect-hall' ? conversation.value : null);
const expeditionSpot = computed(() => conversation.value?.kind === 'expedition' ? conversation.value : null);
const arenaSpot = computed(() => conversation.value?.kind === 'coop-arena' ? conversation.value : null);
const fieldSpot = computed(() => conversation.value?.kind === 'party-field' ? conversation.value : null);
const isPartyField = computed(() => area.value === PARTY_FIELD);
const arenaRunning = computed(() => arenaView.value?.run?.status === 'IN_PROGRESS');
const arenaSelf = computed(() => arenaRunning.value && arenaView.value?.arena?.fighters.some((fighter) => fighter.userId === auth.user?.id));
const arenaAllies = computed(() => arenaRunning.value
  ? arenaView.value?.arena?.fighters.filter((fighter) => fighter.userId !== auth.user?.id) ?? [] : []);
const selectedArenaRun = computed(() => typeof route.query.run === 'string' ? route.query.run : undefined);
const isSonCocCave = computed(() => area.value === SON_COC_CAVE);
const panelOpen = computed(() => conversation.value?.kind === 'encounter'
  || Boolean(storySpot.value || homesteadSpot.value || sectHallSpot.value || expeditionSpot.value || arenaSpot.value || fieldSpot.value));
const dialogueOpen = computed(() => Boolean(conversation.value) && !panelOpen.value);
const avatarPosition = computed(() =>
  conversation.value?.kind === 'encounter' ? conversation.value.battlePosition
    : (arenaSelf.value ? arenaSpot.value?.battlePosition : undefined) ?? storySpot.value?.battlePosition ?? position.value,
);
const showingOverview = computed(() => overview.value ?? screen.value.width >= 680);
const view = computed(() => worldViewport(screen.value.width, screen.value.height, avatarPosition.value, showingOverview.value));
const background = computed(() => mapArt(area.value.key));
const worldOptions = computed<WorldSceneOptions>(() => {
  const sprites: WorldSceneOptions['sprites'] = {};
  for (const landmark of area.value.landmarks) {
    if (!('sprite' in landmark) || !landmark.sprite) continue;
    const enemy = landmark.kind === 'encounter' || landmark.kind === 'coop-arena'
      || (landmark.kind === 'story-map' && landmark.action === 'trial');
    const height = landmark.kind === 'gather' ? 36 : enemy ? 84 : 64;
    sprites[landmark.sprite] = { art: actorArt(landmark.sprite, enemy), height };
  }
  if (area.value === SON_COC_CAVE) {
    for (const key of Object.values(SON_COC_ENEMY_SPRITES)) sprites[key] = { art: actorArt(key, true), height: 84 };
  }
  return { area: area.value.key, background: background.value, sprites, walkable: area.value.walkable, reducedMotion: reducedMotion.value };
});
const worldSnapshot = computed<WorldSnapshot>(() => ({
  viewport: view.value,
  player: game.character ? avatarPosition.value : undefined,
  actors: [
    ...area.value.landmarks.flatMap((landmark) => {
      const sprite = landmarkSpriteKey(landmark);
      return sprite ? [{ id: landmark.key, point: landmark.point, sprite,
        roam: landmark.kind === 'encounter' && !panelOpen.value }] : [];
    }),
    ...arenaAllies.value.slice(0, arenaFormation.length).map((fighter, index) => ({
      id: fighter.userId, point: arenaFormation[index], sprite: 'ally',
    })),
  ],
  facing: facing.value,
  moving: moving.value,
  running: running.value,
  battle: battleFeedback.value,
  target: conversation.value?.point,
}));
const caveMonster = computed(() => caveEncounter.value?.status === 'ACTIVE' ? caveEncounter.value.monster : null);
const caveCleared = computed(() => caveEncounter.value?.status === 'WON');
const areaRun = computed(() => storyDungeons.activeRun?.templateKey === area.value.dungeonKey ? storyDungeons.activeRun : null);
const trial = computed(() => areaRun.value?.encounter);
const telegraph = computed(() => trial.value?.status === 'ACTIVE' ? trial.value.trial?.telegraph : null);
const telegraphLabel = computed(() => {
  if (telegraph.value === 'ROOT_DRAIN') {
    const mp = trial.value?.trial?.minReserveMp;
    return mp === undefined ? t('exploration.storyMap.rootWarning') : t('storyDungeon.trial.reserveMp', { mp });
  }
  if (telegraph.value === 'ASSASSIN_STRIKE') return t('storyDungeon.trial.interrupt');
  return null;
});
const prepareSpot = computed(() => area.value.landmarks.find((entry) => entry.kind === 'story-map' && entry.action === 'prepare'));
const lockedGateHint = computed(() => {
  const key = nearby.value?.kind === 'gate' ? nearby.value.dungeonKey : undefined;
  return key && storyDungeons.findDungeon(key)?.status === 'locked' ? storyMapLockMessage(key) : null;
});
const savedPositionKey = computed(() => game.character ? 'xt.exploration.' + area.value.key + '.' + game.character.id : null);
const areaTitle = computed(() => t('exploration.areas.' + area.value.key));
const journey = computed(() => typeof route.query.destination === 'string'
  ? explorationRoute(area.value.key, route.query.destination) : []);
const journeyDestination = computed(() => journey.value.at(-1)?.to.key ?? null);
const journeyGate = computed(() => journey.value[0]?.gate);

const pressedKeys = new Map<string, Direction>();
let touchDirection: Direction | null = null;
let waypoints: Point[] = [];
let frameId = 0;
let frameTime = 0;
let savedAt = 0;
// RouterView keys itself by URL. During teardown the route can already
// point at the next area while this position still belongs to the old one.
let positionStorageKey: string | null = null;

function pointStyle(point: Point) {
  return { left: (point.x - view.value.left) * view.value.zoom + 'px', top: (point.y - view.value.top) * view.value.zoom + 'px' };
}

function miniPosition(point: Point) {
  return { left: point.x / WORLD_WIDTH * 100 + '%', top: point.y / WORLD_HEIGHT * 100 + '%' };
}

function markerVisible(point: Point): boolean {
  const { width, height, left, top, zoom } = view.value;
  const x = (point.x - left) * zoom;
  const y = (point.y - top) * zoom;
  return x >= 15 && x <= width - 15 && y >= 27 && y <= height;
}

function measureScene(): void {
  if (!scene.value?.clientWidth || !scene.value.clientHeight) return;
  screen.value = { width: scene.value.clientWidth, height: scene.value.clientHeight };
}

function worldLoaded(painted: boolean): void {
  worldPainted.value = painted;
  worldReady.value = true;
}

function persistPosition(): void {
  if (!positionStorageKey) return;
  try {
    localStorage.setItem(positionStorageKey, JSON.stringify(position.value));
  } catch {
    // The scene also works in a browser without storage.
  }
}

function restorePosition(key: string | null): void {
  positionStorageKey = key;
  let saved: unknown;
  try {
    saved = key ? JSON.parse(localStorage.getItem(key) ?? 'null') : null;
  } catch {
    saved = null;
  }
  position.value = { ...area.value.walkable.spawn };
  if (saved && typeof saved === 'object' && 'x' in saved && 'y' in saved
      && typeof saved.x === 'number' && typeof saved.y === 'number') {
    const point = { x: saved.x, y: saved.y };
    if (isWalkable(point, area.value.walkable)) position.value = point;
  }
}

watch(area, () => {
  worldReady.value = false;
  worldPainted.value = false;
  worldError.value = false;
});
watch([savedPositionKey, area], ([key]) => {
  persistPosition();
  clearMovement();
  tracked.value = null;
  restorePosition(key);
}, { immediate: true });

function inputVector(directions: Iterable<Direction>): Point {
  const active = new Set(directions);
  const x = Number(active.has('right')) - Number(active.has('left'));
  const y = Number(active.has('down')) - Number(active.has('up'));
  const scale = Math.hypot(x, y) || 1;
  return { x: x / scale, y: y / scale };
}

function applyMovement(delta: Point): boolean {
  const before = position.value;
  const after = movePlayer(before, delta, area.value.walkable);
  if (distanceBetween(before, after) < 0.01) return false;
  const x = after.x - before.x;
  const y = after.y - before.y;
  facing.value = Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : (y < 0 ? 'up' : 'down');
  position.value = after;
  return true;
}

function cancelDestination(): void {
  waypoints = [];
  destination.value = null;
}

function runFrame(now: number): void {
  frameId = 0;
  const budget = Math.min((now - frameTime) / 1000, 0.12) * speed * (running.value ? 1.55 : 1);
  frameTime = now;
  const directions = [...pressedKeys.values()];
  if (touchDirection) directions.push(touchDirection);
  let changed = false;
  if (directions.length > 0) {
    const vector = inputVector(directions);
    changed = applyMovement({ x: vector.x * budget, y: vector.y * budget });
  } else {
    const next = waypoints[0];
    if (next) {
      const distance = distanceBetween(position.value, next);
      if (distance <= 0.3) {
        waypoints.shift();
      } else {
        const step = Math.min(budget, distance) / distance;
        changed = applyMovement({ x: (next.x - position.value.x) * step, y: (next.y - position.value.y) * step });
        if (distanceBetween(position.value, next) <= 0.3) waypoints.shift();
        else if (!changed && budget > 0.1) cancelDestination();
      }
      if (!waypoints.length) cancelDestination();
    }
  }
  moving.value = changed && (directions.length > 0 || waypoints.length > 0);
  if (changed && now - savedAt >= 800) {
    persistPosition();
    savedAt = now;
  }
  if (directions.length > 0 || waypoints.length > 0) frameId = requestAnimationFrame(runFrame);
  else persistPosition();
}

function scheduleMovement(): void {
  if (frameId) return;
  frameTime = performance.now();
  frameId = requestAnimationFrame(runFrame);
}

function moveTo(point: Point): void {
  if (!game.character || conversation.value) return;
  pressedKeys.clear();
  touchDirection = null;
  waypoints = findWalkingPath(position.value, point, area.value.walkable);
  destination.value = waypoints.at(-1) ?? null;
  if (waypoints.length) scheduleMovement();
}

async function interact(landmark = nearby.value): Promise<void> {
  if (!landmark || !game.character || conversation.value || gathering.value
      || distanceBetween(position.value, landmark.point) > INTERACTION_RANGE) return;
  stopMovement();
  if (landmark.kind === 'gather') {
    if (collected.value.includes(landmark.key)) return;
    gathering.value = true;
    try {
      const loot = await gatherNode(landmark.key);
      collected.value = [...collected.value, landmark.key];
      toast.push({ type: 'success', text: t('exploration.gatherSuccess', { qty: loot.qty, item: landmarkName(landmark) }) });
    } catch (error) {
      if (extractApiErrorCode(error) === 'GATHER_ALREADY_COLLECTED') {
        collected.value = [...collected.value, landmark.key];
        toast.push({ type: 'info', text: t('exploration.gatherUsed') });
      } else {
        toast.push({ type: 'error', text: t('exploration.gatherFailed') });
      }
    } finally {
      gathering.value = false;
      tracked.value = null;
    }
    return;
  }
  if (landmark.kind === 'gate') {
    const nextArea = explorationMapByPath(landmark.to);
    await router.push(nextArea && journeyDestination.value && journeyDestination.value !== nextArea.key
      ? { path: landmark.to, query: { destination: journeyDestination.value } }
      : landmark.to);
    scene.value?.focus({ preventScroll: true });
    return;
  }
  conversation.value = landmark;
  if (panelOpen.value) {
    battleFeedback.value = { sequence: 0, monsterReplied: false, playerAttacked: false, effect: 'blade' };
    await nextTick();
    board.value?.scrollIntoView({ block: 'nearest' });
    return;
  }
  if (landmark.kind === 'story') {
    await storyDialogue.open(landmark.npcKey);
  } else {
    await nextTick();
    serviceDialog.value?.showModal();
  }
}

function chooseLandmark(landmark: Landmark): void {
  if (conversation.value) return;
  tracked.value = landmark;
  if (people.value) people.value.open = false;
  if (distanceBetween(position.value, landmark.point) <= INTERACTION_RANGE) {
    void interact(landmark);
  } else {
    scene.value?.focus({ preventScroll: true });
    moveTo(landmark.approach);
  }
}

function openAtlas(): void {
  stopMovement();
  if (people.value) people.value.open = false;
  atlasOpen.value = true;
}

function followJourney(): void {
  const gate = journeyGate.value;
  if (!gate || !game.character || conversation.value) return;
  clearMovement();
  tracked.value = gate;
  scene.value?.focus({ preventScroll: true });
  if (distanceBetween(position.value, gate.point) > INTERACTION_RANGE) moveTo(gate.approach);
}

function selectJourney(key: string): void {
  if (key === journeyDestination.value) void nextTick().then(followJourney);
  else void router.replace({ query: { destination: key } });
}

function cancelJourney(): void {
  const query = { ...route.query };
  delete query.destination;
  void router.replace({ query });
}

function interactionLabel(landmark: Landmark): string {
  const action = {
    gate: 'open', encounter: 'challenge', story: 'talk', service: 'talk', 'story-map': 'challenge',
    homestead: 'workPlot', 'sect-hall': landmark.key === 'sect-daily' ? 'talk' : 'workPlot',
    expedition: landmark.key === 'expedition-party' ? 'talk' : 'workPlot',
    'coop-arena': 'challenge',
    'party-field': landmark.key === 'field-desk' ? 'talk' : 'workPlot',
    gather: landmark.key === 'iron-vein' ? 'mine' : 'harvest',
  }[landmark.kind];
  return t('exploration.' + action, { destination: landmarkName(landmark) });
}

function landmarkName(landmark: Landmark): string {
  if (landmark.kind === 'encounter') {
    if (caveMonster.value) return caveMonster.value.name;
    if (caveCleared.value) return t('exploration.landmarks.cave-arena');
  }
  if (landmark.kind === 'story-map' && areaRun.value?.status !== 'CLEARED') {
    if (landmark.action === 'stream') return t('exploration.storyMap.streamCost', { cost: HAU_SON_SEARCH_COSTS.stream.mp });
    if (landmark.action === 'tracks') return t('exploration.storyMap.tracksCost', { cost: HAU_SON_SEARCH_COSTS.tracks.stamina });
  }
  return t('exploration.landmarks.' + landmark.key);
}

function fieldStationSecured(landmark: Landmark): boolean {
  if (landmark.kind !== 'party-field' || (landmark.station !== 'west' && landmark.station !== 'east')) return false;
  const room = fieldView.value?.room;
  return Boolean((room?.status === 'IN_PROGRESS' || room?.status === 'COMPLETED') && room.field?.[landmark.station]);
}

function landmarkSpriteKey(landmark: Landmark): string | undefined {
  if (landmark.kind === 'gate' || landmark.kind === 'homestead' || !landmark.sprite) return;
  if (landmark.kind === 'gather' && collected.value.includes(landmark.key)) return;
  if (landmark.kind === 'coop-arena' && arenaView.value?.run?.status === 'CLEARED') return;
  if ((landmark.kind === 'encounter' && caveCleared.value)
      || (landmark.kind === 'story-map' && (areaRun.value?.status === 'CLEARED'
        || (area.value.dungeonKey && storyDungeons.findDungeon(area.value.dungeonKey)?.status === 'cleared')))) return;
  const monster = landmark.kind === 'encounter' ? caveMonster.value : null;
  return (monster && SON_COC_ENEMY_SPRITES[monster.key]) || landmark.sprite;
}

function landmarkPortrait(landmark: Landmark): string | undefined {
  const key = landmarkSpriteKey(landmark);
  return key ? actorArt(key, landmark.kind === 'encounter' || landmark.kind === 'coop-arena') : undefined;
}

function resumeCaveEncounter(): void {
  const landmark = area.value.landmarks.find((entry) => entry.kind === 'encounter');
  if (landmark) void interact(landmark);
}

function playBattleFeedback(monsterReplied: boolean, playerAttacked = true, effect: WorldEffect = 'blade'): void {
  battleFeedback.value = { sequence: battleFeedback.value.sequence + 1, monsterReplied, playerAttacked, effect };
}

function playCaveImpact(monsterReplied: boolean, effect: WorldEffect): void {
  playBattleFeedback(monsterReplied, true, effect);
}

function applyArenaView(view: CoopArenaView | null): void {
  if (view?.run?.id === arenaView.value?.run?.id && view?.arena?.last
    && view.arena.revision !== arenaView.value?.arena?.revision) {
    playBattleFeedback(view.arena.last.retaliation > 0, view.arena.last.userId === auth.user?.id && view.arena.last.action === 'STRIKE');
  }
  arenaView.value = view;
}

function guideTo(key: string): void {
  const landmark = area.value.landmarks.find((entry) => entry.key === key);
  if (!landmark) return;
  if (conversation.value) closeConversation();
  chooseLandmark(landmark);
}

async function openQuests(): Promise<void> {
  const resident = storyteller.value;
  if (!resident || storyDialogue.submitting) return;
  questDialogue.value = true;
  storyDialogue.close();
  await npcStore.openDialogue(resident.npcKey, { force: true });
}

function closeConversation(): void {
  conversation.value = null;
  arenaView.value = null;
  questDialogue.value = false;
  storyDialogue.close();
  npcStore.closeDialogue();
  if (serviceDialog.value?.open) serviceDialog.value.close();
  void nextTick(() => {
    if (scene.value?.isConnected) scene.value.focus({ preventScroll: true });
  });
}

function closeStory(): void {
  if (!questDialogue.value && storyteller.value) closeConversation();
}

async function refreshAfterDialogue(): Promise<void> {
  await Promise.allSettled([game.fetchState(), storyDungeons.load()]);
}

async function openService(): Promise<void> {
  const resident = serviceResident.value;
  if (!resident) return;
  closeConversation();
  await router.push(resident.to);
}

function pointAt(event: MouseEvent): void {
  if (!scene.value || !game.character) return;
  const rect = scene.value.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  scene.value.focus({ preventScroll: true });
  tracked.value = null;
  moveTo({
    x: view.value.left + (event.clientX - rect.left) / view.value.zoom,
    y: view.value.top + (event.clientY - rect.top) / view.value.zoom,
  });
}

function keyDown(event: KeyboardEvent): void {
  if (event.target !== scene.value || !game.character || conversation.value || event.altKey || event.ctrlKey || event.metaKey) return;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (key === 'e' || key === 'Enter') {
    event.preventDefault();
    if (!event.repeat) void interact();
    return;
  }
  if (key === 'Shift') {
    running.value = true;
    return;
  }
  const direction = movementKeys[key];
  if (!direction) return;
  event.preventDefault();
  tracked.value = null;
  cancelDestination();
  pressedKeys.set(key, direction);
  scheduleMovement();
}

function keyUp(event: KeyboardEvent): void {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (key === 'Shift') running.value = false;
  if (pressedKeys.delete(key) && event.target === scene.value) event.preventDefault();
}

function beginTouch(direction: Direction, event: PointerEvent): void {
  if (!game.character || conversation.value || !event.isPrimary || event.button !== 0) return;
  tracked.value = null;
  cancelDestination();
  touchDirection = direction;
  const button = event.currentTarget as HTMLButtonElement;
  button.setPointerCapture?.(event.pointerId);
  const vector = inputVector([direction]);
  applyMovement({ x: vector.x * 8, y: vector.y * 8 });
  scheduleMovement();
}

function endTouch(direction: Direction): void {
  if (touchDirection === direction) touchDirection = null;
}

function controlClick(direction: Direction, event: MouseEvent): void {
  if (!game.character || conversation.value || event.detail !== 0) return;
  tracked.value = null;
  cancelDestination();
  const vector = inputVector([direction]);
  applyMovement({ x: vector.x * 34, y: vector.y * 34 });
  persistPosition();
}

function clearMovement(): void {
  if (frameId) cancelAnimationFrame(frameId);
  frameId = 0;
  pressedKeys.clear();
  touchDirection = null;
  running.value = false;
  cancelDestination();
  moving.value = false;
}

function stopMovement(): void {
  clearMovement();
  persistPosition();
}

async function loadProfile(): Promise<void> {
  loadingProfile.value = true;
  profileError.value = null;
  try {
    if (!game.character) await game.fetchState();
    if (game.character) await storyDungeons.load();
  } catch (error) {
    profileError.value = extractApiErrorCode(error) === 'NO_CHARACTER' ? 'missing' : 'unavailable';
  } finally {
    loadingProfile.value = false;
  }
}

onMounted(() => {
  reducedMotion.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    || document.documentElement.dataset.motion === 'off';
  measureScene();
  if (scene.value && typeof ResizeObserver !== 'undefined') {
    sceneResize = new ResizeObserver(measureScene);
    sceneResize.observe(scene.value);
  }
  scene.value?.focus({ preventScroll: true });
  void loadProfile().then(() => {
    if (!scene.value?.isConnected) return;
    if (game.character && area.value.landmarks.some((landmark) => landmark.kind === 'gather')) {
      void gatheredNodes().then((keys) => {
        collected.value = [...new Set([...keys, ...collected.value])];
      }).catch(() => undefined);
    }
    if (journeyGate.value) followJourney();
    else if (typeof route.query.focus === 'string') guideTo(route.query.focus);
    else if (trial.value?.status === 'ACTIVE') {
      const arena = area.value.landmarks.find((entry) => entry.kind === 'story-map' && entry.action === 'trial');
      if (arena) chooseLandmark(arena);
    }
  });
  window.addEventListener('blur', stopMovement);
  window.addEventListener('pagehide', stopMovement);
});
onBeforeUnmount(() => {
  sceneResize?.disconnect();
  stopMovement();
  closeConversation();
  window.removeEventListener('blur', stopMovement);
  window.removeEventListener('pagehide', stopMovement);
});
</script>

<template>
  <AppShell>
    <section class="exploration" data-testid="exploration-view">
      <div class="exploration-heading" :inert="Boolean(conversation)">
        <h1>{{ areaTitle }}</h1>
        <div class="exploration-navigation">
          <button v-if="game.character" class="exploration-atlas-button" type="button" aria-haspopup="dialog"
                  data-testid="exploration-open-atlas" @click="openAtlas">{{ t('exploration.atlas.title') }}</button>
          <details v-if="game.character" ref="people" class="exploration-people" data-testid="exploration-directory">
            <summary>{{ t('exploration.mapDirectory') }}</summary>
            <ul>
              <li v-for="landmark in area.landmarks" :key="landmark.key">
                <button type="button" :data-testid="'exploration-directory-' + landmark.key"
                        :disabled="landmark.kind === 'gather' && collected.includes(landmark.key)"
                        @click="chooseLandmark(landmark)">
                  <img v-if="landmarkPortrait(landmark)" :src="landmarkPortrait(landmark)" alt="" />
                  <span v-else class="exploration-marker-dot" aria-hidden="true" />
                  {{ landmarkName(landmark) }}
                </button>
              </li>
            </ul>
          </details>
          <RouterLink class="exploration-back" to="/home">← {{ t('shell.nav.home') }}</RouterLink>
        </div>
      </div>
      <div v-if="journeyDestination && journeyGate && !conversation" class="exploration-journey" data-testid="exploration-journey">
        <p role="status">{{ t('exploration.atlas.journey', { area: t('exploration.areas.' + journeyDestination) }) }}</p>
        <button type="button" @click="followJourney">{{ t('exploration.approach', { destination: landmarkName(journeyGate) }) }}</button>
        <button type="button" data-testid="exploration-cancel-journey" @click="cancelJourney">{{ t('exploration.atlas.cancel') }}</button>
      </div>
      <div ref="board" class="exploration-board"
           :class="{ 'exploration-board--battle': panelOpen, 'exploration-board--service': homesteadSpot || sectHallSpot || expeditionSpot || arenaSpot || fieldSpot }" :inert="dialogueOpen">
        <div
          ref="scene"
          class="exploration-scene"
          role="group"
          tabindex="0"
          :aria-label="areaTitle"
          aria-describedby="exploration-controls"
          data-testid="exploration-scene"
          :data-player-x="Math.round(position.x)"
          :data-player-y="Math.round(position.y)"
          :data-area="area.key"
          :data-world-ready="worldReady"
          :data-world-art="worldReady ? (worldPainted ? area.key : 'draft') : undefined"
          :data-motion-reduced="reducedMotion"
          :aria-busy="!worldReady && !worldError"
          :inert="panelOpen"
          @click="pointAt"
          @keydown="keyDown"
          @keyup="keyUp"
          @blur="pressedKeys.clear(); running = false"
        >
          <PhaserWorld :key="area.key" :options="worldOptions" :snapshot="worldSnapshot"
                       @ready="worldLoaded" @unavailable="worldError = true" />
          <p v-if="worldError" class="world-render-status" role="alert">{{ t('exploration.worldRenderError') }}</p>
          <p v-else-if="!worldReady" class="world-render-status" role="status">{{ t('common.loading') }}</p>
          <p v-else-if="!worldPainted" class="world-render-status world-render-status--draft">{{ t('exploration.draftArt') }}</p>
          <span v-if="destination" class="exploration-target" :style="pointStyle(destination)" aria-hidden="true" />
          <button
            v-for="landmark in area.landmarks"
            :key="landmark.key"
            class="exploration-marker"
            :class="{
              'exploration-marker--near': nearby?.key === landmark.key,
              'exploration-marker--tracked': tracked?.key === landmark.key,
              'exploration-marker--resident': landmark.kind === 'story' || landmark.kind === 'service'
                || ((landmark.kind === 'sect-hall' || landmark.kind === 'expedition' || landmark.kind === 'party-field') && landmark.sprite),
              'exploration-marker--story': landmark.kind === 'story',
              'exploration-marker--expedition': landmark.kind === 'expedition' || landmark.kind === 'party-field',
              'exploration-marker--secured': fieldStationSecured(landmark),
              'exploration-marker--enemy': landmark.kind === 'encounter' || landmark.kind === 'coop-arena' || (landmark.kind === 'story-map' && landmark.action === 'trial'),
              'exploration-marker--north': landmark.kind === 'gate' && landmark.point.y < 175,
              'exploration-marker--altar': landmark.kind === 'story-map' && landmark.action === 'seed',
              'exploration-marker--plot': landmark.kind === 'homestead',
            }"
            :style="{ ...pointStyle(landmark.point), zIndex: Math.round(landmark.point.y) }"
            type="button"
            :disabled="!game.character || (landmark.kind === 'gather' && collected.includes(landmark.key))"
            :tabindex="markerVisible(landmark.point) ? undefined : -1"
            :aria-label="nearby?.key === landmark.key ? interactionLabel(landmark) : t('exploration.approach', { destination: landmarkName(landmark) })"
            :data-testid="'exploration-landmark-' + landmark.key"
            :data-world-actor="worldReady ? landmarkSpriteKey(landmark) : undefined"
            :data-secured="fieldStationSecured(landmark) || undefined"
            @click.stop="chooseLandmark(landmark)"
          >
            <span
              v-if="storySpot?.action !== 'trial' || trial?.status !== 'ACTIVE' || landmark.key === storySpot.key"
              class="exploration-marker-text"
              :data-telegraph="landmark.kind === 'story-map' && landmark.action === 'trial' ? telegraph : null"
            >{{ (landmark.kind === 'story-map' && landmark.action === 'trial' && telegraphLabel) || landmarkName(landmark) }}</span>
            <span v-if="telegraph && landmark.kind === 'story-map' && landmark.action === 'trial'"
                  class="exploration-strike-ring" :data-telegraph="telegraph" aria-hidden="true" data-testid="story-map-telegraph" />
            <span v-if="landmark.kind === 'coop-arena' && arenaRunning && arenaView?.arena?.heavy"
                  class="exploration-strike-ring" data-telegraph="SHADOW_STRIKE" aria-hidden="true" data-testid="arena-scene-telegraph" />
            <span class="exploration-marker-dot" aria-hidden="true" />
          </button>

          <span v-for="(fighter, index) in arenaAllies.slice(0, arenaFormation.length)" :key="fighter.userId"
                class="exploration-ally" :style="pointStyle(arenaFormation[index])"
                :class="{ 'exploration-ally--down': fighter.hp === 0, 'exploration-ally--turn': fighter.userId === arenaView?.arena?.actorUserId }"
                data-testid="arena-scene-ally" aria-hidden="true" />

          <span v-if="game.character && !nearby && !panelOpen" class="exploration-avatar-name"
                :style="pointStyle(avatarPosition)" aria-hidden="true">{{ game.character.name }}</span>

          <div v-if="game.character" class="world-vitals">
            <div><strong>{{ game.character.name }}</strong><small>{{ game.realmFullName }}</small></div>
            <div class="world-vital">
              <label for="world-hp">HP</label>
              <progress id="world-hp" class="world-hp" :value="game.character.hp" :max="Math.max(1, game.character.hpMax)" />
              <span>{{ game.character.hp }}/{{ game.character.hpMax }}</span>
            </div>
            <div class="world-vital">
              <label for="world-mp">MP</label>
              <progress id="world-mp" class="world-mp" :value="game.character.mp" :max="Math.max(1, game.character.mpMax)" />
              <span>{{ game.character.mp }}/{{ game.character.mpMax }}</span>
            </div>
          </div>

          <button v-if="game.character && !panelOpen" type="button" class="world-minimap"
                  :aria-label="t('exploration.minimap')" :aria-pressed="showingOverview" data-testid="world-minimap"
                  @click.stop="overview = !showingOverview; scene?.focus({ preventScroll: true })">
            <img v-if="background" :src="background" alt="" draggable="false" />
            <span v-for="landmark in area.landmarks" :key="landmark.key" class="world-minimap-marker"
                  :class="{ 'world-minimap-marker--tracked': landmark.key === tracked?.key }"
                  :style="miniPosition(landmark.point)" />
            <span class="world-minimap-player" :style="miniPosition(position)" />
          </button>

        </div>
        <div v-show="!panelOpen" class="exploration-panel">
          <div v-if="!game.character" id="exploration-controls" class="exploration-status" role="status">
            <span v-if="loadingProfile">{{ t('exploration.loading') }}</span>
            <RouterLink v-else-if="profileError === 'missing'" to="/onboarding">{{ t('exploration.createCharacter') }}</RouterLink>
            <button v-else type="button" class="exploration-action" @click="loadProfile">{{ t('exploration.reload') }}</button>
          </div>
          <template v-else>
            <div class="exploration-dpad" :aria-label="t('exploration.directions')" role="group">
              <button
                v-for="control in controls"
                :key="control.direction"
                :class="'exploration-dpad-' + control.direction"
                type="button"
                :aria-label="t('exploration.direction.' + control.direction)"
                :data-testid="'exploration-direction-' + control.direction"
                @pointerdown="beginTouch(control.direction, $event)"
                @pointerup="endTouch(control.direction)"
                @pointercancel="endTouch(control.direction)"
                @lostpointercapture="endTouch(control.direction)"
                @click="controlClick(control.direction, $event)"
              >{{ control.icon }}</button>
            </div>
            <div id="exploration-controls" class="exploration-info">
              <p v-if="tracked && destination">{{ t('exploration.walkingTo', { destination: landmarkName(tracked) }) }}</p>
              <p v-else>{{ t('exploration.controls') }}</p>
              <p v-if="lockedGateHint" class="exploration-lock" data-testid="exploration-gate-lock">{{ t(lockedGateHint) }}</p>
            </div>
            <button
              type="button"
              class="exploration-action"
              :disabled="!nearby || gathering"
              data-testid="exploration-interact"
              @click="interact()"
            >
              {{ nearby ? interactionLabel(nearby) : t('exploration.interact') }}
            </button>
          </template>
        </div>
        <nav v-if="game.character && !panelOpen" class="world-shortcuts" :aria-label="t('exploration.shortcuts')">
          <RouterLink to="/inventory">{{ t('inventory.title') }}</RouterLink>
          <RouterLink to="/equipment">{{ t('shell.nav.equipment') }}</RouterLink>
          <RouterLink to="/quests">{{ t('exploration.questLog') }}</RouterLink>
        </nav>
        <SonCocEncounter
          v-if="isSonCocCave && game.character" v-show="panelOpen"
          class="exploration-battle-panel"
          :open="panelOpen"
          @close="closeConversation()"
          @state="caveEncounter = $event"
          @resume="resumeCaveEncounter()"
          @impact="playCaveImpact"
        />
        <StoryMapPanel
          v-if="storySpot && area.dungeonKey"
          class="exploration-battle-panel"
          :landmark="storySpot"
          :dungeon-key="area.dungeonKey"
          :prepare-key="prepareSpot?.key"
          @close="closeConversation()"
          @guide="guideTo"
          @impact="playBattleFeedback"
        />
        <HomesteadMapPanel v-if="homesteadSpot" class="exploration-battle-panel"
                           :tab="homesteadSpot.tab" @close="closeConversation()" />
        <SectHallPanel v-if="sectHallSpot" class="exploration-battle-panel" :landmark="sectHallSpot"
                       @close="closeConversation()" @guide="guideTo" />
        <ExpeditionCampPanel v-if="expeditionSpot" :key="expeditionSpot.key" class="exploration-battle-panel"
                             :landmark="expeditionSpot" @close="closeConversation()" @guide="guideTo" />
        <CoopArenaPanel v-if="arenaSpot" class="exploration-battle-panel" :run-id="selectedArenaRun"
                        @close="closeConversation()" @state="applyArenaView" />
        <PartyDungeonPanel v-if="isPartyField && game.character" v-show="fieldSpot"
                           class="exploration-battle-panel" field-map :station="fieldSpot?.station"
                           @close="closeConversation()" @guide="guideTo" @state="fieldView = $event" />
      </div>
      <dialog
        ref="serviceDialog"
        class="exploration-conversation"
        aria-labelledby="exploration-speaker"
        data-testid="exploration-conversation"
        @close="serviceResident && closeConversation()"
      >
        <template v-if="serviceResident">
          <img :src="landmarkPortrait(serviceResident)" alt="" />
          <div>
            <h2 id="exploration-speaker">{{ landmarkName(serviceResident) }}</h2>
            <p>{{ t('exploration.conversations.' + serviceResident.key + '.line') }}</p>
            <div class="exploration-conversation-actions">
              <button class="exploration-action" type="button" data-testid="exploration-service" @click="openService()">
                {{ t('exploration.conversations.' + serviceResident.key + '.action') }}
              </button>
              <button class="exploration-back" type="button" @click="closeConversation()">{{ t('common.close') }}</button>
            </div>
          </div>
        </template>
      </dialog>
      <StoryDialogueModal
        :npc-key="questDialogue ? null : storyteller?.npcKey ?? null"
        :npc-name="storyteller ? landmarkName(storyteller) : ''"
        :map-portrait="storyteller ? landmarkPortrait(storyteller) : undefined"
        @close="closeStory"
        @effects-applied="refreshAfterDialogue"
      >
        <template v-if="storyteller?.offersQuests" #actions>
          <button
            class="exploration-back"
            type="button"
            :disabled="storyDialogue.submitting"
            data-testid="exploration-npc-quests"
            @click="openQuests()"
          >{{ t('exploration.npcQuests') }}</button>
        </template>
      </StoryDialogueModal>
      <NpcDialogueModal
        :npc-key="questDialogue ? storyteller?.npcKey ?? null : null"
        :npc-name="storyteller ? landmarkName(storyteller) : ''"
        description=""
        focus-on-open
        @close="closeConversation"
        @quest-accepted="refreshAfterDialogue"
      />
      <ExplorationAtlas v-if="atlasOpen" :current="area.key" :destination="journeyDestination"
                        @close="atlasOpen = false" @follow="selectJourney" />
    </section>
  </AppShell>
</template>

<style scoped>
.exploration {
  container-type: inline-size;
  width: min(100%, 70rem, max(30rem, calc((100svh - 13rem) * 1.5)));
  margin-inline: auto;
  padding-bottom: 1rem;
}

.exploration-heading {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.65rem;
}

.exploration-heading h1 {
  color: #f3e3bd;
  font: 700 clamp(1.6rem, 4vw, 2.4rem)/1.12 var(--xt-font-display, Georgia, serif);
}

.exploration-back { color: #d4e1db; padding: 0.5rem 0.25rem; }

.exploration-navigation { display: flex; flex-wrap: wrap; align-items: center; gap: 0.65rem; }
.exploration-atlas-button, .exploration-journey button {
  min-height: 2.75rem;
  padding: 0.35rem 0.65rem;
  border: 1px solid #837451;
  border-radius: 0.35rem;
  background: #20322b;
  color: #f3e3bd;
}
.exploration-journey {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-block-end: 0.55rem;
  padding: 0.4rem 0.55rem;
  border-inline-start: 3px solid #e6c982;
  background: #172920;
  color: #f3e3bd;
  font-size: 0.85rem;
}
.exploration-journey p { margin-inline-end: auto; }
.exploration-atlas-button:focus-visible, .exploration-journey button:focus-visible { outline: 2px solid #b1ead4; outline-offset: 2px; }
.exploration-people { position: relative; color: #f3e3bd; }
.exploration-people summary {
  padding: 0.5rem 0.65rem;
  border: 1px solid #75664f;
  border-radius: 0.32rem;
  background: #20322b;
  font-size: 0.87rem;
  cursor: pointer;
}
.exploration-people ul {
  position: absolute;
  z-index: 10;
  inset: calc(100% + 0.35rem) auto auto 0;
  width: min(15rem, 70vw);
  max-height: min(56dvh, 24rem);
  overflow: auto;
  padding: 0.3rem;
  background: #162920;
  border: 1px solid #827052;
  border-radius: 0.4rem;
  box-shadow: 0 10px 26px #081110ab;
}
.exploration-people button {
  width: 100%;
  min-height: 42px;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  text-align: left;
  padding: 0.3rem 0.7rem;
  color: #f3e3bd;
}
.exploration-people button:hover { background: #294237; }
.exploration-people img { width: 1.25rem; height: 1.9rem; object-fit: contain; }
.exploration-people .exploration-marker-dot { margin-inline: 0.35rem; }

.exploration-board {
  overflow: hidden;
  border: 1px solid #6e6350;
  border-radius: 0.8rem;
  background: #142324;
  box-shadow: 0 18px 45px #070d0d8f;
}

.exploration-scene {
  position: relative;
  isolation: isolate;
  overflow: clip;
  aspect-ratio: 3 / 2;
  background: #294241;
  touch-action: manipulation;
  user-select: none;
}

.exploration-scene:focus-visible { outline: 2px solid #b1ead4; outline-offset: -3px; }
.exploration-ally { position: absolute; width: 19px; height: 4px; transform: translate(-50%, 1px); pointer-events: none; }
.exploration-ally--turn { background: #f9de8a; box-shadow: 0 0 6px #e3bd6c; }
.exploration-ally--down { background: #a4665b; }
.world-render-status { position: absolute; z-index: 1010; inset: auto auto 10px 10px; padding: 0.35rem 0.55rem; border: 1px solid #a89568; background: #142327ed; color: #ffefc3; font-size: 0.76rem; pointer-events: none; }
.world-render-status--draft { color: #f2ce91; }
.world-vitals, .world-minimap {
  position: absolute;
  z-index: 1000;
  top: 0.7rem;
  color: #fff2d1;
  border: 1px solid #a89262;
  background: #102127ed;
  box-shadow: 0 3px 12px #0a1419a8;
}
.world-vitals { left: 0.7rem; width: clamp(9.05rem, 22%, 13rem); padding: 0.45rem 0.55rem; pointer-events: none; }
.world-vitals strong { display: block; font: 700 1.04rem/1.14 var(--xt-font-display, Georgia, serif); }
.world-vitals small { display: block; color: #e4cb96; font-size: 0.68rem; margin-block: 0.12rem 0.25rem; }
.world-vital { display: grid; grid-template-columns: 1.27rem minmax(1.2rem, 1fr) auto; align-items: center; gap: 0.3rem; font-size: 0.65rem; }
.world-vital progress { appearance: none; width: 100%; height: 0.37rem; color: var(--vital-color); background: #364047; }
.world-vital progress::-webkit-progress-bar { background: #364047; }
.world-vital progress::-webkit-progress-value { background: var(--vital-color); }
.world-vital progress::-moz-progress-bar { background: var(--vital-color); }
.world-hp { --vital-color: #e9796c; }
.world-mp { --vital-color: #79d4da; }
.world-minimap { right: 0.7rem; width: clamp(4.5rem, 14%, 8.5rem); aspect-ratio: 3 / 2; overflow: hidden; }
.world-minimap[aria-pressed="true"] { outline: 2px solid #f5d895; }
.world-minimap img { width: 100%; height: 100%; object-fit: fill; image-rendering: pixelated; opacity: 0.72; }
.world-minimap-player, .world-minimap-marker { position: absolute; transform: translate(-50%, -50%); background: #ffe2a0; box-shadow: 0 0 0 1px #101f20; width: 4px; height: 4px; }
.world-minimap-player { width: 6px; height: 6px; border-radius: 50%; background: #aaffda; }
.world-minimap-marker--tracked { width: 7px; height: 7px; background: #ffad6b; }
.world-shortcuts {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.4rem 1.4rem;
  border-top: 1px solid #6e635079;
  padding: 0.43rem 0.65rem;
  color: #eacb8f;
  font-size: 0.8rem;
}
.world-shortcuts a { padding: 0.28rem 0.2rem; }
.world-shortcuts a:hover, .world-shortcuts a:focus-visible { color: #fff0c4; text-decoration: underline; }

.exploration-marker {
  --marker-color: #e9d498;
  position: absolute;
  display: inline-flex;
  min-height: 40px;
  flex-direction: column;
  align-items: center;
  justify-content: end;
  gap: 0.2rem;
  padding: 0 0.25rem 0.25rem;
  transform: translate(-50%, -100%);
  outline-offset: 2px;
  white-space: nowrap;
}

.exploration-marker--resident { --marker-color: #c5d7d2; }
.exploration-marker--secured { --marker-color: #91f4bb; }
.exploration-marker--secured .exploration-marker-text { border-color: #91f4bb; color: #c9ffdc; }
.exploration-marker--story { --marker-color: #efe0a3; }
.exploration-marker--enemy { --marker-color: #f7b587; }
.exploration-strike-ring {
  --strike-border: #ff9b83;
  --strike-glow: #dc5032;
  position: absolute;
  bottom: 0.3rem;
  width: clamp(3.2rem, 9vw, 7rem);
  height: clamp(1rem, 3vw, 2rem);
  transform: translateY(25%);
  border: 2px solid var(--strike-border);
  border-radius: 50%;
  box-shadow: 0 0 12px var(--strike-glow), inset 0 0 7px var(--strike-glow);
  pointer-events: none;
}
.exploration-strike-ring[data-telegraph="ROOT_DRAIN"] { --strike-border: #cee895; --strike-glow: #65c379; border-style: double; }
.exploration-strike-ring[data-telegraph="ASSASSIN_STRIKE"] { --strike-border: #ffda97; --strike-glow: #e79741; border-style: dashed; }
.exploration-battle-panel { padding: clamp(0.75rem, 2vw, 1.25rem); }
@container (min-width: 41rem) {
  .exploration-board--battle {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(15rem, 37%);
    align-items: start;
    scroll-margin-block: 8rem 2rem;
  }
  .exploration-battle-panel {
    max-height: 42cqw;
    overflow-y: auto;
    border-inline-start: 1px solid #6e6350;
  }
  .exploration-board--service .exploration-battle-panel { max-height: min(55cqw, 62svh); }
}
.exploration-marker-text {
  position: absolute;
  bottom: calc(100% + 0.15rem);
  left: 50%;
  transform: translateX(-50%);
  padding: 0.2rem 0.4rem;
  border: 1px solid #cabb7c90;
  border-radius: 0.25rem;
  background: #101f20f2;
  color: #fff3d4;
  font-size: clamp(0.62rem, 1.7vw, 0.85rem);
  font-weight: 650;
  box-shadow: 0 1px 4px #050e0ebf;
  pointer-events: none;
}
.exploration-marker--north { transform: translate(-50%, -60%); }
.exploration-marker--north .exploration-marker-text { bottom: auto; top: calc(100% + 0.15rem); }
.exploration-marker--altar { min-height: 28px; transform: translate(-50%, -50%); }
.exploration-marker--plot { --marker-color: #c0e68b; min-width: 44px; }

.exploration-marker-dot {
  width: 0.54rem;
  height: 0.54rem;
  border: 1px solid #fff6d6;
  background: var(--marker-color);
  transform: rotate(45deg);
  box-shadow: 0 0 8px var(--marker-color);
}

.exploration-marker--near { --marker-color: #9cf4cd; }
.exploration-marker--near .exploration-marker-text,
.exploration-marker:hover .exploration-marker-text { border-color: #9cf4cde0; color: #d2ffea; }
.exploration-marker .exploration-marker-text[data-telegraph="SHADOW_STRIKE"] { color: #ffd5cd; border-color: #ff8b76; }
.exploration-marker .exploration-marker-text[data-telegraph="ROOT_DRAIN"] { color: #c6ffcb; border-color: #89e39f; }
.exploration-marker .exploration-marker-text[data-telegraph="ASSASSIN_STRIKE"] { color: #ffe2b4; border-color: #ffc071; }

.exploration-target {
  position: absolute;
  z-index: 1;
  width: 1.7rem;
  height: 0.9rem;
  border: 2px solid #f8da78;
  border-radius: 50%;
  box-shadow: 0 0 10px #5e442f, inset 0 0 7px #5e442f;
  transform: translate(-50%, -50%);
  pointer-events: none;
}

.exploration-avatar-name {
  position: absolute;
  z-index: 900;
  transform: translate(-50%, 0.4rem);
  padding: 0.14rem 0.33rem;
  background: #081715ed;
  color: #f7edce;
  font-size: 0.66rem;
  white-space: nowrap;
  pointer-events: none;
}

.exploration-panel {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: clamp(0.5rem, 2vw, 1.2rem);
  border-top: 1px solid #7f6f4b;
  padding: 0.65rem 0.8rem;
}

.exploration-dpad {
  display: grid;
  grid-template-areas: '. up .' 'left down right';
  gap: 0.18rem;
}

.exploration-dpad button,
.exploration-action {
  min-height: 44px;
  border: 1px solid #6b917d;
  border-radius: 0.35rem;
}

.exploration-dpad button {
  width: 44px;
  background: #203c36;
  color: #eff7e8;
  font-size: 1.18rem;
  touch-action: none;
  user-select: none;
}

.exploration-dpad-up { grid-area: up; }
.exploration-dpad-left { grid-area: left; }
.exploration-dpad-down { grid-area: down; }
.exploration-dpad-right { grid-area: right; }
.exploration-dpad button:active { background: #42624d; }

.exploration-info { color: #c4d4c8; font-size: 0.8rem; line-height: 1.4; }
.exploration-lock { color: #fbdf9d; margin-top: 0.25rem; }
.exploration-status { grid-column: 1 / -1; color: #dfebdf; }

.exploration-action {
  min-width: min(100%, 9rem);
  padding: 0.4rem 0.7rem;
  background: #cbb77c;
  color: #14211b;
  font-size: 0.86rem;
  font-weight: 750;
}

.exploration-action:disabled {
  border-color: #66756a;
  background: #22332d;
  color: #b9cabf;
  cursor: default;
}

.exploration-back:focus-visible,
.exploration-people button:focus-visible,
.exploration-people summary:focus-visible,
.exploration-marker:focus-visible,
.exploration-dpad button:focus-visible,
.exploration-action:focus-visible { outline: 2px solid #a1eac9; outline-offset: 2px; }

.exploration-conversation {
  position: fixed;
  inset: auto 0 max(1.25rem, env(safe-area-inset-bottom));
  width: min(35rem, calc(100% - 1.4rem));
  max-height: 75dvh;
  margin: 0 auto;
  padding: clamp(0.7rem, 3vw, 1.2rem);
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: clamp(0.55rem, 3vw, 1.15rem);
  border: 1px solid #a6905e;
  border-radius: 0.5rem;
  background: #182c24;
  color: #e0e9d8;
  box-shadow: 0 10px 36px #07110eee;
}
.exploration-conversation[open] { display: grid; }
.exploration-conversation::backdrop { background: #080f0ea8; }
.exploration-conversation > img { width: clamp(42px, 13vw, 82px); max-height: 8.5rem; object-fit: contain; }
.exploration-conversation h2 { color: #f0d694; font: 700 1.2rem/1.2 var(--xt-font-display, Georgia, serif); }
.exploration-conversation p { margin-block: 0.45rem 0.75rem; line-height: 1.45; }
.exploration-conversation-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.55rem; }

@media (max-width: 600px) {
  .exploration-scene { aspect-ratio: auto; height: min(57svh, 32rem); min-height: 20rem; }
  .exploration-people ul { inset-inline: auto 0; }
  .exploration-marker--resident:not(.exploration-marker--expedition, .exploration-marker--near, .exploration-marker--tracked, :focus-visible) .exploration-marker-text {
    visibility: hidden;
  }
  .exploration-panel { grid-template-columns: auto minmax(0, 1fr); }
  .exploration-dpad { grid-row: span 2; }
  .exploration-info { align-self: end; font-size: 0.73rem; }
  .exploration-action { width: 100%; align-self: start; min-width: 0; }
}

</style>
