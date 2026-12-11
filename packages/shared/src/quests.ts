/**
 * Quest catalog — Phase 12 PR-1 (Story / NPC / Quest catalog foundation).
 *
 * Static catalog: KHÔNG lưu DB, KHÔNG runtime persistence ở PR này.
 * - Phase 12 PR-2 sẽ thêm `QuestProgress` Prisma model + `QuestService.list/accept/progress/complete`.
 * - Phase 12 PR-3 sẽ thêm `QuestService.claim` đi qua `CurrencyService` / `ItemService` + `RewardLedger` idempotency.
 * - Phase 12 PR-5 sẽ wire main storyline `phamnhan_main_01` end-to-end với UI.
 *
 * Source design: `docs/story/TU_TIEN_LO_STORY_BIBLE.md` §9 + §11.
 * Progress tracker: `docs/story/PHASE12_STORY_PROGRESS.md` §5 Implemented quest chains.
 *
 * Quest naming convention (story bible §9): `<realm_code>_<type>_<seq>`.
 *   - realm_code = `REALMS[].key` (phamnhan / luyenkhi / truc_co / kim_dan / …).
 *   - type = `main` / `realm` / `sect` / `npc` / `grind`.
 *   - seq = 2-digit zero-padded số thứ tự trong cùng (realm, type).
 *
 * Phase 12 PR-1 (#425) catalog 15 quest cho 3 cảnh giới đầu (5 quest mỗi cảnh giới).
 * Phase 12 Story Foundation Extension (this PR) thêm 10 quest cho Kim Đan + Nguyên Anh
 * (5 quest mỗi cảnh giới), nâng tổng catalog lên 25 quest cho 5 cảnh giới đầu:
 *   - Phàm Nhân:  phamnhan_main_01, phamnhan_realm_01, phamnhan_sect_01, phamnhan_grind_01, phamnhan_npc_01.
 *   - Luyện Khí:  luyenkhi_main_01, luyenkhi_realm_01, luyenkhi_sect_01, luyenkhi_grind_01, luyenkhi_npc_01.
 *   - Trúc Cơ:    truc_co_main_01, truc_co_realm_01, truc_co_sect_01, truc_co_grind_01, truc_co_npc_01.
 *   - Kim Đan:    kim_dan_main_01, kim_dan_realm_01, kim_dan_sect_01, kim_dan_grind_01, kim_dan_npc_01.
 *   - Nguyên Anh: nguyen_anh_main_01, nguyen_anh_realm_01, nguyen_anh_sect_01, nguyen_anh_grind_01, nguyen_anh_npc_01.
 *
 * Chain key (cập nhật):
 *   - `hoa_thien_main`: main chain xuyên 5 cảnh giới (Lăng Vân Sinh giao, hoa_thien_main thread main + realm).
 *   - `moc_thanh_y_arc`: arc cứu Mộc Thanh Y, kéo dài Trúc Cơ → Kim Đan → Nguyên Anh (sect quests).
 *   - `huyet_la_sat_arc`: arc moral choice ma đạo, Kim Đan → Nguyên Anh (npc quests).
 *
 * Reward band tham khảo `docs/BALANCE_MODEL.md`. Reward đi qua `RewardLedger` ở Phase 12 PR-3.
 * Cảnh giới sau (Hoá Thần → Hư Không Chí Tôn) tách PR riêng theo recommended PR plan
 * trong `docs/story/PHASE12_STORY_PROGRESS.md` §7.
 */

import { PHASE21_MAIN_QUESTS } from './phase21-main-quests';
import { PHASE21_SIDE_QUESTS } from './phase21-side-quests';
import { PHASE21_BRANCH_QUESTS } from './phase21-branch-quests';
import { PHASE21_HIDDEN_QUESTS } from './phase21-hidden-quests';

/**
 * Quest type — match story bible naming (`main` / `realm` / `sect` / `npc` / `grind`).
 *
 * - `main`: cốt truyện chính, mỗi cảnh giới có 1 main quest (gate breakthrough).
 * - `realm`: nhiệm vụ riêng cảnh giới mở khoá gameplay (vd Linh Tuyền Động).
 * - `sect`: nhiệm vụ tông môn (Hoa Thiên Môn) — daily / contribute.
 * - `npc`: nhiệm vụ giao bởi NPC cụ thể (intro NPC + side story).
 * - `grind`: nhiệm vụ cày (kill / collect quantity) — repeatable trong PR-2 nếu cần.
 */
export type QuestKind = 'main' | 'realm' | 'sect' | 'npc' | 'grind' | 'side' | 'branch' | 'hidden';

/**
 * Quest step objective. Phase 12 PR-2 `QuestService.progress` sẽ track theo `(kind, targetType, targetId)`.
 * - `kill`: kill `count` quái có `targetType='monster'` + `targetId=<monster_key>`.
 * - `collect`: nhặt `count` item có `targetType='item'` + `targetId=<item_key>`.
 * - `talk`: nói chuyện với NPC `targetType='npc'` + `targetId=<npc_key>` (count=1).
 * - `explore`: vào region `targetType='region'` + `targetId=<region_key>` (count=1).
 * - `choice`: chọn `targetType='choice'` + `targetId=<choice_key>` (count=1, lưu vào karma/flag).
 */
export type QuestStepKind = 'kill' | 'collect' | 'talk' | 'explore' | 'choice';

export interface QuestChoiceOption {
  key: string;
  labelVi: string;
  labelEn: string;
  consequenceVi: string;
  consequenceEn: string;
}

export interface QuestStepDef {
  /** Step id unique trong cùng quest, format `step_<seq>`. */
  id: string;
  kind: QuestStepKind;
  /** Loại target: `monster` / `item` / `npc` / `region` / `choice`. Khớp với `kind`. */
  targetType: 'monster' | 'item' | 'npc' | 'region' | 'choice';
  /** Target id — match catalog tương ứng (monster_key / item_key / npc_key / region_key / choice_key). */
  targetId: string;
  /** Số lượng cần đạt (kill count / collect count). 1 cho talk/explore/choice. */
  count: number;
  /** Mô tả step cho UI (Vietnamese). */
  description: string;
  descriptionEn?: string;
  choiceOptions?: readonly QuestChoiceOption[];
}

/**
 * Phase 12.10.B — quest reward affinity entry.
 *
 * Mỗi quest có thể grant affinity cho nhiều NPC (vd main quest "Hoa Thiên
 * Tuyển Đồ" grant Lăng Vân Sinh + Mộc Thanh Y vì cả 2 đều xuất hiện trong
 * cốt truyện). `npcKey` phải ∈ `NPC_AFFINITY` catalog. `delta` phải > 0 và ≤
 * `AFFINITY_DELTA_CAP_PER_QUEST_REWARD` (catalog validator enforce).
 *
 * Idempotency: `QuestService.claim` CAS guard
 * `updateMany({ id, status: 'COMPLETED', claimedAt: null })` đảm bảo affinity
 * apply ĐÚNG 1 LẦN ngay cả khi player retry claim.
 */
export interface QuestAffinityRewardDef {
  npcKey: string;
  delta: number;
}

export interface QuestRewardDef {
  /** Linh Thạch (currency main). KHÔNG được < 0. */
  linhThach?: number;
  /** Tiên Ngọc (premium currency). Hiếm. */
  tienNgoc?: number;
  /** EXP cảnh giới. */
  exp?: number;
  /** Cống Hiến tông môn. */
  congHien?: number;
  /** Items reward. Item key match `ITEMS[].key`. */
  items?: ReadonlyArray<{ itemKey: string; qty: number }>;
  /**
   * Phase 12.10.B — affinity reward apply qua `NpcAffinityService.addAffinityTx`
   * trong cùng `QuestService.claim` transaction. CAS guard
   * (`claimedAt`) đảm bảo idempotent.
   */
  affinity?: ReadonlyArray<QuestAffinityRewardDef>;
}

