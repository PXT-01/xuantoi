/**
 * Phase 33.0 — Tu Tiên Lộ Quyển II–IV quest expansion catalog.
 *
 * Catalog static cho tất cả quest mở rộng từ Chap 9–27. Tuân thủ cấu trúc:
 *   - Mỗi chap có 5 main quest (`q_chXX_main_01..05`) đẩy breakthrough cảnh giới.
 *   - 3 side quest (`q_chXX_side_01..03`) sâu hơn NPC / gameplay.
 *   - 1 hidden quest (`q_chXX_hidden_01`) gắn cơ duyên (affinity/flag/karma).
 *   - 1 daily quest (`q_chXX_daily_01`) — cap 1 lần/ngày sau khi clear chap.
 *   - 1 weekly quest (`q_chXX_weekly_01`) — cap 1 lần/tuần sau khi clear chap.
 *
 * Reward cap theo `Phase33RewardPolicyKey`:
 *   - quyen_ii: main ≤ 4_000 linhThach, side ≤ 1_800, hidden ≤ 2_500
 *   - quyen_iii: main ≤ 7_500 linhThach, side ≤ 3_200, hidden ≤ 4_500
 *   - quyen_iv: main ≤ 12_000 linhThach, side ≤ 5_500, hidden ≤ 7_500
 *
 * Layer này KHÔNG bơm reward trực tiếp; mọi grant đi qua RewardLedger ở runtime
 * service (Phase 33 follow-up). Catalog chỉ khai báo `rewards` để UI hiển thị
 * và để service áp ledger idempotent.
 *
 * Test: `story-quest-expansion.test.ts` enforce 95 main / 57 side / 19 hidden /
 * 19 daily / 19 weekly, key unique, NPC/boss/region/dungeon refs resolve, reward
 * cap, daily/weekly cap.
 */

import { npcByKey } from './npcs';
import type { QuestChoiceOption } from './quests';
import { STORY_CHAPTERS_V2, phase33ChapterStory } from './story-chapters-quyen-ii-iv';
import type { Phase33RewardPolicyKey } from './story-chapters-quyen-ii-iv';

export type Phase33QuestKind = 'main' | 'side' | 'hidden' | 'daily' | 'weekly' | 'branch';

/**
 * Phase 33.0B — reward tier theo `requiredRealmOrder` để reward scale mịn hơn
 * trong cùng một Volume. Multiplier áp lên base policy của Volume; kết quả luôn
 * clamp dưới `volume_cap` để không phá test reward cap hiện hữu.
 */
export type Phase33RewardTier =
  | 't1_early'
  | 't2_mid'
  | 't3_late'
  | 't4_thanh'
  | 't5_thien_dao'
  | 't6_ban_nguyen'
  | 't7_endgame';

export type Phase33StepKind =
  | 'talk'
  | 'kill'
  | 'collect'
  | 'explore'
  | 'choice'
  | 'dungeon_clear'
  | 'boss_defeat'
  | 'flag_set';

export type Phase33TargetType =
  | 'npc'
  | 'monster'
  | 'item'
  | 'region'
  | 'choice'
  | 'dungeon'
  | 'boss'
  | 'flag';

export interface Phase33QuestStepDef {
  id: string;
  kind: Phase33StepKind;
  targetType: Phase33TargetType;
  /** ID phụ thuộc `targetType`. */
  targetId: string;
  count: number;
  descriptionVi: string;
  descriptionEn: string;
  choiceOptions?: readonly QuestChoiceOption[];
}

export interface Phase33ItemReward {
  itemKey: string;
  qty: number;
  /** Bind on pickup. Mặc định `true` cho main reward. */
  bind?: boolean;
}

export interface Phase33AffinityDelta {
  npcKey: string;
  delta: number;
}

export interface Phase33FactionDelta {
  factionKey: string;
  delta: number;
}

export interface Phase33QuestReward {
  linhThach?: number;
  exp?: number;
  congHien?: number;
  items?: readonly Phase33ItemReward[];
  affinity?: readonly Phase33AffinityDelta[];
  faction?: readonly Phase33FactionDelta[];
  storyFlags?: readonly string[];
}

export interface Phase33QuestDef {
  questKey: string;
  kind: Phase33QuestKind;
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
  /** Post-clear scenes retained under their original quest keys for returning players. */
  optionalChapterReflection?: true;
  /** Story flag cần bật để mở quest này (hidden quest dùng nhiều). */
  requiredStoryFlags: readonly string[];
  /** Hidden quest đôi khi gate bằng affinity NPC. */
  requiredAffinityNpcKey: string | null;
  requiredAffinityScore: number | null;
  steps: readonly Phase33QuestStepDef[];
  rewards: Phase33QuestReward;
  rewardPolicyKey: Phase33RewardPolicyKey;
  /** Daily quest cap. Null nếu không phải daily. */
  dailyCap: number | null;
  /** Weekly quest cap. Null nếu không phải weekly. */
  weeklyCap: number | null;
  /** Trigger UI tooltip cho hidden quest. */
  hiddenTriggerHintVi: string | null;
  hiddenTriggerHintEn: string | null;
  loreSummaryVi: string;
  loreSummaryEn: string;
}

/* ─────────────────────────── builders ─────────────────────────── */

interface Phase33ChapterTemplate {
  chapKey: string;
  chapNumber: number;
  volumeKey: string;
  realmKey: string;
  realmOrder: number;
  rewardPolicyKey: Phase33RewardPolicyKey;
  primaryNpc: string;
  secondaryNpc: string;
  hiddenNpc: string;
  boss: string;
  storyDungeon: string;
  region: string;
  monster: string;
  collectItem: string;
  mainRewardItem: string;
  sideRewardItem: string;
  hiddenRewardItem: string;
  dailyRewardItem: string;
  weeklyRewardItem: string;
  mainTitleVi: string;
  mainTitleEn: string;
  hiddenHintVi: string;
  hiddenHintEn: string;
  storyFlagIntro: string;
  storyFlagCleared: string;
  storyFlagHidden: string;
  affinityNpcForHidden: string;
  affinityScore: number;
}

interface Phase33RewardCapDef {
  main: number;
  side: number;
  /** Branch cap = side * 0.8 (Phase 33.0B). */
  branch: number;
  hidden: number;
  daily: number;
  weekly: number;
  exp: number;
}

const REWARD_CAP: Record<Phase33RewardPolicyKey, Phase33RewardCapDef> = {
  reward_policy_quyen_ii: { main: 4_000, side: 1_800, branch: 1_440, hidden: 2_500, daily: 350, weekly: 1_500, exp: 4_500 },
  reward_policy_quyen_iii: { main: 7_500, side: 3_200, branch: 2_560, hidden: 4_500, daily: 600, weekly: 2_800, exp: 8_500 },
  reward_policy_quyen_iv: { main: 12_000, side: 5_500, branch: 4_400, hidden: 7_500, daily: 1_000, weekly: 4_500, exp: 14_000 },
};

const TIER_MULTIPLIER: Record<Phase33RewardTier, number> = {
  t1_early: 0.85,
  t2_mid: 1.0,
  t3_late: 1.15,
  t4_thanh: 1.0,
  t5_thien_dao: 1.2,
  t6_ban_nguyen: 1.0,
  t7_endgame: 1.2,
};

/** Realm order → reward tier (Phase 33.0B). */
export function getStoryRewardTierForRealmOrder(order: number): Phase33RewardTier {
  if (order <= 10) return 't1_early';
  if (order <= 13) return 't2_mid';
  if (order <= 16) return 't3_late';
  if (order <= 19) return 't4_thanh';
  if (order <= 21) return 't5_thien_dao';
  if (order <= 24) return 't6_ban_nguyen';
  return 't7_endgame';
}

function tierMultiplierFor(realmOrder: number): number {
  return TIER_MULTIPLIER[getStoryRewardTierForRealmOrder(realmOrder)];
}

/** Reward budget linhThach cho 1 quest theo chapter + kind (Phase 33.0B helper). */
export function getStoryRewardBudgetForChapter(
  chapKey: string,
  kind: Phase33QuestKind,
): number {
  const chapter = STORY_CHAPTERS_V2.find((c) => c.chapKey === chapKey);
  if (!chapter) return 0;
  const cap = REWARD_CAP[chapter.rewardPolicyKey];
  const mult = tierMultiplierFor(chapter.requiredRealmOrder);
  const raw =
    kind === 'main' ? cap.main
    : kind === 'side' ? cap.side
    : kind === 'branch' ? cap.branch
    : kind === 'hidden' ? cap.hidden
    : kind === 'daily' ? cap.daily
    : cap.weekly;
  // Always clamp under per-kind volume cap so PR A doesn't break reward cap test.
  return Math.min(raw, Math.floor(raw * mult));
}

function nameOfNpc(npcKey: string): string {
  return npcByKey(npcKey)?.name ?? 'Người dẫn đường';
}

