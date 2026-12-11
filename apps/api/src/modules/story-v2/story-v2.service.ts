import { Injectable, Optional } from '@nestjs/common';
import { CurrencyKind, Prisma, type CharacterStoryV2QuestProgress } from '@prisma/client';
import {
  STORY_CHAPTERS_V2,
  STORY_QUEST_DIALOGUES,
  STORY_QUEST_EXPANSION,
  npcByKey,
  phase33DialoguesByPhase,
  phase33DialoguesForQuest,
  phase33QuestByKey,
  phase33QuestsByChapter,
  phase33RuntimeRewards,
  phase33RuntimeStep,
  realmByKey,
  type Phase33DialoguePhase,
  type Phase33QuestDef,
  type Phase33QuestStepDef,
  type QuestChoiceOption,
} from '@xuantoi/shared';
import { lockCharacter } from '../../common/character-lock';
import { PrismaService } from '../../common/prisma.service';
import { CurrencyService } from '../character/currency.service';
import { InventoryService } from '../inventory/inventory.service';
import { NpcAffinityService } from '../npc-affinity/npc-affinity.service';
import { OnboardingQuestService } from '../onboarding-quest/onboarding-quest.service';

/**
 * Phase 33.1 — Story V2 Runtime Service.
 *
 * Wire Phase 33 catalog (`STORY_QUEST_EXPANSION` + `STORY_QUEST_DIALOGUES` đã
 * ship qua PR A #567) vào runtime:
 *   - Lazy-create AVAILABLE rows cho quest đã thoả realm/prereq/storyFlag/
 *     affinity gate.
 *   - Status flow: LOCKED → AVAILABLE → ACCEPTED → COMPLETED → CLAIMED.
 *   - Reward grant atomic qua `CurrencyService.applyTx` + `InventoryService.
 *     grantTx` + `NpcAffinityService.addAffinityTx` mirror Phase 12 PR-3
 *     pattern (race-safe CAS guard).
 *
 * Forbidden Phase 33.1:
 *   - KHÔNG sửa Phase 12 `QuestService` / `QuestProgress`.
 *   - KHÔNG wire kill/collect step (defer Phase 33.3 World Objective Deep
 *     Wire). Phase 33.1 chỉ hỗ trợ progress qua talk/explore/choice/flag_set.
 *   - KHÔNG daily/weekly reset scheduler (player vẫn accept/claim 1 lần đầu).
 */

export type Phase33QuestStatus =
  | 'LOCKED'
  | 'AVAILABLE'
  | 'ACCEPTED'
  | 'COMPLETED'
  | 'CLAIMED';

export type Phase33ChapterStatus =
  | 'LOCKED'
  | 'AVAILABLE'
  | 'IN_PROGRESS'
  | 'COMPLETED';

export class Phase33StoryError extends Error {
  constructor(
    public code:
      | 'NO_CHARACTER'
      | 'STORY_V2_QUEST_UNKNOWN'
      | 'STORY_V2_CHAPTER_UNKNOWN'
      | 'STORY_V2_QUEST_LOCKED_REALM'
      | 'STORY_V2_QUEST_LOCKED_PREREQUISITE'
      | 'STORY_V2_QUEST_LOCKED_FLAG'
      | 'STORY_V2_QUEST_LOCKED_AFFINITY'
      | 'STORY_V2_QUEST_NOT_AVAILABLE'
      | 'STORY_V2_QUEST_NOT_ACCEPTED'
      | 'STORY_V2_QUEST_NOT_COMPLETED'
      | 'STORY_V2_QUEST_ALREADY_CLAIMED'
      | 'STORY_V2_QUEST_NOT_FOUND_PROGRESS'
      | 'STORY_V2_QUEST_STEP_UNKNOWN'
      | 'STORY_V2_QUEST_STEP_OUT_OF_ORDER'
      | 'STORY_V2_QUEST_ITEMS_REQUIRED'
      | 'STORY_V2_QUEST_CHOICE_REQUIRED'
      | 'STORY_V2_QUEST_STEP_KIND_NOT_SUPPORTED',
  ) {
    super(code);
  }
}

export interface Phase33QuestStepView {
  id: string;
  kind: Phase33QuestStepDef['kind'];
  description: string;
  descriptionEn: string;
  targetType: Phase33QuestStepDef['targetType'];
  targetId: string;
  dungeonKey: string | null;
  choiceOptions?: readonly QuestChoiceOption[];
  selectedChoiceKey?: string;
  count: number;
  currentCount: number;
  done: boolean;
}

export interface Phase33QuestView {
  questKey: string;
  kind: Phase33QuestDef['kind'];
  chapKey: string;
  volumeKey: string;
  titleVi: string;
  titleEn: string;
  descriptionVi: string;
  descriptionEn: string;
  giverNpcKey: string;
  requiredRealmKey: string;
  requiredRealmOrder: number;
  prerequisiteQuestKey: string | null;
  optionalChapterReflection?: true;
  priorDecision?: QuestChoiceOption;
  status: Phase33QuestStatus;
  steps: readonly Phase33QuestStepView[];
  completable: boolean;
  acceptedAt: string | null;
  completedAt: string | null;
  claimedAt: string | null;
  rewards: Phase33QuestDef['rewards'];
}

