<script setup lang="ts">
import { computed } from 'vue';
import type { EncounterView } from '@/api/combat';
import ElementBadge from '@/components/ElementBadge.vue';

const props = defineProps<{ encounter: EncounterView }>();

const monsterHpPct = computed(() => {
  const monster = props.encounter.monster;
  if (!monster) return 0;
  return Math.max(0, Math.min(100, Math.round((props.encounter.monsterHp / monster.hp) * 100)));
});
</script>

<template>
  <div v-if="encounter.monster" class="xt-combat-target space-y-2">
    <div class="flex flex-wrap justify-between gap-x-3 text-sm">
      <span class="flex items-center gap-2">
        <span>{{ encounter.monster.name }} · Lv.{{ encounter.monster.level }}</span>
        <ElementBadge
          :element="encounter.monster.element ?? null"
          size="sm"
          :data-testid="`dungeon-monster-element-${encounter.monster.key}`"
        />
      </span>
      <span>{{ encounter.monsterHp }} / {{ encounter.monster.hp }} HP</span>
    </div>
    <div class="h-2 rounded bg-ink-900/60 overflow-hidden" aria-hidden="true">
      <div class="h-full bg-rose-500" :style="{ width: monsterHpPct + '%' }" />
    </div>
  </div>

  <div class="xt-combat-log rounded p-3 text-xs space-y-1 max-h-48 overflow-y-auto">
    <div
      v-for="(line, i) in encounter.log"
      :key="i"
      :class="{
        'text-emerald-300': line.side === 'player',
        'text-rose-300': line.side === 'monster',
        'text-amber-200': line.side === 'system',
      }"
    >
      · {{ line.text }}
    </div>
  </div>
</template>