export interface QuestDef {
  /** Unique key, format `<realm>_<type>_<seq>`. Match story bible §9. */
  key: string;
  /** Display name (Vietnamese). */
  name: string;
  nameEn?: string;
  /** Description / flavor text cho UI quest list. */
  description: string;
  descriptionEn?: string;
  kind: QuestKind;
  /**
   * Realm gate — match `REALMS[].key`. Player phải đạt realm này (order >= `requiredRealmOrder`)
   * mới available. Server-authoritative ở Phase 12 PR-2.
   */
  realmKey: string;
  requiredRealmOrder: number;
  /** NPC giao quest — match `NPCS[].key`. */
  giverNpcKey: string;
  /**
   * Chain key — group nhiều quest thành arc cốt truyện.
   * Vd `hoa_thien_main` = main chain xuyên suốt 3 cảnh giới đầu (PR này), `mộc_thanh_y_arc` = arc cứu Mộc Thanh Y.
   * `null` = standalone quest. Phase 12 PR-2 dùng `chainKey` để gate quest tiếp theo.
   */
  chainKey: string | null;
  /** Quest prerequisite — phải claim quest này trước khi available. `null` = không có prereq. */
  prerequisiteQuestKey: string | null;
  /** Optional chapter binding for expanded story journal catalogs. */
  chapterKey?: string;
  /** Optional order inside `chapterKey` or `chainKey`. */
  order?: number;
  /** Optional explicit previous key for journal rendering. Runtime still uses prerequisiteQuestKey. */
  previousQuestKey?: string | null;
  /** Optional explicit next key for journal rendering. */
  nextQuestKey?: string | null;
  /** Optional player-facing objective summary for journal UI. */
  objective?: string;
  objectiveEn?: string;
  /** Optional requirement summary for journal UI. */
  requirement?: string;
  requirementEn?: string;
  /** Optional NPC where quest starts; defaults to giverNpcKey. */
  startNpcKey?: string;
  /** Optional NPC where quest ends; defaults to giverNpcKey. */
  endNpcKey?: string;
  /** Optional story dialogue node ids used by start/progress/complete states. */
  dialogueKeys?: readonly string[];
  /** Steps theo thứ tự. UI render từ trên xuống. */
  steps: readonly QuestStepDef[];
  /** Reward khi claim — Phase 12 PR-3 đi qua `RewardLedger` idempotency `(characterId, QUEST_CLAIM, questKey)`. */
  rewards: QuestRewardDef;
  /** Tóm tắt lore link story bible. KHÔNG phải runtime gameplay text. */
  loreSummary: string;
}

/**
 * 15 quest cho 3 cảnh giới đầu. Reward band tham khảo BALANCE_MODEL — main quest reward cao hơn
 * grind/sect ~3-5x, realm quest mở khoá gameplay ~2x grind.
 *
 * Tất cả `targetId` placeholder (vd monster `son_thu`, item `linh_thao_so_cap`) sẽ wire với catalog
 * thực tế ở Phase 12 PR-2 (validation: target tồn tại trong `MONSTERS` / `ITEMS` / `NPCS` / `MAP_REGIONS`).
 * PR này CHỈ catalog quest definition — không validate cross-catalog (test ở PR-2).
 */