function mainQuestsFor(t: Phase33ChapterTemplate): readonly Phase33QuestDef[] {
  const cap = REWARD_CAP[t.rewardPolicyKey];
  const padded = String(t.chapNumber).padStart(2, '0');
  const baseRewardLinhThach = Math.floor(cap.main * 0.45);
  const baseRewardExp = Math.floor(cap.exp * 0.4);
  const flagsIntro = [t.storyFlagIntro];
  const flagsCleared = [t.storyFlagCleared];
  const story = phase33ChapterStory(t.chapKey);
  const primaryName = nameOfNpc(t.primaryNpc);
  const secondaryName = nameOfNpc(t.secondaryNpc);
  const witnessName = nameOfNpc(t.hiddenNpc);

  function step(
    seq: number,
    kind: Phase33StepKind,
    targetType: Phase33TargetType,
    targetId: string,
    count: number,
    descVi: string,
    descEn: string,
  ): Phase33QuestStepDef {
    return {
      id: `step_${seq}`,
      kind,
      targetType,
      targetId,
      count,
      descriptionVi: descVi,
      descriptionEn: descEn,
    };
  }

  const q1: Phase33QuestDef = {
    questKey: `q_ch${padded}_main_01`,
    kind: 'main',
    chapKey: t.chapKey,
    volumeKey: t.volumeKey,
    titleVi: `${t.mainTitleVi} — Biến cố`,
    titleEn: `${t.mainTitleEn} — The First Sign`,
    descriptionVi: story.setup[0],
    descriptionEn: story.setup[1],
    giverNpcKey: t.primaryNpc,
    requiredRealmKey: t.realmKey,
    requiredRealmOrder: t.realmOrder,
    prerequisiteQuestKey: t.chapNumber === 9
      ? null
      : `q_ch${String(t.chapNumber - 1).padStart(2, '0')}_main_05`,
    requiredStoryFlags: [],
    requiredAffinityNpcKey: null,
    requiredAffinityScore: null,
    steps: [
      step(
        1,
        'talk',
        'npc',
        t.primaryNpc,
        1,
        `Gặp ${primaryName} để nghe chuyện vừa xảy ra.`,
        `Meet ${primaryName} to hear what happened.`,
      ),
      step(
        2,
        'flag_set',
        'flag',
        t.storyFlagIntro,
        1,
        'Ghi lại điều cần làm trước khi lên đường.',
        'Write down what needs doing before you leave.',
      ),
    ],
    rewards: {
      linhThach: Math.floor(baseRewardLinhThach * 0.5),
      exp: Math.floor(baseRewardExp * 0.5),
      congHien: 8,
      storyFlags: flagsIntro,
      affinity: [{ npcKey: t.primaryNpc, delta: 4 }],
    },
    rewardPolicyKey: t.rewardPolicyKey,
    dailyCap: null,
    weeklyCap: null,
    hiddenTriggerHintVi: null,
    hiddenTriggerHintEn: null,
    loreSummaryVi: story.setup[0],
    loreSummaryEn: story.setup[1],
  };

  const q2: Phase33QuestDef = {
    questKey: `q_ch${padded}_main_02`,
    kind: 'main',
    chapKey: t.chapKey,
    volumeKey: t.volumeKey,
    titleVi: `${t.mainTitleVi} — Lần dấu`,
    titleEn: `${t.mainTitleEn} — Trace the Threads`,
    descriptionVi: story.lead[0],
    descriptionEn: story.lead[1],
    giverNpcKey: t.primaryNpc,
    requiredRealmKey: t.realmKey,
    requiredRealmOrder: t.realmOrder,
    prerequisiteQuestKey: q1.questKey,
    requiredStoryFlags: [t.storyFlagIntro],
    requiredAffinityNpcKey: null,
    requiredAffinityScore: null,
    steps: [
      step(
        1,
        'explore',
        'region',
        t.region,
        1,
        'Đến nơi có dấu vết và khảo sát khu vực.',
        'Travel to the site and survey the area.',
      ),
      step(
        2,
        'kill',
        'monster',
        t.monster,
        6,
        'Dẹp những kẻ đang chắn đường tới vật chứng.',
        'Defeat the foes blocking access to the evidence.',
      ),
      step(
        3,
        'collect',
        'item',
        t.collectItem,
        2,
        `Thu hồi vật chứng quan trọng.`,
        `Collect key evidence.`,
      ),
    ],
    rewards: {
      linhThach: Math.floor(baseRewardLinhThach * 0.6),
      exp: Math.floor(baseRewardExp * 0.7),
      congHien: 10,
      affinity: [{ npcKey: t.primaryNpc, delta: 3 }],
    },
    rewardPolicyKey: t.rewardPolicyKey,
    dailyCap: null,
    weeklyCap: null,
    hiddenTriggerHintVi: null,
    hiddenTriggerHintEn: null,
    loreSummaryVi: story.lead[0],
    loreSummaryEn: story.lead[1],
  };

  const q3: Phase33QuestDef = {
    questKey: `q_ch${padded}_main_03`,
    kind: 'main',
    chapKey: t.chapKey,
    volumeKey: t.volumeKey,
    titleVi: `${t.mainTitleVi} — Bàn kế`,
    titleEn: `${t.mainTitleEn} — Council`,
    descriptionVi: story.decision[0],
    descriptionEn: story.decision[1],
    giverNpcKey: t.secondaryNpc,
    requiredRealmKey: t.realmKey,
    requiredRealmOrder: t.realmOrder,
    prerequisiteQuestKey: q2.questKey,
    requiredStoryFlags: [t.storyFlagIntro],
    requiredAffinityNpcKey: null,
    requiredAffinityScore: null,
    steps: [
      step(
        1,
        'talk',
        'npc',
        t.secondaryNpc,
        1,
        `Đưa vật chứng cho ${secondaryName} và bàn đường đi.`,
        `Show ${secondaryName} the evidence and discuss how to proceed.`,
      ),
      {
        ...step(
          2,
          'choice',
          'choice',
          `choice_ch${padded}_main_03_approach`,
          1,
          'Chọn cách ngươi muốn tiến hành.',
          'Choose how you wish to proceed.',
        ),
        choiceOptions: story.approaches,
      },
    ],
    rewards: {
      linhThach: Math.floor(baseRewardLinhThach * 0.55),
      exp: Math.floor(baseRewardExp * 0.65),
      congHien: 9,
      affinity: [
        { npcKey: t.secondaryNpc, delta: 4 },
        { npcKey: t.primaryNpc, delta: 2 },
      ],
    },
    rewardPolicyKey: t.rewardPolicyKey,
    dailyCap: null,
    weeklyCap: null,
    hiddenTriggerHintVi: null,
    hiddenTriggerHintEn: null,
    loreSummaryVi: story.decision[0],
    loreSummaryEn: story.decision[1],
  };

  const q4: Phase33QuestDef = {
    questKey: `q_ch${padded}_main_04`,
    kind: 'main',
    chapKey: t.chapKey,
    volumeKey: t.volumeKey,
    titleVi: `${t.mainTitleVi} — Vượt thử thách`,
    titleEn: `${t.mainTitleEn} — The Trial`,
    descriptionVi: story.trial[0],
    descriptionEn: story.trial[1],
    giverNpcKey: t.primaryNpc,
    requiredRealmKey: t.realmKey,
    requiredRealmOrder: t.realmOrder,
    prerequisiteQuestKey: q3.questKey,
    requiredStoryFlags: [t.storyFlagIntro],
    requiredAffinityNpcKey: null,
    requiredAffinityScore: null,
    steps: [
      step(
        1,
        'dungeon_clear',
        'dungeon',
        t.storyDungeon,
        1,
        story.trial[0],
        story.trial[1],
      ),
    ],
    rewards: {
      linhThach: Math.floor(baseRewardLinhThach * 0.85),
      exp: Math.floor(baseRewardExp * 0.95),
      congHien: 14,
      items: [{ itemKey: t.mainRewardItem, qty: 1, bind: true }],
      affinity: [{ npcKey: t.primaryNpc, delta: 4 }],
    },
    rewardPolicyKey: t.rewardPolicyKey,
    dailyCap: null,
    weeklyCap: null,
    hiddenTriggerHintVi: null,
    hiddenTriggerHintEn: null,
    loreSummaryVi: story.trial[0],
    loreSummaryEn: story.trial[1],
  };

  const q5: Phase33QuestDef = {
    questKey: `q_ch${padded}_main_05`,
    kind: 'main',
    chapKey: t.chapKey,
    volumeKey: t.volumeKey,
    titleVi: `${t.mainTitleVi} — Hồi kết`,
    titleEn: `${t.mainTitleEn} — Climax`,
    descriptionVi: `Đã tới chỗ đối thủ giữ lối. ${story.trial[0]}`,
    descriptionEn: `The last opponent bars the way. ${story.trial[1]}`,
    giverNpcKey: t.primaryNpc,
    requiredRealmKey: t.realmKey,
    requiredRealmOrder: t.realmOrder,
    prerequisiteQuestKey: q4.questKey,
    requiredStoryFlags: [t.storyFlagIntro],
    requiredAffinityNpcKey: null,
    requiredAffinityScore: null,
    steps: [
      step(
        1,
        'boss_defeat',
        'boss',
        t.boss,
        1,
        'Thắng trận cuối cùng.',
        'Win the final battle.',
      ),
      step(
        2,
        'flag_set',
        'flag',
        t.storyFlagCleared,
        1,
        'Ghi lại kết quả trận cuối vào hành trình.',
        'Record the outcome of the final battle in your journal.',
      ),
    ],
    rewards: {
      linhThach: cap.main,
      exp: cap.exp,
      congHien: 22,
      items: [{ itemKey: t.mainRewardItem, qty: 1, bind: true }],
      storyFlags: flagsCleared,
      affinity: [{ npcKey: t.primaryNpc, delta: 6 }],
    },
    rewardPolicyKey: t.rewardPolicyKey,
    dailyCap: null,
    weeklyCap: null,
    hiddenTriggerHintVi: null,
    hiddenTriggerHintEn: null,
    loreSummaryVi: story.payoff[0],
    loreSummaryEn: story.payoff[1],
  };

  /* ── Phase 33.0B — extra main beats q6..q16 (post-boss aftermath → next chapter seed). ── */

  const tierMult = tierMultiplierFor(t.realmOrder);
  const mainBudget = Math.min(cap.main, Math.floor(cap.main * tierMult));
  const expBudget = Math.min(cap.exp, Math.floor(cap.exp * tierMult));

  function mkExtraMain(
    seq: number,
    titleViSuffix: string,
    titleEnSuffix: string,
    descVi: string,
    descEn: string,
    giverNpc: string,
    prereqKey: string,
    steps: readonly Phase33QuestStepDef[],
    rewardFactor: number,
    extraAffinity: readonly Phase33AffinityDelta[],
    flagSet: string | null,
    loreVi: string,
    loreEn: string,
  ): Phase33QuestDef {
    const linhThach = Math.min(mainBudget, Math.floor(mainBudget * rewardFactor));
    const exp = Math.min(expBudget, Math.floor(expBudget * rewardFactor));
    return {
      questKey: `q_ch${padded}_main_${String(seq).padStart(2, '0')}`,
      kind: 'main',
      chapKey: t.chapKey,
      volumeKey: t.volumeKey,
      titleVi: `${t.mainTitleVi} — Dư âm: ${titleViSuffix}`,
      titleEn: `${t.mainTitleEn} — Aftermath: ${titleEnSuffix}`,
      descriptionVi: descVi,
      descriptionEn: descEn,
      giverNpcKey: giverNpc,
      requiredRealmKey: t.realmKey,
      requiredRealmOrder: t.realmOrder,
      prerequisiteQuestKey: prereqKey,
      optionalChapterReflection: true,
      requiredStoryFlags: [t.storyFlagIntro],
      requiredAffinityNpcKey: null,
      requiredAffinityScore: null,
      steps,
      rewards: {
        linhThach,
        exp,
        congHien: 6 + seq,
        affinity: extraAffinity,
        ...(flagSet ? { storyFlags: [flagSet] } : {}),
      },
      rewardPolicyKey: t.rewardPolicyKey,
      dailyCap: null,
      weeklyCap: null,
      hiddenTriggerHintVi: null,
      hiddenTriggerHintEn: null,
      loreSummaryVi: loreVi,
      loreSummaryEn: loreEn,
    };
  }

  const flagAftermath = `flag_ch${padded}_aftermath`;
  const flagInnerTested = `flag_ch${padded}_inner_tested`;
  const flagSecretDoor = `flag_ch${padded}_secret_door`;
  const flagSectDispute = `flag_ch${padded}_sect_dispute`;
  const flagFiveElements = `flag_ch${padded}_ngu_hanh`;
  const flagNextSeed = `flag_ch${padded}_next_seed`;

  const q6 = mkExtraMain(
    6,
    'Đường cho người trở lại',
    'A Road Back',
    `${story.payoff[0]} ${primaryName} nhờ ngươi trở lại dọn lối cho những người đến sau.`,
    `${story.payoff[1]} ${primaryName} asks you to clear the way for those coming back.`,
    t.primaryNpc,
    `q_ch${padded}_main_05`,
    [
      step(1, 'kill', 'monster', t.monster, 4, 'Dẹp những kẻ cản lối về.', 'Clear the foes blocking the return road.'),
      step(2, 'collect', 'item', t.collectItem, 1, `Lượm tang vật còn sót.`, `Pick up the last evidence.`),
      step(3, 'flag_set', 'flag', flagAftermath, 1, 'Đánh dấu đoạn đường đã thông.', 'Mark the reopened stretch.'),
    ],
    0.55,
    [{ npcKey: t.primaryNpc, delta: 2 }],
    flagAftermath,
    'Chỗ người ta từng tránh nay có đường đi lại.',
    'People can return to a place they once had to avoid.',
  );

  const q7 = mkExtraMain(
    7,
    'Tâm ma thoáng hiện',
    'Inner Demon Glimpse',
    `${primaryName} thấy một ý nghĩ cũ quay lại mỗi lần nhắc đến trận vừa qua. Hãy nghe ông kể trước khi quyết định giữ nó cho riêng mình hay nhờ một người cùng gánh.`,
    `${primaryName} sees an old thought return whenever the battle is mentioned. Hear its story before deciding whether to carry it alone or ask someone to share it.`,
    t.primaryNpc,
    `q_ch${padded}_main_06`,
    [
      step(1, 'talk', 'npc', t.primaryNpc, 1, `Nghe ${primaryName} kể điều còn vướng lại.`, `Hear what is still troubling ${primaryName}.`),
      step(2, 'choice', 'choice', `choice_ch${padded}_main_07_demon`, 1, 'Chọn cách đối diện với ý nghĩ cũ.', 'Choose how to face the old thought.'),
      step(3, 'flag_set', 'flag', flagInnerTested, 1, 'Ghi lại điều ngươi đã chọn giữ.', 'Record what you chose to carry.'),
    ],
    0.5,
    [{ npcKey: t.primaryNpc, delta: 3 }],
    flagInnerTested,
    'Một ý nghĩ từ trận vừa qua vẫn còn cần lời giải.',
    'A thought from the battle still asks for an answer.',
  );

  const q8 = mkExtraMain(
    8,
    'Đồng đạo thử lửa',
    'Ally Trial',
    `${secondaryName} đề nghị quay lại chỗ dấu vết được tìm thấy. Cùng đi để xem còn ai bị bỏ lại sau lần trước.`,
    `${secondaryName} proposes returning to where you found the trail. Go together and see whether anyone was left behind.`,
    t.secondaryNpc,
    `q_ch${padded}_main_07`,
    [
      step(1, 'explore', 'region', t.region, 1, `Khảo sát lối cũ cùng ${secondaryName}.`, `Survey the old path with ${secondaryName}.`),
      step(2, 'kill', 'monster', t.monster, 5, 'Dẹp đám đang phục bên đường.', 'Defeat the foes waiting in ambush.'),
      step(3, 'collect', 'item', t.collectItem, 1, `Lượm vật tế đạo.`, `Pick a daoist token.`),
    ],
    0.55,
    [{ npcKey: t.secondaryNpc, delta: 4 }],
    null,
    'Hai người mang về một dấu vết mà lần trước chưa ai kịp nhìn.',
    'Two companions bring back a trace neither had time to see before.',
  );

  const q9 = mkExtraMain(
    9,
    'Xung đột tông môn',
    'Sect Dispute',
    `Hai nhóm đều nhận mình có quyền giữ lối vừa mở. ${primaryName} mời ngươi nghe ai đã tới đó và họ đang bảo vệ điều gì.`,
    `Two groups claim the reopened road. ${primaryName} asks you to hear who came to it and what they were protecting.`,
    t.primaryNpc,
    `q_ch${padded}_main_08`,
    [
      step(1, 'talk', 'npc', t.primaryNpc, 1, `Nghe ${primaryName} thuật lại lời hai bên.`, `Hear ${primaryName}'s account of both claims.`),
      step(2, 'kill', 'monster', t.monster, 3, `Trấn áp đám hộ vệ tông môn nhỏ.`, `Put down the minor sect guards.`),
      step(3, 'choice', 'choice', `choice_ch${padded}_main_09_sect`, 1, 'Chọn cách phân trách nhiệm giữ lối.', 'Decide who will be responsible for the road.'),
      step(4, 'flag_set', 'flag', flagSectDispute, 1, 'Ghi lời phân xử cho hai bên cùng biết.', 'Write the decision where both sides can read it.'),
    ],
    0.6,
    [{ npcKey: t.primaryNpc, delta: 3 }],
    flagSectDispute,
    'Trận đã qua, người trong vùng còn phải chia phần việc để giữ lối mở.',
    'The battle is over, and the people who live here still need to share the work of keeping the road open.',
  );

  const q10 = mkExtraMain(
    10,
    'Bí mật địa phương',
    'Local Secret',
    `${witnessName} biết một lối người ta từng dùng khi đường chính đóng. Một dấu còn sót có thể chỉ vì sao họ bỏ lối ấy.`,
    `${witnessName} knows a passage used when the main road was closed. A surviving mark may show why it was abandoned.`,
    t.hiddenNpc,
    `q_ch${padded}_main_09`,
    [
      step(1, 'explore', 'region', t.region, 1, `Tìm lối mà ${witnessName} đã chỉ.`, `Find the passage ${witnessName} pointed out.`),
      step(2, 'collect', 'item', t.collectItem, 1, `Mở khoá chứng vật.`, `Lift the key token.`),
      step(3, 'flag_set', 'flag', flagSecretDoor, 1, 'Ghi vị trí lối khuất.', 'Record the hidden passage.'),
    ],
    0.55,
    [{ npcKey: t.hiddenNpc, delta: 4 }],
    flagSecretDoor,
    'Dấu ở lối cũ xác nhận từng có một đường khác.',
    'A mark on the old passage confirms that there used to be another way.',
  );

  const q11 = mkExtraMain(
    11,
    'Pháp bảo phế tích',
    'Dharma Treasure Ruin',
    `${secondaryName} nhớ một pháp bảo vỡ từng được dùng ở lối khuất. Thu lại các mảnh để biết nó phục vụ người đi đường thế nào.`,
    `${secondaryName} remembers a broken treasure once used on the hidden path. Recover the pieces to learn what it did for travelers.`,
    t.secondaryNpc,
    `q_ch${padded}_main_10`,
    [
      step(1, 'collect', 'item', t.collectItem, 2, `Thu hồi pháp bảo lõi.`, `Recover the core relic.`),
      step(2, 'talk', 'npc', t.secondaryNpc, 1, `Đưa các mảnh cho ${secondaryName} đối chiếu.`, `Bring the pieces to ${secondaryName} for comparison.`),
    ],
    0.55,
    [{ npcKey: t.secondaryNpc, delta: 3 }],
    null,
    'Các mảnh ghép lại thành dụng cụ giúp người qua lối khuất tìm phương hướng.',
    'The pieces form a tool that guided people through the hidden passage.',
  );

  const q12 = mkExtraMain(
    12,
    'Trận pháp Ngũ Hành',
    'Five Elements Array',
    'Dấu trên pháp bảo chỉ năm điểm chắn đường. Hãy kiểm tra trận Ngũ Hành ở lối khuất trước khi người địa phương dùng lại.',
    'The treasure marks five obstructions. Inspect the Five Elements array on the hidden path before local people use it again.',
    t.primaryNpc,
    `q_ch${padded}_main_11`,
    [
      step(1, 'kill', 'monster', t.monster, 4, `Diệt yêu thú phá trận.`, `Slay array-breakers.`),
      step(2, 'explore', 'region', t.region, 1, `Đi đủ năm cửa Ngũ Hành.`, `Walk all five element gates.`),
      step(3, 'flag_set', 'flag', flagFiveElements, 1, 'Xác nhận các cửa thông suốt.', 'Confirm that each gate is passable.'),
    ],
    0.55,
    [{ npcKey: t.primaryNpc, delta: 2 }],
    flagFiveElements,
    'Các điểm từng làm người đi lạc đã có dấu đường.',
    'The points that once misled travelers now have markers.',
  );

  const q13 = mkExtraMain(
    13,
    'Cứu trợ điều tra',
    'Relief Investigation',
    'Người thử lối vừa thông nghe tiếng kêu từ phía ngoài trận. Có người bị thương và một dấu vết cho thấy vì sao họ chọn đường đó.',
    'The first traveler hears a cry beyond the array. Someone is hurt, and there is a clue to why they took that road.',
    t.primaryNpc,
    `q_ch${padded}_main_12`,
    [
      step(1, 'talk', 'npc', t.hiddenNpc, 1, `Nghe ${witnessName} kể vị trí phát tiếng kêu.`, `Ask ${witnessName} where the cry came from.`),
      step(2, 'explore', 'region', t.region, 1, `Lần hiện trường.`, `Survey the site.`),
      step(3, 'choice', 'choice', `choice_ch${padded}_main_13_aid`, 1, `Cứu rồi điều tra hay điều tra rồi cứu.`, `Save then probe or probe then save.`),
    ],
    0.5,
    [{ npcKey: t.hiddenNpc, delta: 3 }],
    null,
    'Lời người được tìm thấy giúp giải thích vì sao lối mới cần thêm một trạm nghỉ.',
    'The rescued traveler’s story explains why the reopened road needs a resting place.',
  );

  const q14 = mkExtraMain(
    14,
    'Đạo tâm thử thách',
    'Dao Heart Trial',
    `${primaryName} hỏi ngươi còn muốn giữ điều gì sau khi người địa phương có thể tự đi lại. Hãy cân lời đáp theo những gì ngươi đã chứng kiến.`,
    `${primaryName} asks what you still wish to protect after the locals can travel on their own. Answer with what you witnessed in mind.`,
    t.primaryNpc,
    `q_ch${padded}_main_13`,
    [
      step(1, 'choice', 'choice', `choice_ch${padded}_main_14_resolve`, 1, `Đối mặt câu hỏi đạo tâm.`, `Face the dao heart question.`),
      step(2, 'flag_set', 'flag', `flag_ch${padded}_dao_heart`, 1, 'Ghi lại câu trả lời của mình.', 'Write down your answer.'),
    ],
    0.5,
    [{ npcKey: t.primaryNpc, delta: 4 }],
    `flag_ch${padded}_dao_heart`,
    'Một câu trả lời dành cho chính mình sau khi việc trước mắt đã xong.',
    'An answer to yourself after the immediate work is done.',
  );

  const q15 = mkExtraMain(
    15,
    'Tôn sư đàm đạo',
    'Master Council',
    `${secondaryName} muốn nghe ${primaryName} nhớ gì về lần mở lối. Hai người đã đứng ở hai phía lúc việc ấy xảy ra.`,
    `${secondaryName} wants to hear what ${primaryName} remembers of the road opening. They were on opposite sides when it happened.`,
    t.secondaryNpc,
    `q_ch${padded}_main_14`,
    [
      step(1, 'talk', 'npc', t.primaryNpc, 1, `Nghe ký ức của ${primaryName}.`, `Hear what ${primaryName} remembers.`),
      step(2, 'talk', 'npc', t.secondaryNpc, 1, `Nghe ký ức của ${secondaryName}.`, `Hear what ${secondaryName} remembers.`),
    ],
    0.5,
    [
      { npcKey: t.primaryNpc, delta: 3 },
      { npcKey: t.secondaryNpc, delta: 3 },
    ],
    null,
    'Hai lời kể bổ sung những điều mỗi người không thấy được.',
    'Two accounts fill in what each person could not see.',
  );

  const q16 = mkExtraMain(
    16,
    'Lời gửi lại',
    'A Parting Word',
    story.handoff[0],
    story.handoff[1],
    t.primaryNpc,
    `q_ch${padded}_main_15`,
    [
      step(1, 'talk', 'npc', t.primaryNpc, 1, `Nhận lời gửi gắm.`, `Take the parting word.`),
      step(2, 'flag_set', 'flag', flagNextSeed, 1, 'Lưu lời gửi gắm vào hành trình.', 'Keep the parting words in your journal.'),
    ],
    0.5,
    [{ npcKey: t.primaryNpc, delta: 3 }],
    flagNextSeed,
    story.handoff[0],
    story.handoff[1],
  );

  return [q1, q2, q3, q4, q5, q6, q7, q8, q9, q10, q11, q12, q13, q14, q15, q16];
}