export interface Phase33ChapterView {
  chapKey: string;
  volumeKey: string;
  titleVi: string;
  titleEn: string;
  themeVi: string;
  themeEn: string;
  status: Phase33ChapterStatus;
  mainQuestsTotal: number;
  mainQuestsCompletedCount: number;
  unlockedAt: string | null;
  completedAt: string | null;
  storyFlags: readonly string[];
}

export interface Phase33DialogueView {
  dialogueId: string;
  questKey: string;
  chapterKey: string;
  speakerNpcKey: string;
  phase: Phase33DialoguePhase;
  textVi: string;
  textEn: string;
}

export interface Phase33ClaimResult {
  questKey: string;
  claimedAt: Date;
  granted: {
    linhThach: number;
    exp: number;
    congHien: number;
    items: Array<{ itemKey: string; qty: number }>;
    affinity: Array<{ npcKey: string; delta: number }>;
    storyFlags: readonly string[];
  };
}

export interface Phase33ProgressInput {
  questKey: string;
  stepId: string;
  /** Default 1 for talk/explore/choice/flag_set. */
  amount?: number;
  choiceKey?: string;
}

/* ─────────────────────── helpers ──────────────────────── */

function readStepProgress(
  raw: Prisma.JsonValue | null | undefined,
): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      out[k] = Math.floor(v);
    }
  }
  return out;
}

function emptyStepProgress(def: Phase33QuestDef): Record<string, number> {
  const m: Record<string, number> = {};
  for (const step of def.steps) m[step.id] = 0;
  return m;
}

/**
 * Phase 33.4 — Daily/weekly reset window helpers.
 *
 * Daily: next UTC midnight (00:00).
 * Weekly: next UTC Monday 00:00.
 */
function nextUTCDayStart(from: Date): Date {
  const d = new Date(from);
  d.setUTCHours(24, 0, 0, 0);
  return d;
}

function nextUTCMondayStart(from: Date): Date {
  const d = new Date(from);
  const day = d.getUTCDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const daysUntilMon = day === 0 ? 1 : 8 - day;
  d.setUTCDate(d.getUTCDate() + daysUntilMon);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

function isAllStepsDone(
  def: Phase33QuestDef,
  progress: Record<string, number>,
): boolean {
  for (const step of def.steps) {
    if ((progress[step.id] ?? 0) < phase33RuntimeStep(def.chapKey, step).count) return false;
  }
  return true;
}

function readStoryFlags(raw: Prisma.JsonValue | null | undefined): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((v): v is string => typeof v === 'string');
}

/** Step kinds supported by `progressQuest` in Phase 33.1 (user-facing). */
const SUPPORTED_PROGRESS_STEP_KINDS: ReadonlySet<Phase33QuestStepDef['kind']> =
  new Set(['talk', 'explore', 'choice', 'flag_set', 'collect']);

const FIRST_TIEN_GIOI_QUEST = 'q_ch09_main_01';
const LAST_NHAN_GIOI_QUEST = 'phase21_ch08_main_15';
const TRACKED_KINDS = new Set(['kill', 'collect', 'boss_defeat', 'dungeon_clear']);
const EVENT_QUEST_STEPS = new Map<string, Map<string, Phase33QuestStepDef[]>>();
for (const def of STORY_QUEST_EXPANSION) {
  for (const step of def.steps) {
    if (!TRACKED_KINDS.has(step.kind)) continue;
    const runtime = phase33RuntimeStep(def.chapKey, step);
    const eventKey = (target: Phase33QuestStepDef) =>
      `${target.kind}:${target.targetType}:${target.targetId}`;
    for (const key of new Set([eventKey(step), eventKey(runtime)])) {
      const quests = EVENT_QUEST_STEPS.get(key) ?? new Map<string, Phase33QuestStepDef[]>();
      const steps = quests.get(def.questKey) ?? [];
      steps.push(step);
      quests.set(def.questKey, steps);
      EVENT_QUEST_STEPS.set(key, quests);
    }
  }
}

