import { describe, expect, it } from 'vitest';
import { bossByKey } from './boss';
import { DUNGEONS, dungeonByKey, monsterByKey } from './combat';
import { DUNGEON_LOOT, itemByKey } from './items';
import { phase33RuntimeRewards, phase33RuntimeStep } from './story-v2-runtime-targets';
import { STORY_QUEST_EXPANSION } from './story-quest-expansion';

describe('Story V2 field objectives', () => {
  it('gives every combat and inventory step a playable source', () => {
    for (const quest of STORY_QUEST_EXPANSION) {
      for (const authored of quest.steps) {
        const step = phase33RuntimeStep(quest.chapKey, authored);
        const label = `${quest.questKey}.${step.id}`;
        expect(step.id, label).toBe(authored.id);
        if (step.kind === 'kill') {
          expect(monsterByKey(step.targetId), label).toBeDefined();
          expect(DUNGEONS.some((dungeon) => dungeon.monsters.includes(step.targetId)), label).toBe(true);
        } else if (step.kind === 'dungeon_clear') {
          expect(dungeonByKey(step.targetId), label).toBeDefined();
        } else if (step.kind === 'boss_defeat') {
          expect(bossByKey(step.targetId), label).toBeDefined();
        } else if (step.kind === 'collect') {
          expect(itemByKey(step.targetId), label).toBeDefined();
          if (step.dungeonKey) {
            expect(DUNGEON_LOOT[step.dungeonKey]?.some((loot) => loot.itemKey === step.targetId), label).toBe(true);
          }
        }
      }
      const reward = phase33RuntimeRewards(quest);
      for (const item of reward.items ?? []) {
        expect(itemByKey(item.itemKey), quest.questKey).toBeDefined();
        expect(item.qty, quest.questKey).toBeGreaterThan(0);
      }
    }
  });
});