function sideQuestsFor(t: Phase33ChapterTemplate): readonly Phase33QuestDef[] {
  const cap = REWARD_CAP[t.rewardPolicyKey];
  const padded = String(t.chapNumber).padStart(2, '0');
  const primaryName = nameOfNpc(t.primaryNpc);
  const secondaryName = nameOfNpc(t.secondaryNpc);
  const witnessName = nameOfNpc(t.hiddenNpc);

  function side(
    seq: number,
    titleVi: string,
    titleEn: string,
    giverNpc: string,
    descVi: string,
    descEn: string,
    steps: readonly Phase33QuestStepDef[],
    extraAffinity: readonly Phase33AffinityDelta[],
  ): Phase33QuestDef {
    return {
      questKey: `q_ch${padded}_side_${String(seq).padStart(2, '0')}`,
      kind: 'side',
      chapKey: t.chapKey,
      volumeKey: t.volumeKey,
      titleVi: `${t.mainTitleVi} — ${titleVi}`,
      titleEn: `${t.mainTitleEn} — ${titleEn}`,
      descriptionVi: descVi,
      descriptionEn: descEn,
      giverNpcKey: giverNpc,
      requiredRealmKey: t.realmKey,
      requiredRealmOrder: t.realmOrder,
      prerequisiteQuestKey: `q_ch${padded}_main_01`,
      requiredStoryFlags: [t.storyFlagIntro],
      requiredAffinityNpcKey: null,
      requiredAffinityScore: null,
      steps,
      rewards: {
        // Phase 33.0B: scale theo tier + clamp dưới side cap.
        linhThach: Math.min(
          cap.side,
          Math.floor(cap.side * Math.min(0.95, 0.45 + Math.min(seq, 11) * 0.05) * tierMultiplierFor(t.realmOrder)),
        ),
        exp: Math.min(cap.exp, Math.floor(cap.exp * 0.18 * tierMultiplierFor(t.realmOrder))),
        congHien: 6,
        items: [{ itemKey: t.sideRewardItem, qty: 1, bind: true }],
        affinity: extraAffinity,
      },
      rewardPolicyKey: t.rewardPolicyKey,
      dailyCap: null,
      weeklyCap: null,
      hiddenTriggerHintVi: null,
      hiddenTriggerHintEn: null,
      loreSummaryVi: descVi,
      loreSummaryEn: descEn,
    };
  }

  const s1 = side(
    1,
    'Dẹp lối cho người qua',
    'A Path for Travelers',
    t.primaryNpc,
    `${primaryName} nghe người đi đường báo có đám chặn lối. Hãy hỏi họ bị giữ ở đâu rồi dẹp đường.`,
    `${primaryName} has heard from travelers waylaid on the road. Find out where they were stopped and clear the route.`,
    [
      { id: 'step_1', kind: 'talk', targetType: 'npc', targetId: t.primaryNpc, count: 1, descriptionVi: 'Nghe yêu cầu.', descriptionEn: 'Get the brief.' },
      { id: 'step_2', kind: 'kill', targetType: 'monster', targetId: t.monster, count: 4, descriptionVi: 'Dẹp những kẻ chặn lối.', descriptionEn: 'Defeat the foes blocking the road.' },
    ],
    [{ npcKey: t.primaryNpc, delta: 4 }],
  );

  const s2 = side(
    2,
    `Tâm sự với ${secondaryName}`,
    `A Word with ${secondaryName}`,
    t.secondaryNpc,
    `${secondaryName} muốn kể vì sao đã chọn đứng lại khi việc vừa xảy ra. Nghe hết rồi hãy đáp lời.`,
    `${secondaryName} wants to tell you why they chose to stay when trouble began. Hear them out before you answer.`,
    [
      { id: 'step_1', kind: 'talk', targetType: 'npc', targetId: t.secondaryNpc, count: 1, descriptionVi: 'Lắng nghe.', descriptionEn: 'Listen.' },
      { id: 'step_2', kind: 'choice', targetType: 'choice', targetId: `choice_ch${padded}_side_02_mood`, count: 1, descriptionVi: 'Chọn cách phản hồi.', descriptionEn: 'Pick a response.' },
    ],
    [{ npcKey: t.secondaryNpc, delta: 5 }],
  );

  const s3 = side(
    3,
    'Người trong cuộc',
    'An Eyewitness',
    t.hiddenNpc,
    `${witnessName} thấy một dấu vết nằm ngoài đường điều tra. Mang vật chứng về để đối chiếu với lời kể.`,
    `${witnessName} noticed a trace outside the investigation route. Bring back the evidence to check against the account.`,
    [
      { id: 'step_1', kind: 'explore', targetType: 'region', targetId: t.region, count: 1, descriptionVi: 'Khảo sát nơi nhân chứng đã chỉ.', descriptionEn: 'Survey the ground the witness pointed out.' },
      { id: 'step_2', kind: 'collect', targetType: 'item', targetId: t.collectItem, count: 1, descriptionVi: 'Lấy vật chứng.', descriptionEn: 'Take evidence.' },
      { id: 'step_3', kind: 'talk', targetType: 'npc', targetId: t.hiddenNpc, count: 1, descriptionVi: 'Báo cáo.', descriptionEn: 'Report.' },
    ],
    [{ npcKey: t.hiddenNpc, delta: 6 }],
  );

  /* ── Phase 33.0B — extra side themes s4..s11 (8 themes mở rộng thế giới). ── */

  const s4 = side(
    4,
    'Mẫu vật để thử',
    'Samples for a Test',
    t.secondaryNpc,
    `${secondaryName} cần thử vài mẫu vật trước khi cho phép người địa phương dùng nguồn đã tìm thấy.`,
    `${secondaryName} needs to test several samples before clearing the local source for use.`,
    [
      { id: 'step_1', kind: 'collect', targetType: 'item', targetId: t.collectItem, count: 3, descriptionVi: 'Thu mẫu để kiểm tra.', descriptionEn: 'Gather samples for examination.' },
      { id: 'step_2', kind: 'talk', targetType: 'npc', targetId: t.secondaryNpc, count: 1, descriptionVi: 'Giao liệu.', descriptionEn: 'Deliver.' },
    ],
    [{ npcKey: t.secondaryNpc, delta: 3 }],
  );

  const s5 = side(
    5,
    'Lệch trận pháp',
    'The Drifting Array',
    t.primaryNpc,
    'Trận dẫn đường bị lệch nhịp. Tìm chỗ neo và mang vật làm lệch trận ra khỏi đường đi.',
    'The guiding array has drifted. Find its anchor and remove whatever pulled it off course.',
    [
      { id: 'step_1', kind: 'explore', targetType: 'region', targetId: t.region, count: 1, descriptionVi: 'Tới chỗ neo trận.', descriptionEn: 'Find the array anchor.' },
      { id: 'step_2', kind: 'kill', targetType: 'monster', targetId: t.monster, count: 3, descriptionVi: 'Dẹp phá trận.', descriptionEn: 'Slay array breakers.' },
      { id: 'step_3', kind: 'collect', targetType: 'item', targetId: t.collectItem, count: 1, descriptionVi: 'Lấy đá định trận.', descriptionEn: 'Recover the anchor stone.' },
    ],
    [{ npcKey: t.primaryNpc, delta: 3 }],
  );

  const s6 = side(
    6,
    'Tuần tra đường ngoài',
    'Patrol the Outer Road',
    t.primaryNpc,
    `${primaryName} nhờ ngươi dẹp đám đang đuổi người khỏi lối vòng.`,
    `${primaryName} asks you to clear the foes driving travelers off the outer road.`,
    [
      { id: 'step_1', kind: 'kill', targetType: 'monster', targetId: t.monster, count: 6, descriptionVi: 'Tuần tra diệt yêu.', descriptionEn: 'Patrol and slay.' },
    ],
    [{ npcKey: t.primaryNpc, delta: 3 }],
  );

  const s7 = side(
    7,
    'Phần để dành',
    'A Share to Set Aside',
    t.hiddenNpc,
    `${witnessName} thu gom những phần vật liệu còn dùng được để dành cho người sửa đường.`,
    `${witnessName} is gathering usable material for the road repairers.`,
    [
      { id: 'step_1', kind: 'collect', targetType: 'item', targetId: t.collectItem, count: 5, descriptionVi: 'Thu vật liệu còn dùng được.', descriptionEn: 'Gather usable material.' },
      { id: 'step_2', kind: 'talk', targetType: 'npc', targetId: t.hiddenNpc, count: 1, descriptionVi: 'Giao vật liệu.', descriptionEn: 'Hand over the material.' },
    ],
    [{ npcKey: t.hiddenNpc, delta: 3 }],
  );

  const s8 = side(
    8,
    'Lối về cho thú lạc',
    'A Way Back for Strays',
    t.secondaryNpc,
    `${secondaryName} thấy một đàn thú đổi đường và đẩy người khỏi lối. Dọn đàn đang tràn tới, rồi bàn cách dẫn số còn lại ra khỏi đường người qua.`,
    `${secondaryName} sees a pack stray and drive people off the path. Stop the beasts coming through, then discuss steering the rest clear of travelers.`,
    [
      { id: 'step_1', kind: 'kill', targetType: 'monster', targetId: t.monster, count: 2, descriptionVi: 'Chặn những con đang tràn qua.', descriptionEn: 'Stop the beasts crossing the path.' },
      { id: 'step_2', kind: 'choice', targetType: 'choice', targetId: `choice_ch${padded}_side_08_tame`, count: 1, descriptionVi: 'Chọn cách dẫn đàn còn lại đi vòng.', descriptionEn: 'Choose how to lead the rest away.' },
    ],
    [{ npcKey: t.secondaryNpc, delta: 4 }],
  );

  const s9 = side(
    9,
    'Lần theo lời đồn',
    'Following a Rumor',
    t.primaryNpc,
    'Người trong vùng nghe hai chuyện khác nhau về cùng một dấu vết. Tìm nơi câu chuyện bắt đầu và nghe người tận mắt thấy.',
    'Two stories about the same trace are circulating. Find where the account began and hear the person who saw it.',
    [
      { id: 'step_1', kind: 'talk', targetType: 'npc', targetId: t.primaryNpc, count: 1, descriptionVi: 'Nghe đầu mối.', descriptionEn: 'Take the lead.' },
      { id: 'step_2', kind: 'explore', targetType: 'region', targetId: t.region, count: 1, descriptionVi: 'Lần dấu.', descriptionEn: 'Track the source.' },
      { id: 'step_3', kind: 'talk', targetType: 'npc', targetId: t.hiddenNpc, count: 1, descriptionVi: 'Nghe người tận mắt chứng kiến.', descriptionEn: 'Hear the eyewitness.' },
    ],
    [{ npcKey: t.primaryNpc, delta: 3 }],
  );

  const s10 = side(
    10,
    'Đọc nét chữ cũ',
    'Reading the Old Script',
    t.hiddenNpc,
    `${witnessName} tìm được một nét chữ thiếu phần cuối. Ghép các mảnh rồi bàn xem ai cần đọc bản chép.`,
    `${witnessName} found an inscription with its ending missing. Fit the pieces together and discuss who needs to read the copy.`,
    [
      { id: 'step_1', kind: 'collect', targetType: 'item', targetId: t.collectItem, count: 2, descriptionVi: 'Lấy đủ mảnh thư.', descriptionEn: 'Gather all fragments.' },
      { id: 'step_2', kind: 'choice', targetType: 'choice', targetId: `choice_ch${padded}_side_10_translate`, count: 1, descriptionVi: 'Dịch ẩn hay công khai.', descriptionEn: 'Translate quietly or publicly.' },
    ],
    [{ npcKey: t.hiddenNpc, delta: 4 }],
  );

  const s11 = side(
    11,
    'Hộ tống đoàn buôn',
    'Escort the Caravan',
    t.primaryNpc,
    `Một đoàn buôn nhỏ cần đưa hàng qua lối có người chặn. ${primaryName} đợi tin khi họ tới nơi.`,
    `A small caravan needs to move its goods through a blocked passage. ${primaryName} awaits word of its arrival.`,
    [
      { id: 'step_1', kind: 'explore', targetType: 'region', targetId: t.region, count: 1, descriptionVi: 'Hộ tống đoàn.', descriptionEn: 'Escort the caravan.' },
      { id: 'step_2', kind: 'kill', targetType: 'monster', targetId: t.monster, count: 4, descriptionVi: 'Dẹp kẻ cướp.', descriptionEn: 'Defeat bandits.' },
      { id: 'step_3', kind: 'talk', targetType: 'npc', targetId: t.primaryNpc, count: 1, descriptionVi: 'Báo tin đoàn buôn đã tới nơi.', descriptionEn: 'Report the caravan’s safe arrival.' },
    ],
    [{ npcKey: t.primaryNpc, delta: 3 }],
  );

  const story = phase33ChapterStory(t.chapKey);
  const epilogue: Phase33QuestDef = {
    questKey: `q_ch${padded}_side_12`,
    kind: 'side',
    chapKey: t.chapKey,
    volumeKey: t.volumeKey,
    titleVi: story.side.title[0],
    titleEn: story.side.title[1],
    descriptionVi: story.side.setup[0],
    descriptionEn: story.side.setup[1],
    giverNpcKey: t.primaryNpc,
    requiredRealmKey: t.realmKey,
    requiredRealmOrder: t.realmOrder,
    prerequisiteQuestKey: `q_ch${padded}_main_05`,
    requiredStoryFlags: [t.storyFlagCleared],
    requiredAffinityNpcKey: null,
    requiredAffinityScore: null,
    steps: [
      { id: 'step_1', kind: 'talk', targetType: 'npc', targetId: t.primaryNpc, count: 1, descriptionVi: `Hỏi ${primaryName} muốn giúp ai.`, descriptionEn: `Ask ${primaryName} who needs help.` },
      { id: 'step_2', kind: 'explore', targetType: 'region', targetId: t.region, count: 1, descriptionVi: story.side.visit[0], descriptionEn: story.side.visit[1] },
      { id: 'step_3', kind: 'talk', targetType: 'npc', targetId: t.secondaryNpc, count: 1, descriptionVi: `Báo điều ngươi tìm thấy cho ${secondaryName}.`, descriptionEn: `Tell ${secondaryName} what you found.` },
    ],
    rewards: { storyFlags: [`flag_ch${padded}_side_resolution`] },
    rewardPolicyKey: t.rewardPolicyKey,
    dailyCap: null,
    weeklyCap: null,
    hiddenTriggerHintVi: null,
    hiddenTriggerHintEn: null,
    loreSummaryVi: story.side.resolution[0],
    loreSummaryEn: story.side.resolution[1],
  };

  return [s1, s2, s3, s4, s5, s6, s7, s8, s9, s10, s11, epilogue];
}