@Injectable()
export class Phase33StoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly currency: CurrencyService,
    private readonly inventory: InventoryService,
    private readonly npcAffinity: NpcAffinityService,
    @Optional() private readonly onboarding?: OnboardingQuestService,
  ) {}

  /**
   * Returns visible chapter list cho character — chapter chưa unlock (realm
   * gate chưa thoả) sẽ ẨN. Lazy-create row khi chapter mới unlock.
   */
  async listChaptersForUser(userId: string): Promise<Phase33ChapterView[]> {
    const char = await this.prisma.character.findUnique({
      where: { userId },
      select: { id: true, realmKey: true },
    });
    if (!char) throw new Phase33StoryError('NO_CHARACTER');
    const realmOrder = realmByKey(char.realmKey)?.order ?? 0;

    const rows = await this.prisma.characterStoryV2ChapterProgress.findMany({
      where: { characterId: char.id },
    });
    const byKey = new Map(rows.map((r) => [r.chapKey, r]));
    const finishedMain = await this.prisma.characterStoryV2QuestProgress.findMany({
      where: {
        characterId: char.id,
        status: 'CLAIMED',
        questKey: {
          in: STORY_QUEST_EXPANSION.filter((def) =>
            def.kind === 'main' && !def.optionalChapterReflection,
          ).map((def) => def.questKey),
        },
      },
      select: { questKey: true },
    });
    const finishedKeys = new Set(finishedMain.map((row) => row.questKey));

    // Lazy-create AVAILABLE rows cho chapter mới unlock.
    const toCreate: Prisma.CharacterStoryV2ChapterProgressCreateManyInput[] = [];
    for (const chap of STORY_CHAPTERS_V2) {
      if (byKey.has(chap.chapKey)) continue;
      const realmReq = realmByKey(chap.requiredRealmKey)?.order ?? 999;
      if (realmReq > realmOrder) continue;
      toCreate.push({
        characterId: char.id,
        chapKey: chap.chapKey,
        status: 'AVAILABLE',
        unlockedAt: new Date(),
      });
    }
    if (toCreate.length > 0) {
      await this.prisma.characterStoryV2ChapterProgress.createMany({
        data: toCreate,
        skipDuplicates: true,
      });
      const fresh = await this.prisma.characterStoryV2ChapterProgress.findMany({
        where: {
          characterId: char.id,
          chapKey: { in: toCreate.map((c) => c.chapKey) },
        },
      });
      for (const r of fresh) byKey.set(r.chapKey, r);
    }

    const views: Phase33ChapterView[] = [];
    for (const chap of STORY_CHAPTERS_V2) {
      const row = byKey.get(chap.chapKey);
      if (!row) continue; // chưa unlock — ẩn.
      const mainQuests = phase33QuestsByChapter(chap.chapKey).filter(
        (q) => q.kind === 'main' && !q.optionalChapterReflection,
      );
      const closed = finishedKeys.has(`q_${chap.chapKey}_main_05`);
      views.push({
        chapKey: chap.chapKey,
        volumeKey: chap.volumeKey,
        titleVi: chap.titleVi,
        titleEn: chap.titleEn,
        themeVi: chap.themeVi,
        themeEn: chap.themeEn,
        status: closed ? 'COMPLETED' : row.status as Phase33ChapterStatus,
        mainQuestsTotal: mainQuests.length,
        mainQuestsCompletedCount: mainQuests.filter((quest) => finishedKeys.has(quest.questKey)).length,
        unlockedAt: row.unlockedAt?.toISOString() ?? null,
        completedAt: row.completedAt?.toISOString() ?? null,
        storyFlags: readStoryFlags(row.storyFlags),
      });
    }
    return views;
  }

  /**
   * Returns toàn bộ quest visible cho chapter — bao gồm AVAILABLE/ACCEPTED/
   * COMPLETED/CLAIMED. LOCKED quest (chưa thoả realm/prereq/storyFlag/affinity
   * gate) ẨN. Lazy-create AVAILABLE row.
   */
  async listQuestsForChapter(
    userId: string,
    chapKey: string,
  ): Promise<Phase33QuestView[]> {
    const chap = STORY_CHAPTERS_V2.find((c) => c.chapKey === chapKey);
    if (!chap) throw new Phase33StoryError('STORY_V2_CHAPTER_UNKNOWN');

    const char = await this.prisma.character.findUnique({
      where: { userId },
      select: { id: true, realmKey: true, storyFlags: true },
    });
    if (!char) throw new Phase33StoryError('NO_CHARACTER');
    const realmOrder = realmByKey(char.realmKey)?.order ?? 0;

    // Tìm tất cả quest catalog của chapter.
    const chapQuests = phase33QuestsByChapter(chapKey);
    if (chapQuests.length === 0) return [];

    const rows = await this.prisma.characterStoryV2QuestProgress.findMany({
      where: { characterId: char.id, chapKey },
    });
    const byKey = new Map(rows.map((r) => [r.questKey, r]));

    // Story flags hiện tại của character (cross-chapter aggregated).
    const allChapRows =
      await this.prisma.characterStoryV2ChapterProgress.findMany({
        where: { characterId: char.id },
        select: { storyFlags: true },
      });
    const flagSet = new Set<string>();
    for (const r of allChapRows) {
      for (const f of readStoryFlags(r.storyFlags)) flagSet.add(f);
    }

    // Set of CLAIMED quest keys (cross-chapter) cho prereq check.
    const claimedRows = await this.prisma.characterStoryV2QuestProgress.findMany({
      where: {
        characterId: char.id,
        status: { in: ['CLAIMED', 'COMPLETED'] },
      },
      select: { questKey: true },
    });
    const claimedKeys = new Set(claimedRows.map((r) => r.questKey));
    const canBeginTienGioi = !chapQuests.some((quest) => quest.questKey === FIRST_TIEN_GIOI_QUEST)
      || await this.hasNhanGioiEpilogue(char.id);

    // Affinity rows cho gate check.
    const affinityRows = await this.prisma.characterNpcAffinity.findMany({
      where: { characterId: char.id },
      select: { npcKey: true, score: true },
    });
    const affinityByNpc = new Map(affinityRows.map((r) => [r.npcKey, r.score]));

    const availableKeys = new Set<string>();
    for (const def of chapQuests) {
      if (def.requiredRealmOrder > realmOrder) continue;
      if (def.questKey === FIRST_TIEN_GIOI_QUEST && !canBeginTienGioi) continue;
      if (
        def.prerequisiteQuestKey &&
        !claimedKeys.has(def.prerequisiteQuestKey)
      ) {
        continue;
      }
      if (def.requiredStoryFlags.some((f) => !flagSet.has(f))) continue;
      if (
        def.requiredAffinityNpcKey &&
        def.requiredAffinityScore !== null &&
        (affinityByNpc.get(def.requiredAffinityNpcKey) ?? 0) <
          def.requiredAffinityScore
      ) {
        continue;
      }
      availableKeys.add(def.questKey);
    }
    const toCreate: Prisma.CharacterStoryV2QuestProgressCreateManyInput[] = chapQuests
      .filter((def) => availableKeys.has(def.questKey) && !byKey.has(def.questKey))
      .map((def) => ({
        characterId: char.id,
        questKey: def.questKey,
        chapKey: def.chapKey,
        status: 'AVAILABLE',
        stepProgress: emptyStepProgress(def) as Prisma.InputJsonValue,
      }));
    if (toCreate.length > 0) {
      await this.prisma.characterStoryV2QuestProgress.createMany({
        data: toCreate,
        skipDuplicates: true,
      });
      const fresh = await this.prisma.characterStoryV2QuestProgress.findMany({
        where: {
          characterId: char.id,
          questKey: { in: toCreate.map((c) => c.questKey) },
        },
      });
      for (const r of fresh) byKey.set(r.questKey, r);
    }

    const views: Phase33QuestView[] = [];
    for (const def of chapQuests) {
      const row = byKey.get(def.questKey);
      if (!row) continue;
      if (row.status === 'AVAILABLE' && !availableKeys.has(def.questKey)) continue;
      views.push(buildQuestView(def, row, char.storyFlags));
    }
    return views;
  }

  /** Return dialogues for a quest. Quest phải đã unlock (có row). */
  async listDialoguesForQuest(
    userId: string,
    questKey: string,
    phase?: Phase33DialoguePhase,
  ): Promise<Phase33DialogueView[]> {
    const def = phase33QuestByKey(questKey);
    if (!def) throw new Phase33StoryError('STORY_V2_QUEST_UNKNOWN');

    const char = await this.prisma.character.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!char) throw new Phase33StoryError('NO_CHARACTER');

    const row = await this.prisma.characterStoryV2QuestProgress.findUnique({
      where: {
        characterId_questKey: { characterId: char.id, questKey },
      },
      select: { status: true },
    });
    if (!row) throw new Phase33StoryError('STORY_V2_QUEST_NOT_FOUND_PROGRESS');

    const all = phase ? phase33DialoguesByPhase(phase) : STORY_QUEST_DIALOGUES;
    const list = all.filter((d) => d.questKey === questKey);
    return list.map((d) => ({
      dialogueId: d.dialogueId,
      questKey: d.questKey,
      chapterKey: d.chapterKey,
      speakerNpcKey: d.speakerNpcKey,
      phase: d.phase,
      textVi: d.textVi,
      textEn: d.textEn,
    }));
  }

  /**
   * Accept quest. CAS guard `status='AVAILABLE'` → 1 winner.
   */
  async acceptQuest(userId: string, questKey: string): Promise<Phase33QuestView> {
    const def = phase33QuestByKey(questKey);
    if (!def) throw new Phase33StoryError('STORY_V2_QUEST_UNKNOWN');

    const char = await this.prisma.character.findUnique({
      where: { userId },
      select: { id: true, realmKey: true },
    });
    if (!char) throw new Phase33StoryError('NO_CHARACTER');
    const realmOrder = realmByKey(char.realmKey)?.order ?? 0;

    if (def.requiredRealmOrder > realmOrder) {
      throw new Phase33StoryError('STORY_V2_QUEST_LOCKED_REALM');
    }

    if (questKey === FIRST_TIEN_GIOI_QUEST && !(await this.hasNhanGioiEpilogue(char.id))) {
      throw new Phase33StoryError('STORY_V2_QUEST_LOCKED_PREREQUISITE');
    }

    if (def.prerequisiteQuestKey) {
      const prereq =
        await this.prisma.characterStoryV2QuestProgress.findUnique({
          where: {
            characterId_questKey: {
              characterId: char.id,
              questKey: def.prerequisiteQuestKey,
            },
          },
          select: { status: true },
        });
      if (!prereq || (prereq.status !== 'CLAIMED' && prereq.status !== 'COMPLETED')) {
        throw new Phase33StoryError('STORY_V2_QUEST_LOCKED_PREREQUISITE');
      }
    }

    // Story flag gate.
    if (def.requiredStoryFlags.length > 0) {
      const allChapRows =
        await this.prisma.characterStoryV2ChapterProgress.findMany({
          where: { characterId: char.id },
          select: { storyFlags: true },
        });
      const flagSet = new Set<string>();
      for (const r of allChapRows) {
        for (const f of readStoryFlags(r.storyFlags)) flagSet.add(f);
      }
      if (def.requiredStoryFlags.some((f) => !flagSet.has(f))) {
        throw new Phase33StoryError('STORY_V2_QUEST_LOCKED_FLAG');
      }
    }

    // Affinity gate.
    if (def.requiredAffinityNpcKey && def.requiredAffinityScore !== null) {
      const aff = await this.prisma.characterNpcAffinity.findUnique({
        where: {
          characterId_npcKey: {
            characterId: char.id,
            npcKey: def.requiredAffinityNpcKey,
          },
        },
        select: { score: true },
      });
      if ((aff?.score ?? 0) < def.requiredAffinityScore) {
        throw new Phase33StoryError('STORY_V2_QUEST_LOCKED_AFFINITY');
      }
    }

    // Lazy-create AVAILABLE row nếu chưa có.
    await this.prisma.characterStoryV2QuestProgress.upsert({
      where: {
        characterId_questKey: { characterId: char.id, questKey },
      },
      create: {
        characterId: char.id,
        questKey,
        chapKey: def.chapKey,
        status: 'AVAILABLE',
        stepProgress: emptyStepProgress(def) as Prisma.InputJsonValue,
      },
      update: {},
    });

    // CAS guard chỉ flip AVAILABLE → ACCEPTED.
    const acceptedAt = new Date();
    const upd = await this.prisma.characterStoryV2QuestProgress.updateMany({
      where: {
        characterId: char.id,
        questKey,
        status: 'AVAILABLE',
      },
      data: { status: 'ACCEPTED', acceptedAt },
    });
    if (upd.count !== 1) {
      // Đã ACCEPTED hoặc COMPLETED/CLAIMED — không phải lỗi, return current state.
      const cur = await this.prisma.characterStoryV2QuestProgress.findUnique({
        where: {
          characterId_questKey: { characterId: char.id, questKey },
        },
      });
      if (!cur) throw new Phase33StoryError('STORY_V2_QUEST_NOT_AVAILABLE');
      return buildQuestView(def, cur);
    }

    // Update chapter row to IN_PROGRESS nếu đang AVAILABLE.
    await this.prisma.characterStoryV2ChapterProgress.updateMany({
      where: {
        characterId: char.id,
        chapKey: def.chapKey,
        status: 'AVAILABLE',
      },
      data: { status: 'IN_PROGRESS' },
    });

    const row = await this.prisma.characterStoryV2QuestProgress.findUnique({
      where: {
        characterId_questKey: { characterId: char.id, questKey },
      },
    });
    return buildQuestView(def, row!);
  }

  /**
   * Increment step counter cho talk/explore/choice/flag_set. Auto-flip
   * COMPLETED khi all steps done.
   */
  async progressQuest(
    userId: string,
    input: Phase33ProgressInput,
  ): Promise<Phase33QuestView> {
    const def = phase33QuestByKey(input.questKey);
    if (!def) throw new Phase33StoryError('STORY_V2_QUEST_UNKNOWN');

    const step = def.steps.find((s) => s.id === input.stepId);
    if (!step) throw new Phase33StoryError('STORY_V2_QUEST_STEP_UNKNOWN');
    if (!SUPPORTED_PROGRESS_STEP_KINDS.has(step.kind)) {
      throw new Phase33StoryError('STORY_V2_QUEST_STEP_KIND_NOT_SUPPORTED');
    }

    const char = await this.prisma.character.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!char) throw new Phase33StoryError('NO_CHARACTER');

    const completed = await this.prisma.$transaction(async (tx) => {
      await lockCharacter(tx, char.id);
      const row = await tx.characterStoryV2QuestProgress.findUnique({
        where: {
          characterId_questKey: { characterId: char.id, questKey: input.questKey },
        },
      });
      if (!row) throw new Phase33StoryError('STORY_V2_QUEST_NOT_FOUND_PROGRESS');
      if (row.status !== 'ACCEPTED') throw new Phase33StoryError('STORY_V2_QUEST_NOT_ACCEPTED');

      const progress = readStepProgress(row.stepProgress);
      const first = def.steps.find((candidate) =>
        (progress[candidate.id] ?? 0) < phase33RuntimeStep(def.chapKey, candidate).count,
      );
      if (first?.id !== step.id) throw new Phase33StoryError('STORY_V2_QUEST_STEP_OUT_OF_ORDER');

      let amount = 1;
      if (step.kind === 'collect') {
        const proof = phase33RuntimeStep(def.chapKey, step);
        const held = await tx.inventoryItem.aggregate({
          where: { characterId: char.id, itemKey: proof.targetId },
          _sum: { qty: true },
        });
        if ((held._sum.qty ?? 0) < proof.count) {
          throw new Phase33StoryError('STORY_V2_QUEST_ITEMS_REQUIRED');
        }
        amount = proof.count;
      }
      if (step.choiceOptions?.length) {
        const choice = step.choiceOptions.find((option) => option.key === input.choiceKey);
        if (!choice) throw new Phase33StoryError('STORY_V2_QUEST_CHOICE_REQUIRED');
        const character = await tx.character.findUniqueOrThrow({
          where: { id: char.id },
          select: { storyFlags: true },
        });
        await tx.character.update({
          where: { id: char.id },
          data: { storyFlags: { ...readChoiceFlags(character.storyFlags), [choiceFlag(def, step)]: choice.key } },
        });
      }
      return this.advanceSteps(row, def, [step], amount, tx);
    });
    if (completed && this.onboarding) {
      void this.onboarding.notifyAction(char.id, 'STORY_PROGRESS');
    }

    const fresh = await this.prisma.characterStoryV2QuestProgress.findUnique({
      where: { characterId_questKey: { characterId: char.id, questKey: def.questKey } },
      include: { character: { select: { storyFlags: true } } },
    });
    return buildQuestView(def, fresh!, fresh?.character.storyFlags);
  }

  /**
   * Explicit move ACCEPTED→COMPLETED nếu all steps done. Idempotent.
   */
  async completeQuest(
    userId: string,
    questKey: string,
  ): Promise<Phase33QuestView> {
    const def = phase33QuestByKey(questKey);
    if (!def) throw new Phase33StoryError('STORY_V2_QUEST_UNKNOWN');

    const char = await this.prisma.character.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!char) throw new Phase33StoryError('NO_CHARACTER');

    const row = await this.prisma.characterStoryV2QuestProgress.findUnique({
      where: {
        characterId_questKey: { characterId: char.id, questKey },
      },
    });
    if (!row) throw new Phase33StoryError('STORY_V2_QUEST_NOT_FOUND_PROGRESS');
    if (row.status === 'COMPLETED' || row.status === 'CLAIMED') {
      return buildQuestView(def, row);
    }
    if (row.status !== 'ACCEPTED') {
      throw new Phase33StoryError('STORY_V2_QUEST_NOT_ACCEPTED');
    }

    const progress = readStepProgress(row.stepProgress);
    if (!isAllStepsDone(def, progress)) {
      throw new Phase33StoryError('STORY_V2_QUEST_NOT_COMPLETED');
    }

    await this.advanceSteps(row, def, [], 0);

    const fresh = await this.prisma.characterStoryV2QuestProgress.findUnique({
      where: { id: row.id },
    });
    return buildQuestView(def, fresh!);
  }

  /**
   * Atomic claim — mirror `QuestService.claim` (Phase 12 PR-3):
   *   1. CAS guard `updateMany({ status: 'COMPLETED', claimedAt: null })`.
   *   2. Grant linhThach qua `CurrencyService.applyTx`.
   *   3. Grant exp/congHien qua `tx.character.update({ increment })`.
   *   4. Grant items qua `InventoryService.grantTx`.
   *   5. Grant affinity qua `NpcAffinityService.addAffinityTx`.
   *   6. Apply rewards.storyFlags vào chapter row (additive set).
   *   7. Insert `CharacterStoryV2RewardClaim` audit row.
   *   8. Increment chapter.mainQuestsCompletedCount nếu quest là MAIN.
   */
  async claimReward(
    userId: string,
    questKey: string,
  ): Promise<Phase33ClaimResult> {
    const def = phase33QuestByKey(questKey);
    if (!def) throw new Phase33StoryError('STORY_V2_QUEST_UNKNOWN');

    const char = await this.prisma.character.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!char) throw new Phase33StoryError('NO_CHARACTER');

    const characterId = char.id;

    return this.prisma.$transaction(async (tx) => {
      await lockCharacter(tx, characterId);
      const row = await tx.characterStoryV2QuestProgress.findUnique({
        where: {
          characterId_questKey: { characterId, questKey },
        },
        select: { id: true, status: true, claimedAt: true },
      });
      if (!row)
        throw new Phase33StoryError('STORY_V2_QUEST_NOT_FOUND_PROGRESS');
      if (row.status === 'CLAIMED' || row.claimedAt !== null) {
        throw new Phase33StoryError('STORY_V2_QUEST_ALREADY_CLAIMED');
      }
      if (row.status !== 'COMPLETED') {
        throw new Phase33StoryError('STORY_V2_QUEST_NOT_COMPLETED');
      }

      const claimedAt = new Date();
      // Phase 33.4 — Set reset window for daily/weekly quests.
      const windowStart = (def.kind === 'daily' || def.kind === 'weekly') ? claimedAt : null;
      const windowEnd = def.kind === 'daily'
        ? nextUTCDayStart(claimedAt)
        : def.kind === 'weekly'
          ? nextUTCMondayStart(claimedAt)
          : null;
      const upd = await tx.characterStoryV2QuestProgress.updateMany({
        where: { id: row.id, status: 'COMPLETED', claimedAt: null },
        data: { status: 'CLAIMED', claimedAt, windowStart, windowEnd },
      });
      if (upd.count !== 1) {
        throw new Phase33StoryError('STORY_V2_QUEST_ALREADY_CLAIMED');
      }

      const r = phase33RuntimeRewards(def);
      const linhThach = r.linhThach ?? 0;
      const exp = r.exp ?? 0;
      const congHien = r.congHien ?? 0;

      if (linhThach > 0) {
        await this.currency.applyTx(tx, {
          characterId,
          currency: CurrencyKind.LINH_THACH,
          delta: BigInt(linhThach),
          reason: 'STORY_V2_QUEST_CLAIM',
          refType: 'Phase33Quest',
          refId: questKey,
        });
      }
      if (exp > 0) {
        await tx.character.update({
          where: { id: characterId },
          data: { exp: { increment: BigInt(exp) } },
        });
      }
      if (congHien > 0) {
        await tx.character.update({
          where: { id: characterId },
          data: { congHien: { increment: congHien } },
        });
      }

      const itemsGranted: Array<{ itemKey: string; qty: number }> = [];
      if (r.items && r.items.length > 0) {
        const items = r.items.map((i) => ({ itemKey: i.itemKey, qty: i.qty }));
        await this.inventory.grantTx(tx, characterId, items, {
          reason: 'STORY_V2_QUEST_CLAIM',
          refType: 'Phase33Quest',
          refId: questKey,
        });
        itemsGranted.push(...items);
      }

      const affinityGranted: Array<{ npcKey: string; delta: number }> = [];
      if (r.affinity && r.affinity.length > 0) {
        for (const a of r.affinity) {
          if (!npcByKey(a.npcKey)) continue;
          await this.npcAffinity.addAffinityTx(tx, {
            characterId,
            npcKey: a.npcKey,
            delta: a.delta,
            source: 'QUEST_REWARD',
          });
          affinityGranted.push({ npcKey: a.npcKey, delta: a.delta });
        }
      }

      // Apply story flags vào chapter row (additive set).
      const storyFlags = r.storyFlags ?? [];
      if (storyFlags.length > 0) {
        const chapRow =
          await tx.characterStoryV2ChapterProgress.findUnique({
            where: {
              characterId_chapKey: { characterId, chapKey: def.chapKey },
            },
            select: { id: true, storyFlags: true },
          });
        if (chapRow) {
          const existing = new Set(readStoryFlags(chapRow.storyFlags));
          for (const f of storyFlags) existing.add(f);
          await tx.characterStoryV2ChapterProgress.update({
            where: { id: chapRow.id },
            data: {
              storyFlags: Array.from(existing) as Prisma.InputJsonValue,
            },
          });
        }
      }

      // Increment mainQuestsCompletedCount nếu quest là MAIN.
      if (def.kind === 'main') {
        await tx.characterStoryV2ChapterProgress.updateMany({
          where: { characterId, chapKey: def.chapKey },
          data: {
            mainQuestsCompletedCount: { increment: 1 },
            ...(questKey.endsWith('_main_05') ? { status: 'COMPLETED', completedAt: claimedAt } : {}),
          },
        });
      }

      // Audit row.
      await tx.characterStoryV2RewardClaim.create({
        data: {
          characterId,
          questKey,
          linhThachGranted: BigInt(linhThach),
          tienNgocGranted: 0,
          expGranted: BigInt(exp),
          congHienGranted: congHien,
          itemsGranted: itemsGranted as Prisma.InputJsonValue,
          affinityGranted: affinityGranted as Prisma.InputJsonValue,
          claimedAt,
        },
      });

      return {
        questKey,
        claimedAt,
        granted: {
          linhThach,
          exp,
          congHien,
          items: itemsGranted,
          affinity: affinityGranted,
          storyFlags,
        },
      };
    });
  }

  /**
   * Phase 33.3 — World Objective Deep Wire. Fail-soft hook gọi từ
   * `DungeonRunService` / `CombatService` / `StoryDungeonService` /
   * `BossService` / `InventoryService` khi người chơi kill monster,
   * collect item, clear dungeon, hoặc defeat boss.
   *
   * Mirror Phase 12 `QuestService.track` pattern: tìm các quest ACCEPTED
   * có step `kind === kind && targetType === targetType && targetId === targetId`,
   * tăng `stepProgress[step.id]` lên min(step.count, cur + amount), auto-flip
   * COMPLETED nếu all-steps done.
   *
   * `progressQuest()` user-facing vẫn block auto-track kinds (player KHÔNG
   * self-track combat — runtime auto-hook).
   *
   * No-op nếu user chưa accept quest có step match.
   */
  async track(
    characterId: string,
    kind: 'kill' | 'collect' | 'dungeon_clear' | 'boss_defeat',
    targetType: Phase33QuestStepDef['targetType'],
    targetId: string,
    amount = 1,
  ): Promise<void> {
    if (!Number.isSafeInteger(amount) || amount <= 0) return;
    const matchingSteps = EVENT_QUEST_STEPS.get(`${kind}:${targetType}:${targetId}`);
    if (!matchingSteps) return;

    const rows = await this.prisma.characterStoryV2QuestProgress.findMany({
      where: {
        characterId,
        questKey: { in: [...matchingSteps.keys()] },
        status: 'ACCEPTED',
      },
    });
    for (const row of rows) {
      const def = phase33QuestByKey(row.questKey);
      if (!def) continue;
      await this.advanceSteps(row, def, matchingSteps.get(row.questKey) ?? [], amount);
    }
  }

  /* ─────────────── internal helpers ───────────────── */

  private async hasNhanGioiEpilogue(characterId: string): Promise<boolean> {
    const [epilogue, existingStory] = await Promise.all([
      this.prisma.questProgress.findUnique({
        where: { characterId_questKey: { characterId, questKey: LAST_NHAN_GIOI_QUEST } },
        select: { status: true },
      }),
      this.prisma.characterStoryV2QuestProgress.findFirst({
        where: { characterId, status: { in: ['ACCEPTED', 'COMPLETED', 'CLAIMED'] } },
        select: { id: true },
      }),
    ]);
    return !!existingStory || epilogue?.status === 'COMPLETED' || epilogue?.status === 'CLAIMED';
  }

  private async advanceSteps(
    initialRow: CharacterStoryV2QuestProgress,
    def: Phase33QuestDef,
    steps: readonly Phase33QuestStepDef[],
    amount: number,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<boolean> {
    let row: CharacterStoryV2QuestProgress | null = initialRow;
    while (row?.status === 'ACCEPTED' && row.acceptedAt?.getTime() === initialRow.acceptedAt?.getTime()) {
      const progress = readStepProgress(row.stepProgress);
      let changed = false;
      for (const step of steps) {
        const current = progress[step.id] ?? 0;
        const count = phase33RuntimeStep(def.chapKey, step).count;
        if (current >= count) continue;
        progress[step.id] = Math.min(count, current + amount);
        changed = true;
      }
      const completed = isAllStepsDone(def, progress);
      if (!changed && !completed) return false;

      const updated = await db.characterStoryV2QuestProgress.updateMany({
        where: {
          id: row.id,
          status: 'ACCEPTED',
          acceptedAt: row.acceptedAt,
          stepProgress: { equals: row.stepProgress === null ? Prisma.JsonNull : row.stepProgress },
        },
        data: {
          stepProgress: progress as Prisma.InputJsonValue,
          ...(completed ? { status: 'COMPLETED', completedAt: new Date() } : {}),
        },
      });
      if (updated.count === 1) return completed;
      row = await db.characterStoryV2QuestProgress.findUnique({ where: { id: row.id } });
    }
    return false;
  }

  /**
   * Phase 33.4 — Reset expired daily/weekly quests.
   *
   * Find all CLAIMED quests with `windowEnd IS NOT NULL` AND `windowEnd <= now()`.
   * Reset to AVAILABLE: clear status, stepProgress, acceptedAt, completedAt,
   * claimedAt, windowStart, windowEnd. Player can re-accept + re-claim.
   *
   * Called by `StoryV2ResetProcessor` every 10 minutes via BullMQ.
   */
  async resetExpiredQuests(): Promise<number> {
    const now = new Date();
    const result = await this.prisma.characterStoryV2QuestProgress.updateMany({
      where: {
        status: 'CLAIMED',
        windowEnd: { not: null, lte: now },
      },
      data: {
        status: 'AVAILABLE',
        stepProgress: {},
        acceptedAt: null,
        completedAt: null,
        claimedAt: null,
        windowStart: null,
        windowEnd: null,
      },
    });
    return result.count;
  }
}

