/**
 * Bilingual quest dialogue for Quyển II–IV. Quest rewards own progress and
 * story flags. These records keep dialogue IDs stable across revisions.
 */
import { phase33ChapterStory, type Phase33ChapterStory, type Phase33StoryText } from './story-chapters-quyen-ii-iv';
import { STORY_QUEST_EXPANSION, type Phase33QuestDef } from './story-quest-expansion';

export type Phase33DialoguePhase =
  | 'INTRO'
  | 'ACCEPT'
  | 'IN_PROGRESS'
  | 'READY_TO_COMPLETE'
  | 'COMPLETE'
  | 'CLAIMED'
  | 'HIDDEN_HINT'
  | 'HIDDEN_TRIGGER'
  | 'BOSS_PRE'
  | 'BOSS_START'
  | 'BOSS_VICTORY'
  | 'AFTERMATH';

export interface Phase33QuestDialogueDef {
  readonly dialogueId: string;
  readonly questKey: string;
  readonly chapterKey: string;
  readonly speakerNpcKey: string;
  readonly phase: Phase33DialoguePhase;
  readonly textVi: string;
  readonly textEn: string;
  /** Optional chain reference (no runtime effect in Phase 33.0B). */
  readonly nextDialogueId: string | null;
  /** Story flag mutate stays inside quest rewards; dialog chỉ ghi nhận để UI hint. */
  readonly setStoryFlags: readonly string[];
}

const MAIN_PHASES = ['INTRO', 'ACCEPT', 'IN_PROGRESS', 'COMPLETE', 'CLAIMED'] as const;
const HIDDEN_PHASES = ['HIDDEN_HINT', 'HIDDEN_TRIGGER', 'COMPLETE', 'AFTERMATH'] as const;
const BRANCH_PHASES = ['INTRO', 'AFTERMATH'] as const;
const EPILOGUE_PHASES = ['INTRO', 'COMPLETE', 'CLAIMED'] as const;

const BRANCH_RESOLUTIONS: readonly Phase33StoryText[] = [
  ['Ta đã muốn kể việc ấy từ lâu. Cảm ơn ngươi đã nghe hết.', 'I have wanted to say that for a long time. Thank you for hearing me out.'],
  ['Đặt mẫu vật về chỗ cũ. Lần tới gặp nguy, nhớ vì sao phép ấy dùng được.', 'Put the sample back. When trouble comes next time, remember why the technique worked.'],
  ['Hai bên đã nghe nhau. Việc còn lại là giữ đúng điều vừa nhận làm.', 'Both sides heard one another. Now we have to do what we agreed to do.'],
  ['Người giữ quầy biết ai đã góp tay. Họ có thể đặt chuyến hàng đầu tiên.', 'The stallkeeper knows who helped. They can order the first shipment now.'],
  ['Ta nhớ câu trả lời hôm nay. Người đứng cạnh ngươi lúc đó cũng đáng được nghe.', 'I will remember what you said today. The person who stood beside you then deserves to hear it too.'],
  ['Từ đây tới trạm kế vẫn còn xa. Có một mái che ở giữa, người đi đường sẽ bớt phải vội.', 'The next post is still far away. With a roof between them, travelers can afford to slow down.'],
];

const HIDDEN_RESOLUTIONS: readonly Phase33StoryText[] = [
  ['Vật ấy nằm ở đó lâu đến mức ta tưởng chẳng ai còn hỏi. Đặt nó vào chỗ hai chúng ta đã hẹn.', 'It lay there so long I thought nobody would ask again. Leave it where the two of us agreed.'],
  ['Có người đã để lại dấu cho ai tới sau. Lần này lời người đó cũng được giữ lại.', 'Someone left a mark for the next traveler. This time their testimony stays with it.'],
  ['Lần này ta đã nói được đến hết. Cảm ơn ngươi đã để ta tự chọn câu cuối.', 'This time I finished telling it. Thank you for letting me choose the last words.'],
];

function questSequence(q: Phase33QuestDef): number {
  return Number(q.questKey.slice(-2));
}

function questOpening(q: Phase33QuestDef): Phase33StoryText {
  return [q.descriptionVi, q.descriptionEn];
}

function questResolution(q: Phase33QuestDef): Phase33StoryText {
  return [q.loreSummaryVi, q.loreSummaryEn];
}

function firstObjective(q: Phase33QuestDef): Phase33StoryText {
  const step = q.steps[0];
  return step ? [step.descriptionVi, step.descriptionEn] : questOpening(q);
}

function mainPhaseLines(
  q: Phase33QuestDef,
  story: Phase33ChapterStory,
  phase: (typeof MAIN_PHASES)[number],
): Phase33StoryText {
  const sequence = questSequence(q);
  switch (phase) {
    case 'INTRO':
      return questOpening(q);
    case 'ACCEPT':
      return firstObjective(q);
    case 'IN_PROGRESS':
      return [
        `${q.titleVi}. Ta đợi ở đây đến khi ngươi trở về.`,
        `${q.titleEn}. I will wait here until you return.`,
      ];
    case 'COMPLETE':
      return [story.lead, story.decision, story.trial, story.trial, story.payoff][sequence - 1]
        ?? questResolution(q);
    case 'CLAIMED':
      if (sequence === 5) return story.handoff;
      return [
        `Ta đã ghi lại việc này. ${q.titleVi} sẽ còn người nhớ.`,
        `I have written down what happened. Someone will remember ${q.titleEn}.`,
      ];
  }
}