function branchQuestsFor(t: Phase33ChapterTemplate): readonly Phase33QuestDef[] {
  const cap = REWARD_CAP[t.rewardPolicyKey];
  const padded = String(t.chapNumber).padStart(2, '0');
  const tierMult = tierMultiplierFor(t.realmOrder);
  const branchBudget = Math.min(cap.branch, Math.floor(cap.branch * tierMult));
  const expBudget = Math.min(cap.exp, Math.floor(cap.exp * 0.16 * tierMult));
  const primaryName = nameOfNpc(t.primaryNpc);
  const secondaryName = nameOfNpc(t.secondaryNpc);
  const witnessName = nameOfNpc(t.hiddenNpc);

  function branch(
    seq: number,
    titleViSuffix: string,
    titleEnSuffix: string,
    descVi: string,
    descEn: string,
    giverNpc: string,
    affinityNpc: string,
    affinityScore: number,
    steps: readonly Phase33QuestStepDef[],
    rewardFactor: number,
    extraAffinity: readonly Phase33AffinityDelta[],
  ): Phase33QuestDef {
    return {
      questKey: `q_ch${padded}_branch_${String(seq).padStart(2, '0')}`,
      kind: 'branch',
      chapKey: t.chapKey,
      volumeKey: t.volumeKey,
      titleVi: `${t.mainTitleVi} — ${titleViSuffix}`,
      titleEn: `${t.mainTitleEn} — ${titleEnSuffix}`,
      descriptionVi: descVi,
      descriptionEn: descEn,
      giverNpcKey: giverNpc,
      requiredRealmKey: t.realmKey,
      requiredRealmOrder: t.realmOrder,
      prerequisiteQuestKey: `q_ch${padded}_main_05`,
      requiredStoryFlags: [t.storyFlagIntro],
      requiredAffinityNpcKey: affinityNpc,
      requiredAffinityScore: affinityScore,
      steps,
      rewards: {
        // Branch cap < side; clamp dưới branch cap.
        linhThach: Math.min(branchBudget, Math.floor(branchBudget * rewardFactor)),
        exp: expBudget,
        congHien: 4 + seq,
        items: [{ itemKey: t.sideRewardItem, qty: 1, bind: true }],
        affinity: extraAffinity,
      },
      rewardPolicyKey: t.rewardPolicyKey,
      dailyCap: null,
      weeklyCap: null,
      hiddenTriggerHintVi: `Cần ${affinityScore} điểm thân thiết với ${nameOfNpc(affinityNpc)}.`,
      hiddenTriggerHintEn: `Requires ${affinityScore} affinity with ${nameOfNpc(affinityNpc)}.`,
      loreSummaryVi: descVi,
      loreSummaryEn: descEn,
    };
  }

  const b1 = branch(
    1,
    `Lời riêng của ${primaryName}`,
    `A Word from ${primaryName}`,
    `${primaryName} muốn kể điều đã giữ kín suốt trận vừa qua. Hãy nghe và chọn lời đáp của mình.`,
    `${primaryName} wants to share something kept private through the battle. Hear it and choose your reply.`,
    t.primaryNpc,
    t.primaryNpc,
    20,
    [
      { id: 'step_1', kind: 'talk', targetType: 'npc', targetId: t.primaryNpc, count: 1, descriptionVi: 'Lắng nghe.', descriptionEn: 'Listen.' },
      { id: 'step_2', kind: 'choice', targetType: 'choice', targetId: `choice_ch${padded}_branch_01_bond`, count: 1, descriptionVi: 'Nhận lời hay giữ khoảng cách.', descriptionEn: 'Accept or keep distance.' },
    ],
    0.6,
    [{ npcKey: t.primaryNpc, delta: 4 }],
  );

  const b2 = branch(
    2,
    `Bài học của ${witnessName}`,
    `A Lesson from ${witnessName}`,
    `${witnessName} chỉ ngươi một nguyên lý từng giúp họ thoát hiểm. Tìm một mẫu vật để thử xem phép ấy còn dùng được.`,
    `${witnessName} shares a principle that once saved them. Find a sample to see if it still holds.`,
    t.hiddenNpc,
    t.hiddenNpc,
    25,
    [
      { id: 'step_1', kind: 'talk', targetType: 'npc', targetId: t.hiddenNpc, count: 1, descriptionVi: 'Nghe giải.', descriptionEn: 'Take the teaching.' },
      { id: 'step_2', kind: 'collect', targetType: 'item', targetId: t.collectItem, count: 1, descriptionVi: 'Lấy vật chứng pháp.', descriptionEn: 'Take the proof token.' },
    ],
    0.7,
    [{ npcKey: t.hiddenNpc, delta: 5 }],
  );

  const b3 = branch(
    3,
    'Gặp người bên kia lối',
    'Across the Passage',
    `${secondaryName} muốn nghe một nhóm từng bị gạt ra ngoài. Hãy gặp họ trước khi đứng ra nói cùng hai bên.`,
    `${secondaryName} wants to hear a group once shut out. Meet them before you speak with both sides.`,
    t.secondaryNpc,
    t.secondaryNpc,
    22,
    [
      { id: 'step_1', kind: 'talk', targetType: 'npc', targetId: t.secondaryNpc, count: 1, descriptionVi: 'Nhận vai môi giới.', descriptionEn: 'Take the broker role.' },
      { id: 'step_2', kind: 'explore', targetType: 'region', targetId: t.region, count: 1, descriptionVi: 'Gặp thế lực mới.', descriptionEn: 'Meet the minor faction.' },
      { id: 'step_3', kind: 'choice', targetType: 'choice', targetId: `choice_ch${padded}_branch_03_faction`, count: 1, descriptionVi: 'Chánh trực hay trách khéo.', descriptionEn: 'Forthright or smooth.' },
    ],
    0.65,
    [{ npcKey: t.secondaryNpc, delta: 4 }],
  );

  const b4 = branch(
    4,
    'Quầy tiếp tế',
    'A Supply Stall',
    `${primaryName} đang gom vật liệu giúp người địa phương dựng lại quầy tiếp tế.`,
    `${primaryName} is gathering materials to help the locals rebuild their supply stall.`,
    t.primaryNpc,
    t.primaryNpc,
    28,
    [
      { id: 'step_1', kind: 'collect', targetType: 'item', targetId: t.collectItem, count: 3, descriptionVi: 'Lấy nguyên liệu khởi.', descriptionEn: 'Gather starter materials.' },
      { id: 'step_2', kind: 'talk', targetType: 'npc', targetId: t.primaryNpc, count: 1, descriptionVi: 'Góp vốn.', descriptionEn: 'Invest.' },
    ],
    0.7,
    [{ npcKey: t.primaryNpc, delta: 5 }],
  );

  const b5 = branch(
    5,
    'Nếu được chọn lại',
    'If You Chose Again',
    `${secondaryName} hỏi ngươi sẽ làm gì nếu gặp lại người phải gánh hậu quả của lần quyết định trước.`,
    `${secondaryName} asks what you would do if you met the person who bore the cost of your earlier decision.`,
    t.secondaryNpc,
    t.secondaryNpc,
    30,
    [
      { id: 'step_1', kind: 'talk', targetType: 'npc', targetId: t.secondaryNpc, count: 1, descriptionVi: 'Đối thoại về lựa chọn cũ.', descriptionEn: 'Discuss the old choice.' },
      { id: 'step_2', kind: 'choice', targetType: 'choice', targetId: `choice_ch${padded}_branch_05_echo`, count: 1, descriptionVi: 'Giữ hay đổi.', descriptionEn: 'Hold or alter.' },
      { id: 'step_3', kind: 'flag_set', targetType: 'flag', targetId: `flag_ch${padded}_branch_echo`, count: 1, descriptionVi: 'Ghi lại câu trả lời của ngươi.', descriptionEn: 'Record your answer.' },
    ],
    0.7,
    [{ npcKey: t.secondaryNpc, delta: 5 }],
  );

  const b6 = branch(
    6,
    'Mái che còn dùng được',
    'A Shelter Worth Keeping',
    `${witnessName} nhớ một mái nhà từng che người đi đường. Hãy xem chỗ ấy còn có thể sửa để đón người qua.`,
    `${witnessName} remembers a roof that once sheltered travelers. See whether it can be repaired for people passing through.`,
    t.hiddenNpc,
    t.hiddenNpc,
    35,
    [
      { id: 'step_1', kind: 'explore', targetType: 'region', targetId: t.region, count: 1, descriptionVi: 'Tìm mái nhà bỏ trống.', descriptionEn: 'Find the abandoned shelter.' },
      { id: 'step_2', kind: 'kill', targetType: 'monster', targetId: t.monster, count: 3, descriptionVi: 'Xử tàn dư.', descriptionEn: 'Clear remnants.' },
      { id: 'step_3', kind: 'collect', targetType: 'item', targetId: t.collectItem, count: 1, descriptionVi: 'Thu lại vật liệu còn nguyên.', descriptionEn: 'Recover the usable material.' },
      { id: 'step_4', kind: 'flag_set', targetType: 'flag', targetId: `flag_ch${padded}_branch_palace`, count: 1, descriptionVi: 'Ghi điều cần sửa trước khi dùng lại.', descriptionEn: 'Mark what needs repair before it reopens.' },
    ],
    0.8,
    [{ npcKey: t.hiddenNpc, delta: 6 }],
  );

  return [b1, b2, b3, b4, b5, b6];
}

