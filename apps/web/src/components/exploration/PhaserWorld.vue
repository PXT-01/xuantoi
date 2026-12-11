<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import type { Game } from 'phaser';
import type { WorldSceneOptions, WorldSnapshot } from '@/lib/worldScene';

const props = defineProps<{ options: WorldSceneOptions; snapshot: WorldSnapshot }>();
const emit = defineEmits<{ ready: [painted: boolean]; unavailable: [] }>();
const canvasHost = ref<HTMLElement>();
let game: Game | undefined;
let disposed = false;

onMounted(async () => {
  try {
    const { createWorldGame } = await import('@/lib/worldScene');
    if (!canvasHost.value || disposed) return;
    game = createWorldGame(canvasHost.value, props.options, () => props.snapshot, (painted) => emit('ready', painted));
  } catch {
    if (!disposed) emit('unavailable');
  }
});

onBeforeUnmount(() => {
  disposed = true;
  game?.destroy(true);
});
</script>

<template>
  <div ref="canvasHost" class="world-canvas" aria-hidden="true" />
</template>

<style scoped>
.world-canvas { position: absolute; inset: 0; pointer-events: none; }
.world-canvas :deep(canvas) { display: block; width: 100%; height: 100%; }
</style>