function mkDialogue(
  q: Phase33QuestDef,
  phase: Phase33DialoguePhase,
  [vi, en]: Phase33StoryText,
  speakerNpcKey = q.giverNpcKey,
): Phase33QuestDialogueDef {
  return {
    dialogueId: `dlg_${q.questKey}_${phase}`,
    questKey: q.questKey,
    chapterKey: q.chapKey,
    speakerNpcKey,
    phase,
    textVi: vi,
    textEn: en,
    nextDialogueId: null,
    setStoryFlags: [],
  };
}

function dialoguesForMain(q: Phase33QuestDef, story: Phase33ChapterStory): readonly Phase33QuestDialogueDef[] {
  const dialogues = MAIN_PHASES.map((phase) => mkDialogue(q, phase, mainPhaseLines(q, story, phase)));
  if (q.steps.some((step) => step.kind === 'boss_defeat')) {
    dialogues.push(mkDialogue(q, 'BOSS_PRE', story.trial));
    dialogues.push(mkDialogue(q, 'BOSS_VICTORY', story.payoff));
  }
  return dialogues;
}

function dialoguesForHidden(q: Phase33QuestDef): readonly Phase33QuestDialogueDef[] {
  const resolution = HIDDEN_RESOLUTIONS[questSequence(q) - 1] ?? questResolution(q);
  return [
    mkDialogue(q, 'HIDDEN_HINT', [q.hiddenTriggerHintVi ?? q.descriptionVi, q.hiddenTriggerHintEn ?? q.descriptionEn]),
    mkDialogue(q, 'HIDDEN_TRIGGER', questOpening(q)),
    mkDialogue(q, 'COMPLETE', resolution),
    mkDialogue(q, 'AFTERMATH', questResolution(q)),
  ];
}

function dialoguesForBranch(q: Phase33QuestDef): readonly Phase33QuestDialogueDef[] {
  return [
    mkDialogue(q, 'INTRO', questOpening(q)),
    mkDialogue(q, 'AFTERMATH', BRANCH_RESOLUTIONS[questSequence(q) - 1] ?? questResolution(q)),
  ];
}

function isChapterEpilogue(q: Phase33QuestDef): boolean {
  return q.kind === 'side' && q.questKey.endsWith('_side_12');
}

function dialoguesForEpilogue(q: Phase33QuestDef, story: Phase33ChapterStory): readonly Phase33QuestDialogueDef[] {
  const replyNpc = q.steps.at(-1)?.targetId ?? q.giverNpcKey;
  return [
    mkDialogue(q, 'INTRO', story.side.setup),
    mkDialogue(q, 'COMPLETE', story.side.resolution, replyNpc),
    mkDialogue(q, 'CLAIMED', story.side.resolution, replyNpc),
  ];
}

export const STORY_QUEST_DIALOGUES: readonly Phase33QuestDialogueDef[] = STORY_QUEST_EXPANSION.flatMap((q) => {
  if (q.kind === 'main') return dialoguesForMain(q, phase33ChapterStory(q.chapKey));
  if (q.kind === 'hidden') return dialoguesForHidden(q);
  if (q.kind === 'branch') return dialoguesForBranch(q);
  if (isChapterEpilogue(q)) return dialoguesForEpilogue(q, phase33ChapterStory(q.chapKey));
  return [];
});

export function phase33DialogueById(dialogueId: string): Phase33QuestDialogueDef | undefined {
  return STORY_QUEST_DIALOGUES.find((d) => d.dialogueId === dialogueId);
}

export function phase33DialoguesForQuest(questKey: string): readonly Phase33QuestDialogueDef[] {
  return STORY_QUEST_DIALOGUES.filter((d) => d.questKey === questKey);
}

export function phase33DialoguesForChapter(chapterKey: string): readonly Phase33QuestDialogueDef[] {
  return STORY_QUEST_DIALOGUES.filter((d) => d.chapterKey === chapterKey);
}

export function phase33DialoguesByPhase(phase: Phase33DialoguePhase): readonly Phase33QuestDialogueDef[] {
  return STORY_QUEST_DIALOGUES.filter((d) => d.phase === phase);
}

export function phase33QuestKindHasDialogueCoverage(q: Phase33QuestDef): boolean {
  let required: readonly Phase33DialoguePhase[] = [];
  if (q.kind === 'main') required = MAIN_PHASES;
  if (q.kind === 'hidden') required = HIDDEN_PHASES;
  if (q.kind === 'branch') required = BRANCH_PHASES;
  if (isChapterEpilogue(q)) required = EPILOGUE_PHASES;
  const got = new Set(phase33DialoguesForQuest(q.questKey).map((d) => d.phase));
  return required.every((phase) => got.has(phase));
}