function hiddenQuestFor(t: Phase33ChapterTemplate): readonly Phase33QuestDef[] {
  const cap = REWARD_CAP[t.rewardPolicyKey];
  const padded = String(t.chapNumber).padStart(2, '0');
  const confidantName = nameOfNpc(t.affinityNpcForHidden);
  const witnessName = nameOfNpc(t.hiddenNpc);

  const hidden: Phase33QuestDef = {
    questKey: `q_ch${padded}_hidden_01`,
    kind: 'hidden',
    chapKey: t.chapKey,
    volumeKey: t.volumeKey,
    titleVi: `${t.mainTitleVi} — Bóng cũ`,
    titleEn: `${t.mainTitleEn} — An Old Shadow`,
    descriptionVi: `${confidantName} trao một dấu hiệu để tìm lại vật đã cất đi. Hãy nghe chuyện của nó rồi bàn với người trao dấu xem ai có thể biết.`,
    descriptionEn: `${confidantName} passes you a clue to something long put away. Hear its story and discuss who else may know it.`,
    giverNpcKey: t.affinityNpcForHidden,
    requiredRealmKey: t.realmKey,
    requiredRealmOrder: t.realmOrder,
    prerequisiteQuestKey: `q_ch${padded}_main_03`,
    requiredStoryFlags: [t.storyFlagIntro],
    requiredAffinityNpcKey: t.affinityNpcForHidden,
    requiredAffinityScore: t.affinityScore,
    steps: [
      { id: 'step_1', kind: 'explore', targetType: 'region', targetId: t.region, count: 1, descriptionVi: 'Đi theo manh mối bóng cũ.', descriptionEn: 'Follow the old shadow.' },
      { id: 'step_2', kind: 'collect', targetType: 'item', targetId: t.collectItem, count: 1, descriptionVi: 'Lấy vật ký ức.', descriptionEn: 'Recover memory token.' },
      { id: 'step_3', kind: 'choice', targetType: 'choice', targetId: `choice_ch${padded}_hidden_01_truth`, count: 1, descriptionVi: 'Chọn nói thật hay giấu kín.', descriptionEn: 'Reveal or conceal the truth.' },
      { id: 'step_4', kind: 'flag_set', targetType: 'flag', targetId: t.storyFlagHidden, count: 1, descriptionVi: 'Cất lời kể ở chỗ đã hẹn.', descriptionEn: 'Keep the account where you agreed.' },
    ],
    rewards: {
      linhThach: cap.hidden,
      exp: Math.floor(cap.exp * 0.4),
      congHien: 16,
      items: [{ itemKey: t.hiddenRewardItem, qty: 1, bind: true }],
      storyFlags: [t.storyFlagHidden],
      affinity: [{ npcKey: t.affinityNpcForHidden, delta: 8 }],
    },
    rewardPolicyKey: t.rewardPolicyKey,
    dailyCap: null,
    weeklyCap: null,
    hiddenTriggerHintVi: t.hiddenHintVi,
    hiddenTriggerHintEn: t.hiddenHintEn,
    loreSummaryVi: t.hiddenHintVi,
    loreSummaryEn: t.hiddenHintEn,
  };

  /* ── Phase 33.0B — extra hidden h2 (flag gate) + h3 (double gate). ── */

  const tierMult = tierMultiplierFor(t.realmOrder);
  const hiddenBudget = Math.min(cap.hidden, Math.floor(cap.hidden * tierMult));
  const hiddenExp = Math.min(cap.exp, Math.floor(cap.exp * 0.32 * tierMult));
  const flagSecretDoor = `flag_ch${padded}_secret_door`;
  const flagAftermath = `flag_ch${padded}_aftermath`;
  const flagInnerTested = `flag_ch${padded}_inner_tested`;
  const flagSecondaryWitness = `route_ch${padded}_secondary_witness`;
  const flagEchoedMemory = `route_ch${padded}_echoed_memory`;

  const hidden2: Phase33QuestDef = {
    questKey: `q_ch${padded}_hidden_02`,
    kind: 'hidden',
    chapKey: t.chapKey,
    volumeKey: t.volumeKey,
    titleVi: `${t.mainTitleVi} — Cánh cửa bí`,
    titleEn: `${t.mainTitleEn} — The Hidden Door`,
    descriptionVi: `${witnessName} đã tìm được chỗ lối khuất khép lại. Qua đó để xem người đi trước để gì cạnh cửa.`,
    descriptionEn: `${witnessName} has found where the hidden passage closed. Follow it to see what earlier travelers left by the door.`,
    giverNpcKey: t.hiddenNpc,
    requiredRealmKey: t.realmKey,
    requiredRealmOrder: t.realmOrder,
    prerequisiteQuestKey: `q_ch${padded}_main_10`,
    requiredStoryFlags: [flagAftermath, flagSecretDoor],
    requiredAffinityNpcKey: t.hiddenNpc,
    requiredAffinityScore: Math.max(20, t.affinityScore - 10),
    steps: [
      { id: 'step_1', kind: 'explore', targetType: 'region', targetId: t.region, count: 1, descriptionVi: 'Tới cánh cửa bí.', descriptionEn: 'Approach the secret door.' },
      { id: 'step_2', kind: 'collect', targetType: 'item', targetId: t.collectItem, count: 1, descriptionVi: 'Lấy chìa khoá ẩn.', descriptionEn: 'Take the hidden key.' },
      { id: 'step_3', kind: 'flag_set', targetType: 'flag', targetId: flagSecondaryWitness, count: 1, descriptionVi: 'Ghi lời của người đã qua cửa.', descriptionEn: 'Record the testimony of someone who used the door.' },
    ],
    rewards: {
      linhThach: hiddenBudget,
      exp: hiddenExp,
      congHien: 14,
      items: [{ itemKey: t.hiddenRewardItem, qty: 1, bind: true }],
      storyFlags: [flagSecondaryWitness],
      affinity: [{ npcKey: t.hiddenNpc, delta: 6 }],
    },
    rewardPolicyKey: t.rewardPolicyKey,
    dailyCap: null,
    weeklyCap: null,
    hiddenTriggerHintVi: `Tìm lối khuất trong Dư âm và có ${Math.max(20, t.affinityScore - 10)} điểm thân thiết với ${witnessName}.`,
    hiddenTriggerHintEn: `Find the hidden passage in the aftermath and reach ${Math.max(20, t.affinityScore - 10)} affinity with ${witnessName}.`,
    loreSummaryVi: 'Sau cánh cửa có dấu của một người còn nhớ đường cũ.',
    loreSummaryEn: 'Beyond the door is a trace left by someone who still remembers the old road.',
  };

  const hidden3: Phase33QuestDef = {
    questKey: `q_ch${padded}_hidden_03`,
    kind: 'hidden',
    chapKey: t.chapKey,
    volumeKey: t.volumeKey,
    titleVi: `${t.mainTitleVi} — Một ký ức trở lại`,
    titleEn: `${t.mainTitleEn} — A Memory Returns`,
    descriptionVi: `${confidantName} nhớ một đoạn từng muốn quên. Hãy nghe họ nói hết rồi chọn cách giữ hoặc bỏ bản ghi.`,
    descriptionEn: `${confidantName} recalls a moment they once wished to forget. Listen to the end before choosing how to keep or let go of the account.`,
    giverNpcKey: t.affinityNpcForHidden,
    requiredRealmKey: t.realmKey,
    requiredRealmOrder: t.realmOrder,
    prerequisiteQuestKey: `q_ch${padded}_main_14`,
    requiredStoryFlags: [flagInnerTested, `flag_ch${padded}_dao_heart`],
    requiredAffinityNpcKey: t.affinityNpcForHidden,
    requiredAffinityScore: t.affinityScore + 5,
    steps: [
      { id: 'step_1', kind: 'talk', targetType: 'npc', targetId: t.affinityNpcForHidden, count: 1, descriptionVi: 'Nghe ký ức.', descriptionEn: 'Hear the echo.' },
      { id: 'step_2', kind: 'choice', targetType: 'choice', targetId: `choice_ch${padded}_hidden_03_echo`, count: 1, descriptionVi: 'Lựa chọn lưu hay xoá.', descriptionEn: 'Keep or erase.' },
      { id: 'step_3', kind: 'flag_set', targetType: 'flag', targetId: flagEchoedMemory, count: 1, descriptionVi: 'Ghi điều hai người đã thống nhất.', descriptionEn: 'Record what you agreed together.' },
    ],
    rewards: {
      linhThach: Math.min(cap.hidden, Math.floor(hiddenBudget * 0.95)),
      exp: Math.min(cap.exp, Math.floor(hiddenExp * 0.95)),
      congHien: 14,
      items: [{ itemKey: t.hiddenRewardItem, qty: 1, bind: true }],
      storyFlags: [flagEchoedMemory],
      affinity: [{ npcKey: t.affinityNpcForHidden, delta: 7 }],
    },
    rewardPolicyKey: t.rewardPolicyKey,
    dailyCap: null,
    weeklyCap: null,
    hiddenTriggerHintVi: `Hoàn thành Đạo tâm thử thách trong Dư âm và có ${t.affinityScore + 5} điểm thân thiết với ${confidantName}.`,
    hiddenTriggerHintEn: `Finish the Dao Heart Trial in the aftermath and reach ${t.affinityScore + 5} affinity with ${confidantName}.`,
    loreSummaryVi: `${confidantName} có thể kể lại ký ức theo cách mình muốn.`,
    loreSummaryEn: `${confidantName} can tell the story on their own terms.`,
  };

  return [hidden, hidden2, hidden3];
}

