import { ref } from 'vue';
import { defineStore } from 'pinia';
import * as api from '@/api/storyDialogue';

/**
 * Phase 12 Story Dialogue Foundation — Pinia store.
 *
 * Holds the active story dialogue node for NPC branching conversations.
 * Separate from `useNpcStore` because story dialogue has its own lifecycle
 * (conditions, effects, flag/quest mutations) vs the simpler NPC quick-accept
 * dialogue.
 */
export const useStoryDialogueStore = defineStore('storyDialogue', () => {
  const activeNpcKey = ref<string | null>(null);
  const node = ref<api.StoryDialogueNodeView | null>(null);
  const loading = ref(false);
  const submitting = ref(false);
  const error = ref<string | null>(null);
  const lastResult = ref<api.StoryDialogueChoiceResult | null>(null);
  let dialogueRequest = 0;

  async function open(npcKey: string): Promise<void> {
    const request = ++dialogueRequest;
    activeNpcKey.value = npcKey;
    node.value = null;
    error.value = null;
    lastResult.value = null;
    loading.value = true;
    submitting.value = false;
    try {
      const next = await api.fetchStoryDialogue(npcKey);
      if (request === dialogueRequest) node.value = next;
    } catch (e) {
      if (request !== dialogueRequest) return;
      node.value = null;
      error.value =
        (e as { code?: string }).code ??
        (e as { error?: { code?: string } }).error?.code ??
        'UNKNOWN';
    } finally {
      if (request === dialogueRequest) loading.value = false;
    }
  }

  async function pickChoice(choiceKey: string): Promise<api.StoryDialogueChoiceResult | null> {
    if (!activeNpcKey.value || !node.value || submitting.value) return null;
    const request = dialogueRequest;
    submitting.value = true;
    error.value = null;
    try {
      const result = await api.submitStoryDialogueChoice(
        activeNpcKey.value,
        node.value.nodeId,
        choiceKey,
      );
      if (request !== dialogueRequest) return null;
      lastResult.value = result;
      if (result.nextNode) {
        node.value = result.nextNode;
      } else {
        // No next node → close modal after caller shows toast.
        node.value = null;
      }
      return result;
    } catch (e) {
      if (request !== dialogueRequest) return null;
      error.value =
        (e as { code?: string }).code ??
        (e as { error?: { code?: string } }).error?.code ??
        'UNKNOWN';
      return null;
    } finally {
      if (request === dialogueRequest) submitting.value = false;
    }
  }

  function close(): void {
    dialogueRequest++;
    activeNpcKey.value = null;
    node.value = null;
    loading.value = false;
    submitting.value = false;
    error.value = null;
    lastResult.value = null;
  }

  return {
    activeNpcKey,
    node,
    loading,
    submitting,
    error,
    lastResult,
    open,
    pickChoice,
    close,
  };
});