/* ─────────────────────── build view ──────────────────────── */

function readChoiceFlags(flags?: Prisma.JsonValue) {
  return flags && typeof flags === 'object' && !Array.isArray(flags) ? flags : {};
}

function choiceFlag(def: Phase33QuestDef, step: Phase33QuestStepDef): string {
  return `story_v2_choice_${def.questKey}_${step.id}`;
}

function priorDecision(def: Phase33QuestDef, flags: ReturnType<typeof readChoiceFlags>) {
  if (!def.questKey.endsWith('_main_04') && !def.questKey.endsWith('_main_05')) return undefined;
  const briefing = phase33QuestByKey(`q_${def.chapKey}_main_03`);
  const step = briefing?.steps.find((candidate) => candidate.choiceOptions?.length);
  if (!briefing || !step) return undefined;
  return step.choiceOptions?.find((choice) => choice.key === flags[choiceFlag(briefing, step)]);
}

function buildQuestView(
  def: Phase33QuestDef,
  row: {
    status: string;
    stepProgress: Prisma.JsonValue;
    acceptedAt: Date | null;
    completedAt: Date | null;
    claimedAt: Date | null;
  },
  storyFlags?: Prisma.JsonValue,
): Phase33QuestView {
  const progress = readStepProgress(row.stepProgress);
  const choiceFlags = readChoiceFlags(storyFlags);
  const steps: Phase33QuestStepView[] = def.steps.map((source) => {
    const step = phase33RuntimeStep(def.chapKey, source);
    return {
      id: step.id,
      kind: step.kind,
      description: step.descriptionVi,
      descriptionEn: step.descriptionEn,
      targetType: step.targetType,
      targetId: step.targetId,
      dungeonKey: step.dungeonKey,
      choiceOptions: step.choiceOptions,
      selectedChoiceKey: step.choiceOptions?.find((choice) =>
        choice.key === choiceFlags[choiceFlag(def, step)],
      )?.key,
      count: step.count,
      currentCount: Math.min(step.count, progress[step.id] ?? 0),
      done: (progress[step.id] ?? 0) >= step.count,
    };
  });
  return {
    questKey: def.questKey,
    kind: def.kind,
    chapKey: def.chapKey,
    volumeKey: def.volumeKey,
    titleVi: def.titleVi,
    titleEn: def.titleEn,
    descriptionVi: def.descriptionVi,
    descriptionEn: def.descriptionEn,
    giverNpcKey: def.giverNpcKey,
    requiredRealmKey: def.requiredRealmKey,
    requiredRealmOrder: def.requiredRealmOrder,
    prerequisiteQuestKey: def.prerequisiteQuestKey,
    optionalChapterReflection: def.optionalChapterReflection,
    priorDecision: priorDecision(def, choiceFlags),
    status: row.status as Phase33QuestStatus,
    steps,
    completable: isAllStepsDone(def, progress),
    acceptedAt: row.acceptedAt?.toISOString() ?? null,
    completedAt: row.completedAt?.toISOString() ?? null,
    claimedAt: row.claimedAt?.toISOString() ?? null,
    rewards: phase33RuntimeRewards(def),
  };
}

// Avoid unused import warning: STORY_QUEST_EXPANSION/phase33DialoguesForQuest
// are exposed for tests + future PR C consumption.
void STORY_QUEST_EXPANSION;
void phase33DialoguesForQuest;
