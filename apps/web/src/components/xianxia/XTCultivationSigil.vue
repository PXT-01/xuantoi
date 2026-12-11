<script setup lang="ts">
import { ref } from 'vue';
import { animateSigil, useGameMotion } from '@/lib/gameMotion';

const props = withDefaults(defineProps<{
  energy?: 'idle' | 'charging' | 'success' | 'failure';
  motion?: boolean;
}>(), { energy: 'idle', motion: true });
const root = ref<HTMLElement | null>(null);
const motes = [
  { x: 78, y: 30 }, { x: 140, y: 48 }, { x: 146, y: 104 },
  { x: 110, y: 130 }, { x: 44, y: 118 }, { x: 36, y: 66 },
];
useGameMotion(
  root,
  () => props.motion && props.energy !== 'idle' && props.energy,
  (element, gsap, drawSvg) => animateSigil(element, gsap, props.energy, drawSvg),
  { drawSvgOnDesktop: true },
);
</script>

<template>
  <span ref="root" class="xt-sigil" :data-energy="energy" aria-hidden="true">
    <span class="xt-sigil__halo" data-sigil-halo />
    <svg class="xt-sigil__wheel" viewBox="0 0 168 168" fill="none" data-sigil-wheel>
      <circle cx="84" cy="84" r="71" stroke="currentColor" stroke-width="0.8" data-sigil-line />
      <circle cx="84" cy="84" r="63" stroke="currentColor" stroke-width="0.8" stroke-dasharray="1 5" />
      <circle cx="84" cy="84" r="48" stroke="currentColor" stroke-width="0.9" data-sigil-line />
      <path d="M84 23 145 84 84 145 23 84Z" stroke="currentColor" stroke-width="0.8" data-sigil-line />
      <path d="M84 62 106 84 84 106 62 84Z" stroke="currentColor" stroke-width="1" data-sigil-line />
      <path d="M84 6v16m0 124v16M6 84h16m124 0h16" stroke="currentColor" stroke-width="1.4" />
      <circle cx="84" cy="84" r="3" fill="currentColor" />
    </svg>
    <svg class="xt-sigil__motes" viewBox="0 0 168 168">
      <circle v-for="mote in motes" :key="mote.x" :cx="mote.x" :cy="mote.y" r="1.6" fill="currentColor" data-sigil-mote />
    </svg>
  </span>
</template>

<style scoped>
.xt-sigil {
  position: relative;
  display: block;
  inline-size: var(--sigil-size, 10rem);
  aspect-ratio: 1;
  color: #f2d597;
  pointer-events: none;
}
.xt-sigil[data-energy='failure'] { color: #e5a58a; }
.xt-sigil[data-energy='charging'] { color: #afedd2; }
.xt-sigil__halo, .xt-sigil__wheel, .xt-sigil__motes { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; }
.xt-sigil__halo { background: radial-gradient(circle, currentColor, transparent 64%); opacity: 0.18; }
.xt-sigil__wheel { opacity: 0.82; }
.xt-sigil__motes { overflow: visible; }
</style>