function dailyQuestFor(t: Phase33ChapterTemplate): readonly Phase33QuestDef[] {
  const cap = REWARD_CAP[t.rewardPolicyKey];
  const padded = String(t.chapNumber).padStart(2, '0');

  const daily: Phase33QuestDef = {
    questKey: `q_ch${padded}_daily_01`,
    kind: 'daily',
    chapKey: t.chapKey,
    volumeKey: t.volumeKey,
    titleVi: `${t.mainTitleVi} — Tuần tra hằng ngày`,
    titleEn: `${t.mainTitleEn} — Daily Patrol`,
    descriptionVi: 'Những người trở lại cần một lối đi an toàn. Dẹp các mối nguy trên đường và đi hết một vòng tuần tra.',
    descriptionEn: 'People returning need safe passage. Clear the hazards on the road and complete one patrol.',
    giverNpcKey: t.secondaryNpc,
    requiredRealmKey: t.realmKey,
    requiredRealmOrder: t.realmOrder,
    prerequisiteQuestKey: `q_ch${padded}_main_05`,
    requiredStoryFlags: [t.storyFlagCleared],
    requiredAffinityNpcKey: null,
    requiredAffinityScore: null,
    steps: [
      { id: 'step_1', kind: 'kill', targetType: 'monster', targetId: t.monster, count: 5, descriptionVi: 'Dẹp những kẻ chặn lối.', descriptionEn: 'Defeat the foes blocking the road.' },
      { id: 'step_2', kind: 'explore', targetType: 'region', targetId: t.region, count: 1, descriptionVi: 'Tuần tra một vòng.', descriptionEn: 'Patrol once.' },
    ],
    rewards: {
      linhThach: cap.daily,
      exp: Math.floor(cap.exp * 0.06),
      congHien: 2,
      items: [{ itemKey: t.dailyRewardItem, qty: 1, bind: true }],
    },
    rewardPolicyKey: t.rewardPolicyKey,
    dailyCap: 1,
    weeklyCap: null,
    hiddenTriggerHintVi: null,
    hiddenTriggerHintEn: null,
    loreSummaryVi: 'Người giữ đường xác nhận lại lối đi mỗi ngày.',
    loreSummaryEn: 'The roadkeepers check the passage each day.',
  };

  return [daily];
}

function weeklyQuestFor(t: Phase33ChapterTemplate): readonly Phase33QuestDef[] {
  const cap = REWARD_CAP[t.rewardPolicyKey];
  const padded = String(t.chapNumber).padStart(2, '0');

  const weekly: Phase33QuestDef = {
    questKey: `q_ch${padded}_weekly_01`,
    kind: 'weekly',
    chapKey: t.chapKey,
    volumeKey: t.volumeKey,
    titleVi: `${t.mainTitleVi} — Vọng trận hằng tuần`,
    titleEn: `${t.mainTitleEn} — Weekly Battle Echo`,
    descriptionVi: 'Dấu lực từ trận cũ tụ lại mỗi tuần. Vượt cuộc so tài tái hiện để giữ lối đi yên ổn.',
    descriptionEn: 'Traces of the old battle gather each week. Win a reenactment to keep the way safe.',
    giverNpcKey: t.primaryNpc,
    requiredRealmKey: t.realmKey,
    requiredRealmOrder: t.realmOrder,
    prerequisiteQuestKey: `q_ch${padded}_main_05`,
    requiredStoryFlags: [t.storyFlagCleared],
    requiredAffinityNpcKey: null,
    requiredAffinityScore: null,
    steps: [
      { id: 'step_1', kind: 'boss_defeat', targetType: 'boss', targetId: t.boss, count: 1, descriptionVi: 'Thắng trận tái hiện trong tuần.', descriptionEn: 'Win the weekly reenactment.' },
    ],
    rewards: {
      linhThach: cap.weekly,
      exp: Math.floor(cap.exp * 0.18),
      congHien: 8,
      items: [{ itemKey: t.weeklyRewardItem, qty: 1, bind: true }],
    },
    rewardPolicyKey: t.rewardPolicyKey,
    dailyCap: null,
    weeklyCap: 1,
    hiddenTriggerHintVi: null,
    hiddenTriggerHintEn: null,
    loreSummaryVi: 'Tiếng vọng của trận cũ có thể được hóa giải mỗi tuần.',
    loreSummaryEn: 'The echo of the old battle can be put to rest each week.',
  };

  return [weekly];
}

/* ─────────────────────────── chapter templates ─────────────────────────── */