export const QUESTS: readonly QuestDef[] = [
  // ============================================================================
  // PHÀM NHÂN (realm order 0) — 5 quest
  // ============================================================================
  {
    key: 'phamnhan_main_01',
    name: 'Hoa Thiên Tuyển Đồ',
    description: 'Lăng Vân Sinh cho con thử việc ở ngoại môn. Mộc Thanh Y dẫn con ra Sơn Cốc, nơi Sơn Thử đang phá lối chuyển thuốc của tông môn.',
    descriptionEn: 'Ling Yunsheng offers you an outer-sect trial. Mu Qingyi takes you to Mountain Valley, where rodents have cut off the sect’s medicine route.',
    kind: 'main',
    realmKey: 'phamnhan',
    requiredRealmOrder: 0,
    giverNpcKey: 'npc_lang_van_sinh',
    chainKey: 'hoa_thien_main',
    prerequisiteQuestKey: null,
    steps: [
      {
        id: 'step_01',
        kind: 'talk',
        targetType: 'npc',
        targetId: 'npc_lang_van_sinh',
        count: 1,
        description: 'Diện kiến Lăng Vân Sinh chưởng môn.',
      },
      {
        id: 'step_02',
        kind: 'talk',
        targetType: 'npc',
        targetId: 'npc_moc_thanh_y',
        count: 1,
        description: 'Báo cáo Mộc Thanh Y đại sư tỷ — nhận hướng dẫn nhập môn.',
      },
      {
        id: 'step_03',
        kind: 'kill',
        targetType: 'monster',
        targetId: 'son_thu',
        count: 1,
        description: 'Hạ Sơn Thử đang chặn lối vận thuốc ở Sơn Cốc.',
        descriptionEn: 'Defeat the rodent blocking the medicine route in Mountain Valley.',
      },
    ],
    rewards: {
      linhThach: 100,
      exp: 200,
      items: [{ itemKey: 'so_kiem', qty: 1 }],
      // Phase 12.10.B — main quest gặp Lăng Vân Sinh + Mộc Thanh Y → affinity
      // foundation cho 2 NPC trục cốt truyện đầu game.
      affinity: [
        { npcKey: 'npc_lang_van_sinh', delta: 5 },
        { npcKey: 'npc_moc_thanh_y', delta: 3 },
      ],
    },
    loreSummary:
      'Onboarding chính tuyến. Hạt Giống Vô Danh trong hậu sơn lộ ra khi player giết Sơn Thử cuối cùng. Story bible §9.1 row 0.',
  },
  ...PHASE21_MAIN_QUESTS,
  ...PHASE21_SIDE_QUESTS,
  ...PHASE21_BRANCH_QUESTS,
  ...PHASE21_HIDDEN_QUESTS,
  {
    key: 'phamnhan_realm_01',
    name: 'Hạt Giống Vô Danh',
    description:
      'Hạt Giống Vô Danh trong hậu sơn vọng linh — Lăng Vân Sinh muốn con đi tìm hiểu nguồn gốc.',
    kind: 'realm',
    realmKey: 'phamnhan',
    requiredRealmOrder: 0,
    giverNpcKey: 'npc_lang_van_sinh',
    chainKey: 'hoa_thien_main',
    prerequisiteQuestKey: 'phamnhan_main_01',
    steps: [
      {
        id: 'step_01',
        kind: 'explore',
        targetType: 'region',
        targetId: 'hoa_thien_hau_son',
        count: 1,
        description: 'Xin Lăng Vân Sinh cho phép vào Hậu Sơn.',
      },
      {
        id: 'step_02',
        kind: 'collect',
        targetType: 'item',
        targetId: 'hat_giong_vo_danh',
        count: 1,
        description: 'Tìm Hạt Giống Vô Danh.',
      },
      {
        id: 'step_03',
        kind: 'talk',
        targetType: 'npc',
        targetId: 'npc_lang_van_sinh',
        count: 1,
        description: 'Mang Hạt Giống về cho Lăng Vân Sinh.',
      },
    ],
    rewards: {
      linhThach: 50,
      exp: 150,
      items: [{ itemKey: 'co_thien_dan', qty: 1 }],
      // Phase 12.10.B — Lăng Vân Sinh tin tưởng giao tìm Hạt Giống → +affinity.
      affinity: [{ npcKey: 'npc_lang_van_sinh', delta: 3 }],
    },
    loreSummary:
      'Hạt Giống = mảnh truyền thừa Hoa Thiên Đạo Tổ. Mở foreshadow endgame inheritance. Story bible §6 + §9.1.',
  },
  {
    key: 'phamnhan_sect_01',
    name: 'Hòm Thuốc Cho Đội Gác',
    description: 'Chuyến đi Sơn Cốc cho thấy hòm thuốc của đội trực đã cạn. Mộc Thanh Y nhờ con bổ sung một liều cho người gác đường.',
    descriptionEn: 'The valley patrol’s medicine chest is empty. Mu Qingyi asks you to replenish a dose for the road wardens.',
    kind: 'sect',
    realmKey: 'phamnhan',
    requiredRealmOrder: 0,
    giverNpcKey: 'npc_moc_thanh_y',
    chainKey: null,
    prerequisiteQuestKey: 'phamnhan_main_01',
    steps: [
      {
        id: 'step_01',
        kind: 'collect',
        targetType: 'item',
        targetId: 'huyet_chi_dan',
        count: 1,
        description: 'Chuẩn bị 1 Huyết Chỉ Đan từ Sơn Cốc hoặc cửa hàng.',
      },
    ],
    rewards: {
      linhThach: 30,
      exp: 50,
      congHien: 10,
      // Phase 12.10.B — Mộc Thanh Y kiểm tra tâm tính → +affinity khiêm nhường.
      affinity: [{ npcKey: 'npc_moc_thanh_y', delta: 4 }],
    },
    loreSummary: 'Sect daily prototype. Mộc Thanh Y dạy "tâm tu trước thân tu". Story bible §11.',
  },
  {
    key: 'phamnhan_grind_01',
    name: 'Diệt Sơn Thử',
    description: 'Sau đợt đầu, Sơn Thử lại bới kho thuốc vào chạng vạng. Dọn bầy ở lối Sơn Cốc để người gác đường có thời gian dời kho.',
    descriptionEn: 'Rodents are digging into the medicine store at dusk. Clear the valley approach so the wardens have time to move the supplies.',
    kind: 'grind',
    realmKey: 'phamnhan',
    requiredRealmOrder: 0,
    giverNpcKey: 'npc_moc_thanh_y',
    chainKey: null,
    prerequisiteQuestKey: null,
    steps: [
      {
        id: 'step_01',
        kind: 'kill',
        targetType: 'monster',
        targetId: 'son_thu',
        count: 5,
        description: 'Dọn 5 Sơn Thử dọc đường Sơn Cốc.',
      },
    ],
    rewards: {
      linhThach: 50,
      exp: 80,
    },
    loreSummary: 'Repeatable grind quest prototype — Phase 12 PR-2 sẽ wire repeatable flag.',
  },
  {
    key: 'phamnhan_npc_01',
    name: 'Linh Căn Vấn Đáp',
    description: 'Thấy con vội định đường tu sau ngày thử việc, Mộc Thanh Y đề nghị ghi lại mục đích đầu tiên. Sau này con có thể đọc lại lời mình đã chọn.',
    descriptionEn: 'Seeing you rush to choose a path, Mu Qingyi asks you to write down what first brought you here. You can revisit that answer later.',
    kind: 'npc',
    realmKey: 'phamnhan',
    requiredRealmOrder: 0,
    giverNpcKey: 'npc_moc_thanh_y',
    chainKey: null,
    prerequisiteQuestKey: 'phamnhan_main_01',
    steps: [
      {
        id: 'step_01',
        kind: 'talk',
        targetType: 'npc',
        targetId: 'npc_moc_thanh_y',
        count: 1,
        description: 'Nghe Mộc Thanh Y giảng linh căn ngũ hành.',
      },
      {
        id: 'step_02',
        kind: 'choice',
        targetType: 'choice',
        targetId: 'choice_linh_can_path',
        count: 1,
        description: 'Chọn hướng tu đầu tiên (Kim/Mộc/Thuỷ/Hoả/Thổ).',
        choiceOptions: [
          {
            key: 'protect',
            labelVi: 'Bảo vệ người đi đường',
            labelEn: 'Protect travelers',
            consequenceVi: 'Mộc Thanh Y ghi mục tiêu giữ lối thuốc cho người làng.',
            consequenceEn: 'Mu Qingyi records your pledge to keep the medicine trail open.',
          },
          {
            key: 'study',
            labelVi: 'Tìm hiểu dấu vết',
            labelEn: 'Study the traces',
            consequenceVi: 'Mộc Thanh Y lưu mục tiêu điều tra vào sổ.',
            consequenceEn: 'Mu Qingyi records your pledge to investigate the traces.',
          },
        ],
      },
    ],
    rewards: {
      linhThach: 40,
      exp: 60,
      items: [{ itemKey: 'linh_lo_dan', qty: 1 }],
      // Phase 12.10.B — Mộc Thanh Y giảng linh căn → +affinity dạy đệ tử mới.
      affinity: [{ npcKey: 'npc_moc_thanh_y', delta: 6 }],
    },
    loreSummary:
      'Tutorial linh căn — choice flag sẽ ảnh hưởng dialogue branch ở Luyện Khí. Story bible §9.1 row 0 + §11.',
  },

  // ============================================================================
  // LUYỆN KHÍ (realm order 1) — 5 quest
  // ============================================================================
  {
    key: 'luyenkhi_main_01',
    name: 'Linh Khí Nhập Thể',
    description:
      'Hạt Giống Vô Danh đổi nhịp mỗi khi dẫn linh khí từ Hắc Lâm. Lăng Vân Sinh cho con theo dấu luồng khí đến trận tâm, mang vật chứng về trước khi thử nhập thể lần nữa.',
    kind: 'main',
    realmKey: 'luyenkhi',
    requiredRealmOrder: 1,
    giverNpcKey: 'npc_lang_van_sinh',
    chainKey: 'hoa_thien_main',
    prerequisiteQuestKey: 'phamnhan_realm_01',
    steps: [
      {
        id: 'step_01',
        kind: 'explore',
        targetType: 'region',
        targetId: 'hac_lam',
        count: 1,
        description: 'Hỏi Lăng Vân Sinh cách dẫn khí để vào Hắc Lâm Tâm Thử.',
      },
      {
        id: 'step_02',
        kind: 'kill',
        targetType: 'monster',
        targetId: 'tich_linh_anh',
        count: 1,
        description: 'Hạ Tịch Linh Ảnh giữ trận ở Hắc Lâm.',
      },
      {
        id: 'step_03',
        kind: 'collect',
        targetType: 'item',
        targetId: 'tich_linh_chung_mau',
        count: 1,
        description: 'Vượt Hắc Lâm Tâm Thử để thu dấu vết Tịch Linh Chủng.',
      },
      {
        id: 'step_04',
        kind: 'talk',
        targetType: 'npc',
        targetId: 'npc_lang_van_sinh',
        count: 1,
        description: 'Đem dấu vết về cho Lăng Vân Sinh phân biệt linh khí thật và khí bị dẫn lệch.',
      },
    ],
    rewards: {
      linhThach: 300,
      exp: 800,
      items: [{ itemKey: 'linh_lo_dan', qty: 2 }],
      // Phase 12.10.B — main quest Lăng Vân Sinh Luyện Khí gate.
      affinity: [{ npcKey: 'npc_lang_van_sinh', delta: 8 }],
    },
    loreSummary:
      'Dấu vết Hắc Lâm cho thấy linh khí bị chuyển hướng có chủ đích. Lăng Vân Sinh dạy người chơi tự kiểm tra khí mạch trước khi dựng đạo cơ.',
  },
  {
    key: 'luyenkhi_realm_01',
    name: 'Linh Tuyền Mở Cửa',
    description: 'Biên bản Hắc Lâm cho thấy các vết rạn đổi màu theo dòng nước. Mộc Thanh Y dùng dược dịch thử phản ứng trước khi cho người đến xem linh tuyền.',
    descriptionEn: 'The Black Forest report shows that the cracks change color with the water flow. Mu Qingyi needs reagents to test them before sending anyone to the spring.',
    kind: 'realm',
    realmKey: 'luyenkhi',
    requiredRealmOrder: 1,
    giverNpcKey: 'npc_moc_thanh_y',
    chainKey: null,
    prerequisiteQuestKey: 'luyenkhi_main_01',
    steps: [
      {
        id: 'step_01',
        kind: 'talk',
        targetType: 'npc',
        targetId: 'npc_moc_thanh_y',
        count: 1,
        description: 'Nghe Mộc Thanh Y giải thích cách thử nước bên vết rạn.',
      },
      {
        id: 'step_02',
        kind: 'collect',
        targetType: 'item',
        targetId: 'linh_lo_dan',
        count: 2,
        description: 'Chuẩn bị 2 Linh Lộ Đan để thử phản ứng.',
      },
    ],
    rewards: {
      linhThach: 150,
      exp: 250,
    },
    loreSummary:
      'Mở khoá daily-limit dungeon — gate gameplay phía Phase 12.2.B DungeonRun runtime.',
  },
  {
    key: 'luyenkhi_sect_01',
    name: 'Hộ Pháp Tông Môn',
    description: 'Sau vụ Hắc Lâm, đội gác đi kiểm lại tuyến vận dược. Mộc Thanh Y nhờ con dọn đường và chuẩn bị một liều cứu thương cho chuyến trở về.',
    descriptionEn: 'After Black Forest, the wardens check the medicine route again. Mu Qingyi asks you to clear the path and bring a dose for the return journey.',
    kind: 'sect',
    realmKey: 'luyenkhi',
    requiredRealmOrder: 1,
    giverNpcKey: 'npc_moc_thanh_y',
    chainKey: null,
    prerequisiteQuestKey: 'luyenkhi_main_01',
    steps: [
      {
        id: 'step_01',
        kind: 'kill',
        targetType: 'monster',
        targetId: 'son_tac_dau_muc',
        count: 3,
        description: 'Đẩy lui 3 Sơn Tặc trên tuyến vận thuốc.',
      },
      {
        id: 'step_02',
        kind: 'collect',
        targetType: 'item',
        targetId: 'huyet_chi_dan',
        count: 1,
        description: 'Chuẩn bị 1 Huyết Chỉ Đan cho đội gác.',
      },
    ],
    rewards: {
      linhThach: 100,
      exp: 150,
      congHien: 30,
    },
    loreSummary: 'Sect defense gameplay prototype. Story bible §11.',
  },
  {
    key: 'luyenkhi_grind_01',
    name: 'Hắc Mộc Lâm Thanh Tẩy',
    description: 'Quái theo mùi lõi bị nứt đến khu rừng. Dọn một lượt ở Hắc Lâm để đội tuần có thể đưa dấu mốc mới vào.',
    descriptionEn: 'Beasts have followed the cracked core’s scent to the forest. Clear a patrol through Black Forest so the scouts can replace the markers.',
    kind: 'grind',
    realmKey: 'luyenkhi',
    requiredRealmOrder: 1,
    giverNpcKey: 'npc_moc_thanh_y',
    chainKey: null,
    prerequisiteQuestKey: null,
    steps: [
      {
        id: 'step_01',
        kind: 'kill',
        targetType: 'monster',
        targetId: 'hac_moc_yeu',
        count: 5,
        description: 'Dẹp 5 Hắc Mộc Yêu ở lối tuần tra.',
      },
    ],
    rewards: {
      linhThach: 200,
      exp: 350,
    },
    loreSummary: 'Repeatable grind quest level 2 — drop Mộc hệ linh thảo.',
  },
  {
    key: 'luyenkhi_npc_01',
    name: 'Lời Thách Đấu',
    description: 'Hàn Dạ bảo kết quả ở Hắc Lâm chỉ có giá trị khi người khác kiểm được. Hắn mời con thử sức hoặc cùng đối chiếu cách đọc dấu vết.',
    descriptionEn: 'Han Ye says the Black Forest findings only matter if someone else can verify them. He offers a sparring challenge or a chance to compare notes.',
    kind: 'npc',
    realmKey: 'luyenkhi',
    requiredRealmOrder: 1,
    giverNpcKey: 'npc_han_da',
    chainKey: 'han_da_rivalry',
    prerequisiteQuestKey: null,
    steps: [
      {
        id: 'step_01',
        kind: 'talk',
        targetType: 'npc',
        targetId: 'npc_han_da',
        count: 1,
        description: 'Diện kiến Hàn Dạ trên đỉnh Vạn Kiếm Phong.',
      },
      {
        id: 'step_02',
        kind: 'choice',
        targetType: 'choice',
        targetId: 'choice_han_da_duel',
        count: 1,
        description: 'Chọn nhận thách đấu hay từ chối.',
        choiceOptions: [
          {
            key: 'spar',
            labelVi: 'Thử sức với Hàn Dạ',
            labelEn: 'Accept a practice bout',
            consequenceVi: 'Hàn Dạ ghi lại lời hẹn đấu tập.',
            consequenceEn: 'Han Ye records the sparring agreement.',
          },
          {
            key: 'compare',
            labelVi: 'Đối chiếu biên bản',
            labelEn: 'Compare the reports',
            consequenceVi: 'Hai người ghi lại điểm chưa thống nhất trong biên bản.',
            consequenceEn: 'You record the points the reports disagree on.',
          },
        ],
      },
    ],
    rewards: {
      linhThach: 80,
      exp: 120,
      // Phase 12.10.B — Hàn Dạ rivalry khởi động — bất kể nhận / từ chối
      // đều tăng nhận thức của 2 bên. Affinity thấp nhưng không âm.
      affinity: [{ npcKey: 'npc_han_da', delta: 4 }],
    },
    loreSummary:
      'Mở rivalry chain với Hàn Dạ — branch karma sẽ kéo dài qua Trúc Cơ + Kim Đan. Story bible §6.',
  },

  // ============================================================================
  // TRÚC CƠ (realm order 2) — 5 quest
  // ============================================================================
  {
    key: 'truc_co_main_01',
    name: 'Trúc Đạo Cơ',
    description: 'Khi đạo cơ đã ổn, Lăng Vân Sinh mời con vào nội môn. Con chuẩn bị dược lực cho chuyến đi đầu tiên rồi ghi lời cam kết sẽ dùng điều mình học để làm gì.',
    descriptionEn: 'Once your foundation has settled, Ling Yunsheng invites you into the inner sect. Prepare a travel remedy and record what you intend to do with what you learn.',
    kind: 'main',
    realmKey: 'truc_co',
    requiredRealmOrder: 2,
    giverNpcKey: 'npc_lang_van_sinh',
    chainKey: 'hoa_thien_main',
    prerequisiteQuestKey: 'luyenkhi_main_01',
    steps: [
      {
        id: 'step_01',
        kind: 'collect',
        targetType: 'item',
        targetId: 'thanh_lam_dan',
        count: 1,
        description: 'Kiểm tra 1 Thanh Lam Đan dùng trên đường vào nội môn.',
      },
      {
        id: 'step_02',
        kind: 'choice',
        targetType: 'choice',
        targetId: 'choice_truc_co_path',
        count: 1,
        description: 'Ghi điều con sẽ làm sau khi vào nội môn.',
        choiceOptions: [
          {
            key: 'serve',
            labelVi: 'Giữ lời với ngoại môn',
            labelEn: 'Keep faith with the outer sect',
            consequenceVi: 'Sổ nội môn ghi ưu tiên giữ đường cho người đi sau.',
            consequenceEn: 'The inner-sect record notes your pledge to keep the route open.',
          },
          {
            key: 'inquire',
            labelVi: 'Theo dấu lõi nứt',
            labelEn: 'Investigate the cracked core',
            consequenceVi: 'Sổ nội môn ghi mục tiêu theo tận nguồn vết rạn.',
            consequenceEn: 'The register records your intent to trace the fissure to its source.',
          },
        ],
      },
      {
        id: 'step_03',
        kind: 'explore',
        targetType: 'region',
        targetId: 'moc_huyen_lam',
        count: 1,
        description: 'Vượt Ký Ức Cổ Thụ ở Mộc Huyền Lâm để đối chứng trước khi vào nội môn.',
      },
    ],
    rewards: {
      linhThach: 800,
      exp: 2500,
      items: [{ itemKey: 'co_thien_dan', qty: 1 }],
      // Phase 12.10.B — Trúc Cơ main quest — Lăng Vân Sinh trao Trúc Cơ Đan,
      // chính thức nội môn. Affinity step lớn nhất cho Lăng Vân Sinh.
      affinity: [{ npcKey: 'npc_lang_van_sinh', delta: 10 }],
    },
    loreSummary:
      'Player chính thức nội môn. Choice ảnh hưởng skill / dungeon / faction reputation về sau. Story bible §9.1 row 2.',
  },
  {
    key: 'truc_co_realm_01',
    name: 'Đạo Tâm Lựa Chọn',
    description: 'Những dấu vết mang về từ Hắc Lâm có thể đánh lừa người tưởng mình nhớ rõ. Con đối chiếu một ký ức với chứng tích trước khi ghi vào sổ tâm cảnh.',
    descriptionEn: 'The traces from Black Forest can fool even those who trust their memories. Compare a memory against the evidence before committing it to the trial record.',
    kind: 'realm',
    realmKey: 'truc_co',
    requiredRealmOrder: 2,
    giverNpcKey: 'npc_lang_van_sinh',
    chainKey: 'hoa_thien_main',
    prerequisiteQuestKey: 'truc_co_main_01',
    steps: [
      {
        id: 'step_01',
        kind: 'explore',
        targetType: 'region',
        targetId: 'tam_canh_phong_an',
        count: 1,
        description: 'Vào Tâm Cảnh Phong Ấn.',
      },
      {
        id: 'step_02',
        kind: 'kill',
        targetType: 'monster',
        targetId: 'tam_ma_anh',
        count: 3,
        description: 'Đánh bại 3 Tâm Ma Ảnh.',
      },
      {
        id: 'step_03',
        kind: 'choice',
        targetType: 'choice',
        targetId: 'choice_dao_tam',
        count: 1,
        description: 'Lựa chọn cốt lõi đạo tâm: Chính / Trung / Ma.',
        choiceOptions: [
          {
            key: 'keep',
            labelVi: 'Giữ ký ức để đối chứng',
            labelEn: 'Keep the memory as evidence',
            consequenceVi: 'Con ghi rõ phần chính mình có thể xác nhận.',
            consequenceEn: 'You record the portion you can verify yourself.',
          },
          {
            key: 'wait',
            labelVi: 'Hoãn kết luận',
            labelEn: 'Wait before ruling',
            consequenceVi: 'Con ghi câu hỏi cần người làm chứng trả lời.',
            consequenceEn: 'You record the question a witness still needs to answer.',
          },
        ],
      },
    ],
    rewards: {
      linhThach: 400,
      exp: 1000,
    },
    loreSummary:
      'Foreshadow Phase 11.5 Tâm Ma debuff (đã có) — choice ảnh hưởng future quest unlock. Story bible §11.',
  },
  {
    key: 'truc_co_sect_01',
    name: 'Cứu Đại Sư Tỷ',
    description: 'Mộc Thanh Y vào Mộc Huyền Lâm tìm đoàn vận thuốc mất liên lạc. Lăng Vân Sinh gửi con theo lối phụ để dẹp quỷ bám đường và mang thuốc giữ sức cho người bị thương.',
    descriptionEn: 'Mu Qingyi entered Mystic Wood to find a missing medicine convoy. Ling Yunsheng sends you along a side path to clear the spirits and bring restorative medicine.',
    kind: 'sect',
    realmKey: 'truc_co',
    requiredRealmOrder: 2,
    giverNpcKey: 'npc_lang_van_sinh',
    chainKey: 'moc_thanh_y_arc',
    prerequisiteQuestKey: 'truc_co_main_01',
    steps: [
      {
        id: 'step_01',
        kind: 'explore',
        targetType: 'region',
        targetId: 'vo_tru_coc',
        count: 1,
        description: 'Vào Vô Trụ Cốc.',
      },
      {
        id: 'step_02',
        kind: 'kill',
        targetType: 'monster',
        targetId: 'tich_linh_quy',
        count: 3,
        description: 'Dẹp 3 Tịch Linh Quỷ ở Mộc Huyền Lâm.',
      },
      {
        id: 'step_03',
        kind: 'collect',
        targetType: 'item',
        targetId: 'thanh_lam_dan',
        count: 1,
        description: 'Chuẩn bị 1 Thanh Lam Đan để đưa đội cứu hộ về.',
      },
      {
        id: 'step_04',
        kind: 'talk',
        targetType: 'npc',
        targetId: 'npc_moc_thanh_y',
        count: 1,
        description: 'Mang đan về cho Mộc Thanh Y — cứu sư tỷ.',
      },
    ],
    rewards: {
      linhThach: 600,
      exp: 1500,
      congHien: 100,
      items: [{ itemKey: 'co_thien_dan', qty: 1 }],
    },
    loreSummary:
      'Mộc Thanh Y arc — emotional beat đầu tiên. Tịch Thiên Điện gián tiếp. Story bible §6 + §11.',
  },
  {
    key: 'truc_co_grind_01',
    name: 'Linh Điền Khai Hoang',
    description: 'Dược điền Hoa Thiên cần giống mới sau đợt cứu hộ. Lấy một phần Linh Thảo ở Mộc Huyền Lâm để Mộc Thanh Y có thể chia giống cho cả hai đội trực.',
    descriptionEn: 'The sect garden needs new stock after the rescue. Bring Spirit Herbs from Mystic Wood so Mu Qingyi can share the seedlings between the wardens.',
    kind: 'grind',
    realmKey: 'truc_co',
    requiredRealmOrder: 2,
    giverNpcKey: 'npc_moc_thanh_y',
    chainKey: null,
    prerequisiteQuestKey: null,
    steps: [
      {
        id: 'step_01',
        kind: 'collect',
        targetType: 'item',
        targetId: 'linh_thao',
        count: 5,
        description: 'Chọn 5 Linh Thảo từ Mộc Huyền Lâm để ươm lại.',
      },
    ],
    rewards: {
      linhThach: 500,
      exp: 800,
      congHien: 80,
    },
    loreSummary: 'Repeatable grind level 3 — feeds linh điền system (long-term Phase 13).',
  },
  {
    key: 'truc_co_npc_01',
    name: 'Bóng Trong Sương',
    description: 'Tô Nguyệt Ly giữ một bản chép có hai lớp chữ. Nàng chỉ cho con xem chỗ người chép lại cố tình bỏ mất một cái tên.',
    descriptionEn: 'Su Yueli has a copy with two layers of writing. She shows you where a later scribe left out a name.',
    kind: 'npc',
    realmKey: 'truc_co',
    requiredRealmOrder: 2,
    giverNpcKey: 'npc_to_nguyet_ly',
    chainKey: 'to_nguyet_ly_hidden',
    prerequisiteQuestKey: null,
    steps: [
      {
        id: 'step_01',
        kind: 'talk',
        targetType: 'npc',
        targetId: 'npc_to_nguyet_ly',
        count: 1,
        description: 'Gặp Tô Nguyệt Ly trong sương Vạn Tỉnh.',
      },
      {
        id: 'step_02',
        kind: 'explore',
        targetType: 'region',
        targetId: 'van_tinh',
        count: 1,
        description: 'Đọc bản chép dưới ánh đèn và tìm chỗ thiếu tên.',
      },
      {
        id: 'step_03',
        kind: 'choice',
        targetType: 'choice',
        targetId: 'choice_to_nguyet_ly_trust',
        count: 1,
        description: 'Lựa chọn tin Tô Nguyệt Ly hay báo Lăng Vân Sinh.',
        choiceOptions: [
          {
            key: 'private',
            labelVi: 'Giao bản chép cho Tô Nguyệt Ly giữ',
            labelEn: 'Leave the copy with Su Yueli',
            consequenceVi: 'Nàng ghi lời hẹn đối chiếu khi tìm được người chép.',
            consequenceEn: 'She records a promise to compare it with the original scribe.',
          },
          {
            key: 'report',
            labelVi: 'Đưa bản sao vào hồ sơ Hoa Thiên',
            labelEn: 'File a copy with the sect',
            consequenceVi: 'Lời khai của nàng được ghi kèm bản sao.',
            consequenceEn: 'Her testimony accompanies the copy.',
          },
        ],
      },
    ],
    rewards: {
      linhThach: 300,
      exp: 600,
      // Phase 12.10.B — Tô Nguyệt Ly hidden chain — gặp lần đầu, affinity
      // foundation. Player tiếp tục gift sau để unlock dialogue Kim Đan.
      affinity: [{ npcKey: 'npc_to_nguyet_ly', delta: 6 }],
    },
    loreSummary:
      'Hidden quest chain — endgame inheritance foreshadow. Branch trust → unlock Hoa Thiên Đạo Tổ relics ở Kim Đan. Story bible §6 + §11.',
  },

  // ============================================================================
  // KIM ĐAN (realm order 3) — 5 quest
  // ============================================================================
  {
    key: 'kim_dan_main_01',
    name: 'Kết Đan Phong Ba',
    description: 'Tịch Thiên đã lần theo người mang dấu vết từ Hắc Lâm. Con chuẩn bị thuốc hồi sức trước khi vào Kim Sơn Mạch lấy chứng cứ về kẻ đã ra lệnh ám sát.',
    descriptionEn: 'Silent Heaven has traced the Black Forest evidence to its bearer. Stock restorative medicine before entering Gold Mountain to find who ordered the ambush.',
    kind: 'main',
    realmKey: 'kim_dan',
    requiredRealmOrder: 3,
    giverNpcKey: 'npc_lang_van_sinh',
    chainKey: 'hoa_thien_main',
    prerequisiteQuestKey: 'truc_co_main_01',
    steps: [
      {
        id: 'step_01',
        kind: 'collect',
        targetType: 'item',
        targetId: 'thanh_lam_dan',
        count: 1,
        description: 'Chuẩn bị 1 Thanh Lam Đan trước khi lần dấu thích khách.',
      },
      {
        id: 'step_02',
        kind: 'kill',
        targetType: 'monster',
        targetId: 'tich_thien_sat_thu',
        count: 1,
        description: 'Chặn Tịch Thiên Sát Thủ ở Kim Sơn Mạch.',
      },
      {
        id: 'step_03',
        kind: 'choice',
        targetType: 'choice',
        targetId: 'choice_kim_dan_di_tuong',
        count: 1,
        description: 'Chọn chứng cứ sẽ bảo toàn trước.',
        choiceOptions: [
          {
            key: 'witness',
            labelVi: 'Giữ lời khai người sống sót',
            labelEn: 'Preserve the witness statement',
            consequenceVi: 'Con ưu tiên đưa lời khai về tông môn.',
            consequenceEn: 'You secure the statement for the sect first.',
          },
          {
            key: 'trace',
            labelVi: 'Niêm phong vết trận',
            labelEn: 'Seal the array trace',
            consequenceVi: 'Con giữ vết trận nguyên trạng để đối chiếu.',
            consequenceEn: 'You preserve the array trace for comparison.',
          },
        ],
      },
      {
        id: 'step_04',
        kind: 'talk',
        targetType: 'npc',
        targetId: 'npc_lang_van_sinh',
        count: 1,
        description: 'Báo cáo Lăng Vân Sinh sau khi kết đan thành công.',
      },
    ],
    rewards: {
      linhThach: 2000,
      exp: 7500,
      items: [{ itemKey: 'co_thien_dan', qty: 2 }],
    },
    loreSummary:
      'Người chơi kết Kim Đan và bị Tịch Thiên Điện để ý. Mở Tịch Thiên tuyến (long-term). Story bible §9.1 row 3 + §11 (Ngày kết Kim Đan).',
  },
  {
    key: 'kim_dan_realm_01',
    name: 'Kim Đan Dị Tượng',
    description: 'Dị tượng xuất hiện sau cuộc giao tranh ở Kim Sơn Mạch. Lấy mẫu Tinh Thiết tại đó để so hoa văn với dấu ấn trên vách.',
    descriptionEn: 'A strange pattern followed the fighting in Gold Mountain. Bring back Refined Iron to compare its markings with those on the wall.',
    kind: 'realm',
    realmKey: 'kim_dan',
    requiredRealmOrder: 3,
    giverNpcKey: 'npc_lang_van_sinh',
    chainKey: 'hoa_thien_main',
    prerequisiteQuestKey: 'kim_dan_main_01',
    steps: [
      {
        id: 'step_01',
        kind: 'explore',
        targetType: 'region',
        targetId: 'kim_son_mach',
        count: 1,
        description: 'Vào Kim Sơn Mạch — bí cảnh Kim Đan tầng đầu.',
      },
      {
        id: 'step_02',
        kind: 'kill',
        targetType: 'monster',
        targetId: 'kim_son_yeu',
        count: 3,
        description: 'Dọn 3 Kim Sơn Yêu ở lối vào mạch quặng.',
      },
      {
        id: 'step_03',
        kind: 'collect',
        targetType: 'item',
        targetId: 'tinh_thiet',
        count: 2,
        description: 'Đối chứng 2 Tinh Thiết lấy ở Kim Sơn Mạch.',
      },
    ],
    rewards: {
      linhThach: 1200,
      exp: 4000,
      items: [{ itemKey: 'tieu_phuc_dan', qty: 2 }],
    },
    loreSummary:
      'Mở pháp bảo sơ cấp + bí cảnh Kim Đan. Foreshadow Kim Đan dị tượng affinity. Story bible §9.1 row 3.',
  },
  {
    key: 'kim_dan_sect_01',
    name: 'Phòng Tuyến Hoa Thiên',
    description: 'Lời khai ở Mộc Huyền Lâm giúp xác định đường đột kích Hoa Thiên. Con theo đội Mộc Thanh Y giữ lối thoát và tìm vật liệu để sửa các mốc bị phá.',
    descriptionEn: 'Testimony from Mystic Wood revealed the approach used to raid the sect. Hold the evacuation route with Mu Qingyi and find material to repair the broken markers.',
    kind: 'sect',
    realmKey: 'kim_dan',
    requiredRealmOrder: 3,
    giverNpcKey: 'npc_moc_thanh_y',
    chainKey: 'moc_thanh_y_arc',
    prerequisiteQuestKey: 'truc_co_sect_01',
    steps: [
      {
        id: 'step_01',
        kind: 'explore',
        targetType: 'region',
        targetId: 'hoa_thien_kim_tran',
        count: 1,
        description: 'Vào Hoa Thiên Kim Trận — vòng phòng thủ thứ ba.',
      },
      {
        id: 'step_02',
        kind: 'kill',
        targetType: 'monster',
        targetId: 'kim_dan_yeu_thu',
        count: 4,
        description: 'Đẩy lui 4 yêu thú ở đường rút.',
      },
      {
        id: 'step_03',
        kind: 'collect',
        targetType: 'item',
        targetId: 'tinh_thiet',
        count: 3,
        description: 'Chuẩn bị 3 Tinh Thiết để thay lõi mốc.',
      },
      {
        id: 'step_04',
        kind: 'talk',
        targetType: 'npc',
        targetId: 'npc_moc_thanh_y',
        count: 1,
        description: 'Báo cáo Mộc Thanh Y — sư tỷ ngày càng yếu, cần thuốc.',
      },
    ],
    rewards: {
      linhThach: 1500,
      exp: 3000,
      congHien: 200,
    },
    loreSummary:
      'Mộc arc tiếp diễn — Tịch Linh Chủng tăng cường, sư tỷ dần mất kiểm soát. Foreshadow Nguyên Anh tâm cảnh. Story bible §11 (Tâm ma đại sư tỷ).',
  },
  {
    key: 'kim_dan_grind_01',
    name: 'Săn Bạc Lang Quần',
    description: 'Đàn Bạc Lang dồn người chở quặng khỏi đường chính. Con dọn một đoạn an toàn để họ đưa chuyến hàng cuối cùng về Hoa Thiên.',
    descriptionEn: 'Silver wolves drove the ore carriers off the main trail. Clear one stretch so the last shipment can reach the sect.',
    kind: 'grind',
    realmKey: 'kim_dan',
    requiredRealmOrder: 3,
    giverNpcKey: 'npc_moc_thanh_y',
    chainKey: null,
    prerequisiteQuestKey: null,
    steps: [
      {
        id: 'step_01',
        kind: 'kill',
        targetType: 'monster',
        targetId: 'bac_lang_quan',
        count: 5,
        description: 'Dọn 5 Bạc Lang trên tuyến vận quặng.',
      },
    ],
    rewards: {
      linhThach: 800,
      exp: 1600,
    },
    loreSummary:
      'Repeatable grind level 4 — drop Bạc Lang da để craft Kim Đan giáp.',
  },
  {
    key: 'kim_dan_npc_01',
    name: 'Máu Trên Thềm Đá',
    description: 'Huyết La Sát đứng bên một người sống sót ở Thanh Khê. Con mang thuốc cầm máu để người ấy tự kể chuyện trước khi bất kỳ ai đưa ra phán quyết.',
    descriptionEn: 'Blood Rakshasa stands beside a survivor at Clear Creek. Bring medicine so the survivor can speak before anyone passes judgment.',
    kind: 'npc',
    realmKey: 'kim_dan',
    requiredRealmOrder: 3,
    giverNpcKey: 'npc_huyet_la_sat',
    chainKey: 'huyet_la_sat_arc',
    prerequisiteQuestKey: 'kim_dan_main_01',
    steps: [
      {
        id: 'step_01',
        kind: 'explore',
        targetType: 'region',
        targetId: 'thanh_khe_thon',
        count: 1,
        description: 'Vào Thanh Khê Thôn điều tra hiện trường.',
      },
      {
        id: 'step_02',
        kind: 'collect',
        targetType: 'item',
        targetId: 'huyet_chi_dan',
        count: 1,
        description: 'Tìm Huyết Chỉ Đan — manh mối ma đạo.',
      },
      {
        id: 'step_03',
        kind: 'talk',
        targetType: 'npc',
        targetId: 'npc_huyet_la_sat',
        count: 1,
        description: 'Diện kiến Huyết La Sát — nghe sự thật về quá khứ Hoa Thiên.',
      },
      {
        id: 'step_04',
        kind: 'choice',
        targetType: 'choice',
        targetId: 'choice_huyet_la_sat_meeting',
        count: 1,
        description: 'Chọn lập trường: nghe / cảnh báo / từ chối Huyết La Sát.',
        choiceOptions: [
          {
            key: 'stay',
            labelVi: 'Ở lại nghe người sống sót',
            labelEn: 'Stay and listen to the survivor',
            consequenceVi: 'Biên bản Thanh Khê lưu lời khai trực tiếp.',
            consequenceEn: 'The Clear Creek report preserves the firsthand account.',
          },
          {
            key: 'escort',
            labelVi: 'Hộ tống người ấy đi trước',
            labelEn: 'Escort the survivor first',
            consequenceVi: 'Biên bản lưu quyết định hoãn hỏi đến chỗ an toàn.',
            consequenceEn: 'The report records your choice to wait until the witness is safe.',
          },
        ],
      },
    ],
    rewards: {
      linhThach: 1000,
      exp: 2200,
      // Phase 12.10.B — Huyết La Sát arc — affinity foundation cho ma đạo
      // moral chain. Player nghe / cảnh báo / từ chối vẫn nhận baseline.
      affinity: [{ npcKey: 'npc_huyet_la_sat', delta: 5 }],
    },
    loreSummary:
      'Mở moral choice ma đạo flag. Huyết La Sát từng là đệ tử Hoa Thiên — reveal mặt tối chính đạo. Story bible §6 + §11 (Máu Trên Thềm Đá).',
  },

  // ============================================================================
  // NGUYÊN ANH (realm order 4) — 5 quest
  // ============================================================================
  {
    key: 'nguyen_anh_main_01',
    name: 'Nguyên Anh Vấn Tâm',
    description: 'Tâm ma nhắc lại những lần con phải chọn giữa chứng cứ và vội phán xét. Lăng Vân Sinh yêu cầu con nhìn thẳng một ký ức sai lệch và tự viết điều sẽ làm khác đi.',
    descriptionEn: 'The inner demons recall moments when you chose between evidence and a quick judgment. Ling Yunsheng asks you to face a distorted memory and write what you would do differently.',
    kind: 'main',
    realmKey: 'nguyen_anh',
    requiredRealmOrder: 4,
    giverNpcKey: 'npc_lang_van_sinh',
    chainKey: 'hoa_thien_main',
    prerequisiteQuestKey: 'kim_dan_main_01',
    steps: [
      {
        id: 'step_01',
        kind: 'explore',
        targetType: 'region',
        targetId: 'nguyen_anh_tam_canh',
        count: 1,
        description: 'Vào Tâm Cảnh Nguyên Anh — đối mặt ký ức quá khứ.',
      },
      {
        id: 'step_02',
        kind: 'kill',
        targetType: 'monster',
        targetId: 'tam_ma_nguyen_anh',
        count: 2,
        description: 'Vượt qua 2 Tâm Ma ở Hoàng Thổ Huyệt.',
      },
      {
        id: 'step_03',
        kind: 'choice',
        targetType: 'choice',
        targetId: 'choice_nguyen_anh_tam_dao',
        count: 1,
        description: 'Ghi điều khiến con đọc sai ký ức.',
        choiceOptions: [
          {
            key: 'fear',
            labelVi: 'Ghi rõ nỗi sợ',
            labelEn: 'Record the fear',
            consequenceVi: 'Con ghi lại lần nỗi sợ khiến mình quy tội quá sớm.',
            consequenceEn: 'You record where fear made you judge too soon.',
          },
          {
            key: 'attachment',
            labelVi: 'Ghi rõ điều còn chấp',
            labelEn: 'Record the attachment',
            consequenceVi: 'Con ghi điều mình cố giữ dù chứng cứ đã thay đổi.',
            consequenceEn: 'You record what you held onto after the evidence changed.',
          },
        ],
      },
      {
        id: 'step_04',
        kind: 'talk',
        targetType: 'npc',
        targetId: 'npc_lang_van_sinh',
        count: 1,
        description: 'Báo cáo Lăng Vân Sinh — tâm đạo đã định.',
      },
    ],
    rewards: {
      linhThach: 5000,
      exp: 18000,
      items: [{ itemKey: 'cuu_huyen_dan', qty: 2 }],
    },
    loreSummary:
      'Trảm tâm ma + chọn tâm đạo (Trảm Tam Niệm prep). Foreshadow Chuẩn Thánh §9.1 row 17. Story bible §9.1 row 4 + §11.',
  },
  {
    key: 'nguyen_anh_realm_01',
    name: 'Tâm Cảnh Phá Chấp',
    description: 'Một lời thề cũ tiếp tục lặp lại trong tâm cảnh. Chuẩn bị đan dược và tìm chấp niệm giữ lời thề ấy để tách lời hứa khỏi nỗi sợ.',
    descriptionEn: 'An old vow keeps repeating in the trial. Prepare a remedy and find the attachment sustaining the vow, then separate the promise from the fear behind it.',
    kind: 'realm',
    realmKey: 'nguyen_anh',
    requiredRealmOrder: 4,
    giverNpcKey: 'npc_lang_van_sinh',
    chainKey: 'hoa_thien_main',
    prerequisiteQuestKey: 'nguyen_anh_main_01',
    steps: [
      {
        id: 'step_01',
        kind: 'explore',
        targetType: 'region',
        targetId: 'tam_canh_phong_an',
        count: 1,
        description: 'Vào Tâm Cảnh Phong Ấn lần thứ hai (deep sealing).',
      },
      {
        id: 'step_02',
        kind: 'collect',
        targetType: 'item',
        targetId: 'thanh_lam_dan',
        count: 1,
        description: 'Tìm Thanh Lam Đan — vật liệu Thanh Tâm cao cấp.',
      },
      {
        id: 'step_03',
        kind: 'kill',
        targetType: 'monster',
        targetId: 'chap_niem_anh',
        count: 2,
        description: 'Hạ 2 Chấp Niệm Ảnh để kết thúc vòng lặp.',
      },
    ],
    rewards: {
      linhThach: 3000,
      exp: 9000,
    },
    loreSummary:
      'Mở Thanh Tâm Đan tầng cao + foreshadow Trảm Tam Niệm Chuẩn Thánh. Story bible §9.1 row 4.',
  },
  {
    key: 'nguyen_anh_sect_01',
    name: 'Tâm Ma Của Đại Sư Tỷ',
    description: 'Mộc Thanh Y bị mắc kẹt trong ký ức về chuyến hộ tống đầu tiên. Theo dấu thuốc nàng để lại và đưa nàng về phòng tuyến để chính nàng kể lại sự việc.',
    descriptionEn: 'Mu Qingyi is trapped in a memory of her first escort. Follow the medicine she left and bring her back so she can tell the wardens what happened.',
    kind: 'sect',
    realmKey: 'nguyen_anh',
    requiredRealmOrder: 4,
    giverNpcKey: 'npc_moc_thanh_y',
    chainKey: 'moc_thanh_y_arc',
    prerequisiteQuestKey: 'kim_dan_sect_01',
    steps: [
      {
        id: 'step_01',
        kind: 'explore',
        targetType: 'region',
        targetId: 'moc_thanh_y_tam_canh',
        count: 1,
        description: 'Vào tâm cảnh Mộc Thanh Y.',
      },
      {
        id: 'step_02',
        kind: 'kill',
        targetType: 'monster',
        targetId: 'ky_uc_meo',
        count: 3,
        description: 'Dẹp 3 Ký Ức Méo cản đường đưa Mộc Thanh Y về.',
      },
      {
        id: 'step_03',
        kind: 'collect',
        targetType: 'item',
        targetId: 'thanh_lam_dan',
        count: 2,
        description: 'Lấy 2 Thanh Lam Đan để chế Thanh Tâm Đan cứu sư tỷ.',
      },
      {
        id: 'step_04',
        kind: 'choice',
        targetType: 'choice',
        targetId: 'choice_moc_thanh_y_save',
        count: 1,
        description: 'Chọn hy sinh tài nguyên cứu nhanh hay cày thuốc dài hơi.',
        choiceOptions: [
          {
            key: 'return',
            labelVi: 'Đưa Mộc Thanh Y ra trước',
            labelEn: 'Bring Mu Qingyi out first',
            consequenceVi: 'Con ghi lại nơi còn ký ức để quay lại cùng nàng.',
            consequenceEn: 'You mark the remaining memory so you can return together.',
          },
          {
            key: 'witness',
            labelVi: 'Để nàng tự gọi tên người mất',
            labelEn: 'Let her name those she lost',
            consequenceVi: 'Con ở cạnh làm chứng khi nàng hoàn tất lời kể.',
            consequenceEn: 'You stay as a witness while she finishes her account.',
          },
        ],
      },
      {
        id: 'step_05',
        kind: 'talk',
        targetType: 'npc',
        targetId: 'npc_moc_thanh_y',
        count: 1,
        description: 'Đưa đan về cho Mộc Thanh Y — tỉnh hồi tâm cảnh.',
      },
    ],
    rewards: {
      linhThach: 4000,
      exp: 12000,
      congHien: 400,
      items: [{ itemKey: 'cuu_huyen_dan', qty: 2 }],
      // Phase 12.10.B — Nguyên Anh Mộc arc cao trào. Affinity reward toàn
      // catalog (cap 40 — dùng 15 vẫn an toàn) cho Mộc Thanh Y.
      affinity: [{ npcKey: 'npc_moc_thanh_y', delta: 15 }],
    },
    loreSummary:
      'Mộc arc cao trào — emotional beat lớn nhất Phase 12. Foreshadow Tịch Thiên Đạo Chủ. Story bible §11 (Tâm ma của đại sư tỷ).',
  },
  {
    key: 'nguyen_anh_grind_01',
    name: 'Hoang Thổ Huyết Tế',
    description: 'Sau vụ cứu người, Hoàng Thổ Huyệt vẫn còn mảnh hiệu lệnh gọi quỷ. Thu Phù Văn Ngọc để trên bàn đối chứng, giúp đội tuần phân biệt lệnh thật và lệnh giả.',
    descriptionEn: 'After the rescue, fragments at Earthen Hollow still summon spirits. Bring Runic Jade to the evidence table so the patrol can spot forged orders.',
    kind: 'grind',
    realmKey: 'nguyen_anh',
    requiredRealmOrder: 4,
    giverNpcKey: 'npc_moc_thanh_y',
    chainKey: null,
    prerequisiteQuestKey: null,
    steps: [
      {
        id: 'step_01',
        kind: 'kill',
        targetType: 'monster',
        targetId: 'hoang_tho_quy',
        count: 5,
        description: 'Dẹp 5 Hoàng Thổ Quỷ bảo vệ mảnh hiệu lệnh.',
      },
      {
        id: 'step_02',
        kind: 'collect',
        targetType: 'item',
        targetId: 'phu_van_ngoc',
        count: 3,
        description: 'Dùng 3 Phù Văn Ngọc ở Hoàng Thổ Huyệt làm mẫu đối chứng.',
      },
    ],
    rewards: {
      linhThach: 1800,
      exp: 4500,
    },
    loreSummary:
      'Repeatable grind level 5 — feeds Hoa Thiên kim trận + Nguyên Anh refining.',
  },
  {
    key: 'nguyen_anh_npc_01',
    name: 'Đêm Trảm Niệm',
    description: 'Lời khai từ Thanh Khê đủ để lần ra nơi Huyết Ảnh sinh sôi. Cùng Huyết La Sát phá ổ rồi quyết định giao chứng cứ cho người nào giữ.',
    descriptionEn: 'The Clear Creek testimony reveals where the Blood Shades gather. Break the nest with Blood Rakshasa and decide who should safeguard the evidence.',
    kind: 'npc',
    realmKey: 'nguyen_anh',
    requiredRealmOrder: 4,
    giverNpcKey: 'npc_huyet_la_sat',
    chainKey: 'huyet_la_sat_arc',
    prerequisiteQuestKey: 'kim_dan_npc_01',
    steps: [
      {
        id: 'step_01',
        kind: 'talk',
        targetType: 'npc',
        targetId: 'npc_huyet_la_sat',
        count: 1,
        description: 'Diện kiến Huyết La Sát ở Hoang Mộ.',
      },
      {
        id: 'step_02',
        kind: 'kill',
        targetType: 'monster',
        targetId: 'huyet_anh',
        count: 3,
        description: 'Hạ 3 Huyết Ảnh ở Hoàng Thổ Huyệt.',
      },
      {
        id: 'step_03',
        kind: 'choice',
        targetType: 'choice',
        targetId: 'choice_huyet_la_sat_judgement',
        count: 1,
        description: 'Chọn nơi lưu chứng cứ của người sống sót.',
        choiceOptions: [
          {
            key: 'sect',
            labelVi: 'Giao biên bản cho Hoa Thiên',
            labelEn: 'File the evidence with the sect',
            consequenceVi: 'Hoa Thiên giữ biên bản cùng tên người làm chứng.',
            consequenceEn: 'The sect holds the evidence and the witness names.',
          },
          {
            key: 'village',
            labelVi: 'Gửi bản đối chứng cho Thanh Khê',
            labelEn: 'Leave a copy at Clear Creek',
            consequenceVi: 'Người làng giữ bản sao để đối chiếu về sau.',
            consequenceEn: 'The village retains a copy for future review.',
          },
        ],
      },
    ],
    rewards: {
      linhThach: 2500,
      exp: 6000,
      items: [{ itemKey: 'cuu_huyen_dan', qty: 1 }],
      // Phase 12.10.B — đêm trảm niệm — chain tiếp với Huyết La Sát.
      affinity: [{ npcKey: 'npc_huyet_la_sat', delta: 8 }],
    },
    loreSummary:
      'Karma branch quyết định Huyết La Sát thành đồng minh / kẻ thù ở Hoá Thần. Mở ma đạo flag (long-term). Story bible §11 (Máu trên thềm đá).',
  },
] as const;

export function questByKey(key: string): QuestDef | undefined {
  return QUESTS.find((q) => q.key === key);
}

export function questsByRealm(realmKey: string): QuestDef[] {
  return QUESTS.filter((q) => q.realmKey === realmKey);
}

export function questsByGiver(npcKey: string): QuestDef[] {
  return QUESTS.filter((q) => q.giverNpcKey === npcKey);
}

export function questsByKind(kind: QuestKind): QuestDef[] {
  return QUESTS.filter((q) => q.kind === kind);
}

export function questsByChain(chainKey: string): QuestDef[] {
  return QUESTS.filter((q) => q.chainKey === chainKey);
}

/**
 * Server-authoritative gate — quest available với character đang ở `realmOrder`.
 * Lưu ý: PR này KHÔNG check prerequisite + KHÔNG check faction. Phase 12 PR-2 sẽ wire đầy đủ.
 */
export function questsAvailableAtRealm(realmOrder: number): QuestDef[] {
  return QUESTS.filter((q) => q.requiredRealmOrder <= realmOrder);
}