const CHAPTER_TEMPLATES: readonly Phase33ChapterTemplate[] = [
  {
    chapKey: 'ch09', chapNumber: 9, volumeKey: 'quyen_ii_tien_gioi',
    realmKey: 'do_kiep', realmOrder: 9,
    rewardPolicyKey: 'reward_policy_quyen_ii',
    primaryNpc: 'npc_lang_van_sinh',
    secondaryNpc: 'npc_moc_thanh_y',
    hiddenNpc: 'npc_han_da',
    boss: 'boss_thien_kiep_hoa_than',
    storyDungeon: 'ch09_cuu_trong_thien_kiep',
    region: 'region_cuu_trong_kiep_dai',
    monster: 'monster_thien_loi_yeu',
    collectItem: 'item_tich_thien_an_phan',
    mainRewardItem: 'reward_item_thien_kiep_dan',
    sideRewardItem: 'reward_item_loi_quang_thach',
    hiddenRewardItem: 'reward_item_thien_kiep_tan_anh',
    dailyRewardItem: 'reward_item_tien_thach_so',
    weeklyRewardItem: 'reward_item_thien_kiep_tinh_hoa',
    mainTitleVi: 'Cửu Trọng Thiên Kiếp',
    mainTitleEn: 'Nine-Layer Tribulation',
    hiddenHintVi: 'Khi Hàn Dạ đủ tin cậy, đêm trước thiên kiếp sẽ hé lộ một bóng cũ.',
    hiddenHintEn: 'When Hàn Dạ trusts you enough, the eve of tribulation reveals an old shadow.',
    storyFlagIntro: 'flag_ch09_intro',
    storyFlagCleared: 'flag_ch09_cleared',
    storyFlagHidden: 'route_ch09_inner_demon_resolved',
    affinityNpcForHidden: 'npc_han_da',
    affinityScore: 35,
  },
  {
    chapKey: 'ch10', chapNumber: 10, volumeKey: 'quyen_ii_tien_gioi',
    realmKey: 'nhan_tien', realmOrder: 10,
    rewardPolicyKey: 'reward_policy_quyen_ii',
    primaryNpc: 'npc_lang_van_sinh',
    secondaryNpc: 'npc_to_nguyet_ly',
    hiddenNpc: 'npc_luc_binh',
    boss: 'boss_tien_gioi_giam_cong',
    storyDungeon: 'ch10_phi_thang_doanh_mine_break',
    region: 'region_phi_thang_doanh',
    monster: 'monster_tien_dinh_giam_thu',
    collectItem: 'item_phi_thang_xich',
    mainRewardItem: 'reward_item_phi_thang_lenh',
    sideRewardItem: 'reward_item_tien_thach_so',
    hiddenRewardItem: 'reward_item_phi_thang_ky_uc',
    dailyRewardItem: 'reward_item_tien_thach_so',
    weeklyRewardItem: 'reward_item_doan_xich',
    mainTitleVi: 'Phi Thăng Doanh',
    mainTitleEn: 'Ascension Camp',
    hiddenHintVi: 'Lục Bình giữ một mảnh xích cũ — đủ thân, hỏi sẽ kể.',
    hiddenHintEn: 'Lục Bình keeps an old chain shard — close enough, ask and she speaks.',
    storyFlagIntro: 'flag_ch10_intro',
    storyFlagCleared: 'flag_ch10_cleared',
    storyFlagHidden: 'route_ch10_saved_prisoners',
    affinityNpcForHidden: 'npc_luc_binh',
    affinityScore: 30,
  },
  {
    chapKey: 'ch11', chapNumber: 11, volumeKey: 'quyen_ii_tien_gioi',
    realmKey: 'dia_tien', realmOrder: 11,
    rewardPolicyKey: 'reward_policy_quyen_ii',
    primaryNpc: 'npc_lang_van_sinh',
    secondaryNpc: 'npc_moc_thanh_y',
    hiddenNpc: 'npc_to_nguyet_ly',
    boss: 'boss_dia_mach_tien_thu',
    storyDungeon: 'ch11_tieu_tien_mach_guardian',
    region: 'region_tieu_tien_mach',
    monster: 'monster_tien_thu_son_lam',
    collectItem: 'item_tien_mach_hoa',
    mainRewardItem: 'reward_item_tien_mach_an',
    sideRewardItem: 'reward_item_tien_hoa_kho',
    hiddenRewardItem: 'reward_item_tien_thu_minh_uoc',
    dailyRewardItem: 'reward_item_tien_thach_so',
    weeklyRewardItem: 'reward_item_tien_mach_tinh_hoa',
    mainTitleVi: 'Tiểu Tiên Mạch',
    mainTitleEn: 'Minor Immortal Vein',
    hiddenHintVi: 'Tô Nguyệt Ly đọc được tâm tư tiên thú — đủ thân, đàm có thể thay diệt.',
    hiddenHintEn: 'Tô Nguyệt Ly reads the beast’s heart — close enough, parley replaces kill.',
    storyFlagIntro: 'flag_ch11_intro',
    storyFlagCleared: 'flag_ch11_cleared',
    storyFlagHidden: 'route_ch11_branch_palace_built',
    affinityNpcForHidden: 'npc_to_nguyet_ly',
    affinityScore: 28,
  },
  {
    chapKey: 'ch12', chapNumber: 12, volumeKey: 'quyen_ii_tien_gioi',
    realmKey: 'thien_tien', realmOrder: 12,
    rewardPolicyKey: 'reward_policy_quyen_ii',
    primaryNpc: 'npc_lang_van_sinh',
    secondaryNpc: 'npc_han_da',
    hiddenNpc: 'npc_van_kim_nuong',
    boss: 'boss_thien_mon_thu_tuong',
    storyDungeon: 'ch12_thien_mon_trial',
    region: 'region_thien_mon',
    monster: 'monster_thien_mon_ve_si',
    collectItem: 'item_thien_mon_thanh_lenh',
    mainRewardItem: 'reward_item_thien_thuat_so',
    sideRewardItem: 'reward_item_thien_mon_an',
    hiddenRewardItem: 'reward_item_van_kim_lenh',
    dailyRewardItem: 'reward_item_tien_thach_so',
    weeklyRewardItem: 'reward_item_thien_mon_tinh',
    mainTitleVi: 'Thiên Môn',
    mainTitleEn: 'Heavenly Gate',
    hiddenHintVi: 'Vạn Kim Nương biết một tuyến luồn qua thuế Tiên Đình — cần affinity đủ.',
    hiddenHintEn: 'Vạn Kim Nương knows a route around the Tiên Đình tax — affinity required.',
    storyFlagIntro: 'flag_ch12_intro',
    storyFlagCleared: 'flag_ch12_cleared',
    storyFlagHidden: 'route_ch12_anti_tien_dinh',
    affinityNpcForHidden: 'npc_van_kim_nuong',
    affinityScore: 32,
  },
  {
    chapKey: 'ch13', chapNumber: 13, volumeKey: 'quyen_ii_tien_gioi',
    realmKey: 'huyen_tien', realmOrder: 13,
    rewardPolicyKey: 'reward_policy_quyen_ii',
    primaryNpc: 'npc_lang_van_sinh',
    secondaryNpc: 'npc_to_nguyet_ly',
    hiddenNpc: 'npc_hoa_thien_dao_to',
    boss: 'boss_huyen_co_khoi_loi',
    storyDungeon: 'ch13_thu_kho_cam',
    region: 'region_thu_kho_cam',
    monster: 'monster_thu_kho_thu_ho',
    collectItem: 'item_sach_co_xoa',
    mainRewardItem: 'reward_item_hoa_thien_co_kinh',
    sideRewardItem: 'reward_item_thu_kho_van',
    hiddenRewardItem: 'reward_item_dao_to_tan_anh_dau',
    dailyRewardItem: 'reward_item_tien_thach_so',
    weeklyRewardItem: 'reward_item_thu_kho_tinh',
    mainTitleVi: 'Sử Sách',
    mainTitleEn: 'Histories Erased',
    hiddenHintVi: 'Hoa Thiên Đạo Tổ Tàn Ảnh đáp lời nếu ý chí Hoa Thiên đủ thuần.',
    hiddenHintEn: 'The Hoa Thiên Patriarch remnant answers when Hoa Thiên will is pure.',
    storyFlagIntro: 'flag_ch13_intro',
    storyFlagCleared: 'flag_ch13_cleared',
    storyFlagHidden: 'route_ch13_lineage_restored',
    affinityNpcForHidden: 'npc_hoa_thien_dao_to',
    affinityScore: 40,
  },
  {
    chapKey: 'ch14', chapNumber: 14, volumeKey: 'quyen_ii_tien_gioi',
    realmKey: 'kim_tien', realmOrder: 14,
    rewardPolicyKey: 'reward_policy_quyen_ii',
    primaryNpc: 'npc_lang_van_sinh',
    secondaryNpc: 'npc_moc_thanh_y',
    hiddenNpc: 'npc_han_da',
    boss: 'boss_kim_giap_tien_quan',
    storyDungeon: 'ch14_kim_than_tri',
    region: 'region_kim_than_tri',
    monster: 'monster_kim_giap_ve_si',
    collectItem: 'item_kim_than_dich',
    mainRewardItem: 'reward_item_kim_than_dan',
    sideRewardItem: 'reward_item_kim_than_phu',
    hiddenRewardItem: 'reward_item_kim_than_co_chu',
    dailyRewardItem: 'reward_item_tien_thach_so',
    weeklyRewardItem: 'reward_item_kim_than_tinh',
    mainTitleVi: 'Kim Thân',
    mainTitleEn: 'Golden Body',
    hiddenHintVi: 'Hàn Dạ giữ một câu chú khắc giáp cũ — affinity cao thì đưa.',
    hiddenHintEn: 'Hàn Dạ keeps an old armor incantation — high affinity, she hands it over.',
    storyFlagIntro: 'flag_ch14_intro',
    storyFlagCleared: 'flag_ch14_cleared',
    storyFlagHidden: 'route_ch14_kim_than_hardened',
    affinityNpcForHidden: 'npc_han_da',
    affinityScore: 45,
  },
  {
    chapKey: 'ch15', chapNumber: 15, volumeKey: 'quyen_ii_tien_gioi',
    realmKey: 'thai_at_kim_tien', realmOrder: 15,
    rewardPolicyKey: 'reward_policy_quyen_ii',
    primaryNpc: 'npc_lang_van_sinh',
    secondaryNpc: 'npc_han_da',
    hiddenNpc: 'npc_to_nguyet_ly',
    boss: 'boss_thai_at_phap_linh',
    storyDungeon: 'ch15_thai_at_phap_linh',
    region: 'region_thai_at_phap_dia',
    monster: 'monster_thai_at_phap_anh',
    collectItem: 'item_thai_at_phap_manh',
    mainRewardItem: 'reward_item_thai_at_phap_an',
    sideRewardItem: 'reward_item_thai_at_kim_phu',
    hiddenRewardItem: 'reward_item_thai_at_phap_linh_chuc',
    dailyRewardItem: 'reward_item_tien_thach_so',
    weeklyRewardItem: 'reward_item_thai_at_tinh',
    mainTitleVi: 'Thái Ất Pháp',
    mainTitleEn: 'Tai Yi Law',
    hiddenHintVi: 'Tô Nguyệt Ly nghe pháp tắc nguyên thủy — đủ affinity, dẫn đường đi sâu.',
    hiddenHintEn: 'Tô Nguyệt Ly hears primal law — enough affinity, she guides the deep route.',
    storyFlagIntro: 'flag_ch15_intro',
    storyFlagCleared: 'flag_ch15_cleared',
    storyFlagHidden: 'route_ch15_thai_at_seed_taken',
    affinityNpcForHidden: 'npc_to_nguyet_ly',
    affinityScore: 50,
  },
  {
    chapKey: 'ch16', chapNumber: 16, volumeKey: 'quyen_ii_tien_gioi',
    realmKey: 'dai_la_kim_tien', realmOrder: 16,
    rewardPolicyKey: 'reward_policy_quyen_ii',
    primaryNpc: 'npc_lang_van_sinh',
    secondaryNpc: 'npc_to_nguyet_ly',
    hiddenNpc: 'npc_huyet_la_sat',
    boss: 'boss_bach_de_tu',
    storyDungeon: 'ch16_bach_de_final',
    region: 'region_bach_de_dien',
    monster: 'monster_bach_de_ve_si',
    collectItem: 'item_bach_de_an',
    mainRewardItem: 'reward_item_dai_la_dao_qua',
    sideRewardItem: 'reward_item_bach_de_phu',
    hiddenRewardItem: 'reward_item_huyet_la_sat_chuc',
    dailyRewardItem: 'reward_item_tien_thach_so',
    weeklyRewardItem: 'reward_item_dai_la_tinh',
    mainTitleVi: 'Đại La Đạo Quả',
    mainTitleEn: 'Da Luo Dao Fruit',
    hiddenHintVi: 'Huyết La Sát chọn phe quyết liệt — affinity đủ, hé tin về Bạch Đế Tử.',
    hiddenHintEn: 'Huyết La Sát picks sides hard — enough affinity, she names Bạch Đế Tử’s tells.',
    storyFlagIntro: 'flag_ch16_intro',
    storyFlagCleared: 'flag_ch16_cleared',
    storyFlagHidden: 'route_ch16_saved_prisoners',
    affinityNpcForHidden: 'npc_huyet_la_sat',
    affinityScore: 50,
  },
  /* ─── Quyển III ─── */
  {
    chapKey: 'ch17', chapNumber: 17, volumeKey: 'quyen_iii_thanh_dao',
    realmKey: 'chuan_thanh', realmOrder: 17,
    rewardPolicyKey: 'reward_policy_quyen_iii',
    primaryNpc: 'npc_lang_van_sinh',
    secondaryNpc: 'npc_moc_thanh_y',
    hiddenNpc: 'npc_han_da',
    boss: 'boss_tam_niem_hoa_than',
    storyDungeon: 'ch17_tam_niem_dai',
    region: 'region_tam_niem_dai',
    monster: 'monster_tam_niem_anh',
    collectItem: 'item_tam_niem_phan',
    mainRewardItem: 'reward_item_tam_niem_dao_an',
    sideRewardItem: 'reward_item_tam_niem_phu',
    hiddenRewardItem: 'reward_item_tam_niem_co_kinh',
    dailyRewardItem: 'reward_item_chuan_thanh_thach',
    weeklyRewardItem: 'reward_item_tam_niem_tinh',
    mainTitleVi: 'Trảm Tam Niệm',
    mainTitleEn: 'Sever Three Thoughts',
    hiddenHintVi: 'Hàn Dạ đã từng trảm sai một niệm — affinity đủ, cô kể vết sẹo cũ.',
    hiddenHintEn: 'Hàn Dạ once cut wrong — enough affinity, she shows the old scar.',
    storyFlagIntro: 'flag_ch17_intro',
    storyFlagCleared: 'flag_ch17_cleared',
    storyFlagHidden: 'route_ch17_tam_niem_truth',
    affinityNpcForHidden: 'npc_han_da',
    affinityScore: 55,
  },
  {
    chapKey: 'ch18', chapNumber: 18, volumeKey: 'quyen_iii_thanh_dao',
    realmKey: 'thanh_nhan', realmOrder: 18,
    rewardPolicyKey: 'reward_policy_quyen_iii',
    primaryNpc: 'npc_lang_van_sinh',
    secondaryNpc: 'npc_tich_thien_thanh_su',
    hiddenNpc: 'npc_to_nguyet_ly',
    boss: 'boss_tich_thien_phap_tuong',
    storyDungeon: 'ch18_thanh_nhan_kiep',
    region: 'region_thanh_nhan_dai',
    monster: 'monster_thanh_nhan_kiep_anh',
    collectItem: 'item_thanh_vi_phan',
    mainRewardItem: 'reward_item_dao_hieu_lenh',
    sideRewardItem: 'reward_item_thanh_nhan_phu',
    hiddenRewardItem: 'reward_item_tin_nguong_phan',
    dailyRewardItem: 'reward_item_chuan_thanh_thach',
    weeklyRewardItem: 'reward_item_thanh_nhan_tinh',
    mainTitleVi: 'Lập Đạo',
    mainTitleEn: 'Found a Dao',
    hiddenHintVi: 'Tô Nguyệt Ly thấy tín ngưỡng có hai mặt — affinity đủ, hé route trả lại.',
    hiddenHintEn: 'Tô Nguyệt Ly sees faith as a coin — enough affinity, she opens the return route.',
    storyFlagIntro: 'flag_ch18_intro',
    storyFlagCleared: 'flag_ch18_cleared',
    storyFlagHidden: 'route_ch18_thanh_doc_lap',
    affinityNpcForHidden: 'npc_to_nguyet_ly',
    affinityScore: 60,
  },
  {
    chapKey: 'ch19', chapNumber: 19, volumeKey: 'quyen_iii_thanh_dao',
    realmKey: 'hon_nguyen', realmOrder: 19,
    rewardPolicyKey: 'reward_policy_quyen_iii',
    primaryNpc: 'npc_lang_van_sinh',
    secondaryNpc: 'npc_moc_thanh_y',
    hiddenNpc: 'npc_hoa_thien_dao_to',
    boss: 'boss_hon_nguyen_co_thu',
    storyDungeon: 'ch19_hon_nguyen_chi_hai',
    region: 'region_hon_nguyen_chi_hai',
    monster: 'monster_hon_nguyen_song_quy',
    collectItem: 'item_hon_nguyen_thu_phan',
    mainRewardItem: 'reward_item_hon_nguyen_dao_an',
    sideRewardItem: 'reward_item_hon_nguyen_phu',
    hiddenRewardItem: 'reward_item_hon_nguyen_co_kinh',
    dailyRewardItem: 'reward_item_chuan_thanh_thach',
    weeklyRewardItem: 'reward_item_hon_nguyen_tinh',
    mainTitleVi: 'Hỗn Nguyên',
    mainTitleEn: 'Primordial Sea',
    hiddenHintVi: 'Hoa Thiên Đạo Tổ tàn ảnh có thể can dự nếu Đạo Liên đủ chín.',
    hiddenHintEn: 'The Patriarch remnant can mediate if the Dao Lotus is ripe enough.',
    storyFlagIntro: 'flag_ch19_intro',
    storyFlagCleared: 'flag_ch19_cleared',
    storyFlagHidden: 'route_ch19_co_thu_persuaded',
    affinityNpcForHidden: 'npc_hoa_thien_dao_to',
    affinityScore: 60,
  },
  {
    chapKey: 'ch20', chapNumber: 20, volumeKey: 'quyen_iii_thanh_dao',
    realmKey: 'dao_quan', realmOrder: 20,
    rewardPolicyKey: 'reward_policy_quyen_iii',
    primaryNpc: 'npc_lang_van_sinh',
    secondaryNpc: 'npc_to_nguyet_ly',
    hiddenNpc: 'npc_dao_vuc_chi_tam',
    boss: 'boss_dao_quan_doi_lap',
    storyDungeon: 'ch20_dao_vuc_tai_ach',
    region: 'region_dao_vuc_hoa_thien',
    monster: 'monster_dao_vuc_pham_quy',
    collectItem: 'item_dao_vuc_luat_phan',
    mainRewardItem: 'reward_item_dao_quan_an',
    sideRewardItem: 'reward_item_dao_vuc_phu',
    hiddenRewardItem: 'reward_item_dao_vuc_chi_tam_an',
    dailyRewardItem: 'reward_item_chuan_thanh_thach',
    weeklyRewardItem: 'reward_item_dao_quan_tinh',
    mainTitleVi: 'Đạo Vực',
    mainTitleEn: 'Dao Domain',
    hiddenHintVi: 'Đạo Vực Chi Tâm sống dậy khi quản trị Đạo Vực vừa nhân vừa luật.',
    hiddenHintEn: 'The Domain’s Heart awakens when rule is both humane and lawful.',
    storyFlagIntro: 'flag_ch20_intro',
    storyFlagCleared: 'flag_ch20_cleared',
    storyFlagHidden: 'route_ch20_luat_mem',
    affinityNpcForHidden: 'npc_dao_vuc_chi_tam',
    affinityScore: 65,
  },
  {
    chapKey: 'ch21', chapNumber: 21, volumeKey: 'quyen_iii_thanh_dao',
    realmKey: 'thien_dao', realmOrder: 21,
    rewardPolicyKey: 'reward_policy_quyen_iii',
    primaryNpc: 'npc_lang_van_sinh',
    secondaryNpc: 'npc_hoa_thien_dao_to',
    hiddenNpc: 'npc_tich_thien_thanh_su',
    boss: 'boss_tich_thien_thanh_su_chan_than',
    storyDungeon: 'ch21_thien_dao_ban_nga',
    region: 'region_the_gioi_chi_tam',
    monster: 'monster_thien_dao_anh_xa',
    collectItem: 'item_thien_dao_ban_nga_phan',
    mainRewardItem: 'reward_item_thien_dao_an',
    sideRewardItem: 'reward_item_thien_dao_phu',
    hiddenRewardItem: 'reward_item_tich_thien_chan_kinh',
    dailyRewardItem: 'reward_item_chuan_thanh_thach',
    weeklyRewardItem: 'reward_item_thien_dao_tinh',
    mainTitleVi: 'Thiên Đạo',
    mainTitleEn: 'Heavenly Dao',
    hiddenHintVi: 'Khi affinity đủ, Tịch Thiên Thánh Sứ có thể tự lộ một sự thật khó nuốt.',
    hiddenHintEn: 'With enough affinity, the Tịch Thiên Saint Envoy reveals a bitter truth.',
    storyFlagIntro: 'flag_ch21_intro',
    storyFlagCleared: 'flag_ch21_cleared',
    storyFlagHidden: 'route_ch21_thanh_su_truth',
    affinityNpcForHidden: 'npc_tich_thien_thanh_su',
    affinityScore: 70,
  },
  /* ─── Quyển IV ─── */
  {
    chapKey: 'ch22', chapNumber: 22, volumeKey: 'quyen_iv_ban_nguyen',
    realmKey: 'ban_nguyen', realmOrder: 22,
    rewardPolicyKey: 'reward_policy_quyen_iv',
    primaryNpc: 'npc_lang_van_sinh',
    secondaryNpc: 'npc_nguyen_linh_nu',
    hiddenNpc: 'npc_hoa_thien_dao_to',
    boss: 'boss_ban_nguyen_thu',
    storyDungeon: 'ch22_ban_nguyen_hai',
    region: 'region_ban_nguyen_hai',
    monster: 'monster_ban_nguyen_pham_quy',
    collectItem: 'item_ban_nguyen_khi_phan',
    mainRewardItem: 'reward_item_ban_nguyen_an',
    sideRewardItem: 'reward_item_ban_nguyen_phu',
    hiddenRewardItem: 'reward_item_ban_nguyen_co_kinh',
    dailyRewardItem: 'reward_item_ban_nguyen_thach',
    weeklyRewardItem: 'reward_item_ban_nguyen_tinh',
    mainTitleVi: 'Bản Nguyên Hải',
    mainTitleEn: 'Origin Sea',
    hiddenHintVi: 'Hoa Thiên Đạo Tổ tàn ảnh thì thầm khi Đạo Liên hé nụ trong nước nguyên.',
    hiddenHintEn: 'The Patriarch remnant whispers when the Dao Lotus buds in primal water.',
    storyFlagIntro: 'flag_ch22_intro',
    storyFlagCleared: 'flag_ch22_cleared',
    storyFlagHidden: 'route_ch22_dao_lien_evolved',
    affinityNpcForHidden: 'npc_hoa_thien_dao_to',
    affinityScore: 75,
  },
  {
    chapKey: 'ch23', chapNumber: 23, volumeKey: 'quyen_iv_ban_nguyen',
    realmKey: 'huyen_huyen', realmOrder: 23,
    rewardPolicyKey: 'reward_policy_quyen_iv',
    primaryNpc: 'npc_lang_van_sinh',
    secondaryNpc: 'npc_huyen_huyen_giam_quan',
    hiddenNpc: 'npc_to_nguyet_ly',
    boss: 'boss_vo_tuong_dao_anh',
    storyDungeon: 'ch23_huyen_huyen_co_bi',
    region: 'region_huyen_huyen_co_bi',
    monster: 'monster_ngoai_dao_anh',
    collectItem: 'item_co_bi_phan',
    mainRewardItem: 'reward_item_ngoai_dao_an',
    sideRewardItem: 'reward_item_huyen_huyen_phu',
    hiddenRewardItem: 'reward_item_huyen_huyen_chan_kinh',
    dailyRewardItem: 'reward_item_ban_nguyen_thach',
    weeklyRewardItem: 'reward_item_huyen_huyen_tinh',
    mainTitleVi: 'Huyền Huyền',
    mainTitleEn: 'Mystery Stele',
    hiddenHintVi: 'Tô Nguyệt Ly thấy được vế sau câu khắc — affinity đủ, đọc giúp người chơi.',
    hiddenHintEn: 'Tô Nguyệt Ly sees the back of the inscription — close enough, she reads it for the player.',
    storyFlagIntro: 'flag_ch23_intro',
    storyFlagCleared: 'flag_ch23_cleared',
    storyFlagHidden: 'route_ch23_ngoai_dao_seen',
    affinityNpcForHidden: 'npc_to_nguyet_ly',
    affinityScore: 75,
  },
  {
    chapKey: 'ch24', chapNumber: 24, volumeKey: 'quyen_iv_ban_nguyen',
    realmKey: 'vo_thuy', realmOrder: 24,
    rewardPolicyKey: 'reward_policy_quyen_iv',
    primaryNpc: 'npc_lang_van_sinh',
    secondaryNpc: 'npc_vo_thuy_lao_nhan',
    hiddenNpc: 'npc_moc_thanh_y',
    boss: 'boss_thoi_gian_tan_anh',
    storyDungeon: 'ch24_thoi_gian_luan_hai',
    region: 'region_thoi_gian_luan_hai',
    monster: 'monster_thoi_gian_vong_anh',
    collectItem: 'item_thoi_gian_phan',
    mainRewardItem: 'reward_item_thoi_gian_an',
    sideRewardItem: 'reward_item_vo_thuy_phu',
    hiddenRewardItem: 'reward_item_vo_thuy_ky_uc',
    dailyRewardItem: 'reward_item_ban_nguyen_thach',
    weeklyRewardItem: 'reward_item_vo_thuy_tinh',
    mainTitleVi: 'Vô Thủy',
    mainTitleEn: 'No Beginning',
    hiddenHintVi: 'Mộc Thanh Y giữ một ký ức từ Thanh Khê — affinity đủ, cô chia sẻ phiên bản gốc.',
    hiddenHintEn: 'Mộc Thanh Y holds a Thanh Khê memory — high affinity, she shares the original take.',
    storyFlagIntro: 'flag_ch24_intro',
    storyFlagCleared: 'flag_ch24_cleared',
    storyFlagHidden: 'route_ch24_truth_origin',
    affinityNpcForHidden: 'npc_moc_thanh_y',
    affinityScore: 80,
  },
  {
    chapKey: 'ch25', chapNumber: 25, volumeKey: 'quyen_iv_ban_nguyen',
    realmKey: 'vo_chung', realmOrder: 25,
    rewardPolicyKey: 'reward_policy_quyen_iv',
    primaryNpc: 'npc_lang_van_sinh',
    secondaryNpc: 'npc_vo_chung_dong_tu',
    hiddenNpc: 'npc_tich_thien_thanh_su',
    boss: 'boss_vo_chung_chi_mon',
    storyDungeon: 'ch25_vo_chung_chi_mon',
    region: 'region_tuong_lai_chien_truong',
    monster: 'monster_tuong_lai_vong_anh',
    collectItem: 'item_dinh_menh_phan',
    mainRewardItem: 'reward_item_vo_chung_an',
    sideRewardItem: 'reward_item_vo_chung_phu',
    hiddenRewardItem: 'reward_item_tich_thien_lai_thu',
    dailyRewardItem: 'reward_item_ban_nguyen_thach',
    weeklyRewardItem: 'reward_item_vo_chung_tinh',
    mainTitleVi: 'Vô Chung',
    mainTitleEn: 'No Ending',
    hiddenHintVi: 'Tịch Thiên Thánh Sứ tương lai gửi thư cho người chơi — affinity đủ, mở ra.',
    hiddenHintEn: 'The future Saint Envoy sends the player a letter — enough affinity, it opens.',
    storyFlagIntro: 'flag_ch25_intro',
    storyFlagCleared: 'flag_ch25_cleared',
    storyFlagHidden: 'route_ch25_future_warning',
    affinityNpcForHidden: 'npc_tich_thien_thanh_su',
    affinityScore: 85,
  },
  {
    chapKey: 'ch26', chapNumber: 26, volumeKey: 'quyen_iv_ban_nguyen',
    realmKey: 'vinh_hang', realmOrder: 26,
    rewardPolicyKey: 'reward_policy_quyen_iv',
    primaryNpc: 'npc_lang_van_sinh',
    secondaryNpc: 'npc_tich_thien_dao_chu',
    hiddenNpc: 'npc_hoa_thien_dao_to',
    boss: 'boss_tich_thien_dao_chu',
    storyDungeon: 'ch26_tich_thien_dao_chu',
    region: 'region_vinh_hang_dao_nguyen',
    monster: 'monster_tich_thien_dao_anh',
    collectItem: 'item_tich_thien_chan_phan',
    mainRewardItem: 'reward_item_vinh_hang_an',
    sideRewardItem: 'reward_item_vinh_hang_phu',
    hiddenRewardItem: 'reward_item_hoa_thien_phuc_kinh',
    dailyRewardItem: 'reward_item_ban_nguyen_thach',
    weeklyRewardItem: 'reward_item_vinh_hang_tinh',
    mainTitleVi: 'Vĩnh Hằng',
    mainTitleEn: 'Eternity',
    hiddenHintVi: 'Hoa Thiên Đạo Tổ tàn ảnh sống dậy khi người chơi chọn route phục sinh.',
    hiddenHintEn: 'The Patriarch remnant awakens when the player picks the rebirth route.',
    storyFlagIntro: 'flag_ch26_intro',
    storyFlagCleared: 'flag_ch26_cleared',
    storyFlagHidden: 'ending_hoa_thien_phuc_sinh',
    affinityNpcForHidden: 'npc_hoa_thien_dao_to',
    affinityScore: 90,
  },
  {
    chapKey: 'ch27', chapNumber: 27, volumeKey: 'quyen_iv_ban_nguyen',
    realmKey: 'hu_khong_chi_ton', realmOrder: 27,
    rewardPolicyKey: 'reward_policy_quyen_iv',
    primaryNpc: 'npc_lang_van_sinh',
    secondaryNpc: 'npc_hoa_thien_dao_to',
    hiddenNpc: 'npc_tich_thien_dao_chu',
    boss: 'boss_vo_dao_chung',
    storyDungeon: 'ch27_vo_dao_chung',
    region: 'region_hu_khong_ngoai_vuc',
    monster: 'monster_hu_khong_vong_anh',
    collectItem: 'item_vo_dao_chung_phan',
    mainRewardItem: 'reward_item_hu_khong_an',
    sideRewardItem: 'reward_item_hu_khong_phu',
    hiddenRewardItem: 'reward_item_tich_thien_van_co',
    dailyRewardItem: 'reward_item_ban_nguyen_thach',
    weeklyRewardItem: 'reward_item_hu_khong_tinh',
    mainTitleVi: 'Hư Không Chí Tôn',
    mainTitleEn: 'Void Sovereign',
    hiddenHintVi: 'Khi Tịch Thiên Đạo Chủ tin người chơi đủ, đề nghị Tân Ước được hé lộ.',
    hiddenHintEn: 'When the Tịch Thiên Dao Master trusts the player enough, the New Pact is offered.',
    storyFlagIntro: 'flag_ch27_intro',
    storyFlagCleared: 'flag_ch27_cleared',
    storyFlagHidden: 'ending_tich_thien_tan_uoc',
    affinityNpcForHidden: 'npc_tich_thien_dao_chu',
    affinityScore: 95,
  },
];

export const STORY_QUEST_EXPANSION: readonly Phase33QuestDef[] =
  CHAPTER_TEMPLATES.flatMap((template) => [
    ...mainQuestsFor(template),
    ...sideQuestsFor(template),
    ...branchQuestsFor(template),
    ...hiddenQuestFor(template),
    ...dailyQuestFor(template),
    ...weeklyQuestFor(template),
  ]);

export function phase33QuestByKey(questKey: string): Phase33QuestDef | undefined {
  return STORY_QUEST_EXPANSION.find((quest) => quest.questKey === questKey);
}

export function phase33QuestsByChapter(chapKey: string): readonly Phase33QuestDef[] {
  return STORY_QUEST_EXPANSION.filter((quest) => quest.chapKey === chapKey);
}

export function phase33QuestsByKind(kind: Phase33QuestKind): readonly Phase33QuestDef[] {
  return STORY_QUEST_EXPANSION.filter((quest) => quest.kind === kind);
}

export function phase33QuestsByVolume(volumeKey: string): readonly Phase33QuestDef[] {
  return STORY_QUEST_EXPANSION.filter((quest) => quest.volumeKey === volumeKey);
}

/** Trả danh sách story flag mới phát sinh từ catalog quest expansion. */
export function phase33StoryFlagsFromQuests(): readonly string[] {
  const out = new Set<string>();
  for (const q of STORY_QUEST_EXPANSION) {
    for (const flag of q.rewards.storyFlags ?? []) out.add(flag);
    for (const flag of q.requiredStoryFlags) out.add(flag);
    for (const step of q.steps) {
      if (step.kind === 'flag_set') out.add(step.targetId);
    }
  }
  return Array.from(out).sort();
}

/** Trả danh sách NPC referenced (chapter NPC + giver). */
export function phase33ReferencedNpcKeys(): readonly string[] {
  const out = new Set<string>();
  for (const chapter of STORY_CHAPTERS_V2) {
    for (const npc of chapter.mainNpcKeys) out.add(npc);
  }
  for (const quest of STORY_QUEST_EXPANSION) {
    out.add(quest.giverNpcKey);
    if (quest.requiredAffinityNpcKey) out.add(quest.requiredAffinityNpcKey);
    for (const aff of quest.rewards.affinity ?? []) out.add(aff.npcKey);
  }
  return Array.from(out).sort();
}

/** Trả danh sách boss referenced. */
export function phase33ReferencedBossKeys(): readonly string[] {
  const out = new Set<string>();
  for (const chapter of STORY_CHAPTERS_V2) {
    for (const boss of chapter.bossKeys) out.add(boss);
  }
  for (const quest of STORY_QUEST_EXPANSION) {
    for (const step of quest.steps) {
      if (step.kind === 'boss_defeat') out.add(step.targetId);
    }
  }
  return Array.from(out).sort();
}

/** Trả danh sách dungeon referenced. */
export function phase33ReferencedDungeonKeys(): readonly string[] {
  const out = new Set<string>();
  for (const chapter of STORY_CHAPTERS_V2) {
    for (const dgn of chapter.storyDungeonKeys) out.add(dgn);
  }
  for (const quest of STORY_QUEST_EXPANSION) {
    for (const step of quest.steps) {
      if (step.kind === 'dungeon_clear') out.add(step.targetId);
    }
  }
  return Array.from(out).sort();
}

/** Trả reward cap theo policy. */
export function phase33RewardCap(policyKey: Phase33RewardPolicyKey): Phase33RewardCapDef {
  return REWARD_CAP[policyKey];
}

/** Items referenced. */
export function phase33ReferencedItemKeys(): readonly string[] {
  const out = new Set<string>();
  for (const quest of STORY_QUEST_EXPANSION) {
    for (const item of quest.rewards.items ?? []) out.add(item.itemKey);
    for (const step of quest.steps) {
      if (step.kind === 'collect') out.add(step.targetId);
    }
  }
  return Array.from(out).sort();
}

/** Regions referenced. */
export function phase33ReferencedRegionKeys(): readonly string[] {
  const out = new Set<string>();
  for (const quest of STORY_QUEST_EXPANSION) {
    for (const step of quest.steps) {
      if (step.kind === 'explore') out.add(step.targetId);
    }
  }
  return Array.from(out).sort();
}
