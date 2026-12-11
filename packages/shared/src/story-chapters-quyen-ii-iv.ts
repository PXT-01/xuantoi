/**
 * Story chapters — Phase 33.0 Tu Tiên Lộ Quyển II–IV catalog foundation.
 *
 * Layer này KHÔNG đè catalog `STORY_CHAPTERS` (Phase 21 chap 1–8) trong
 * `story-chapters.ts`. Mục tiêu là mở rộng tiến trình cốt truyện Chap 9–27
 * (Quyển II: Tiên Giới Tù Thiên, Quyển III: Thánh Đạo Vấn Thiên, Quyển IV:
 * Bản Nguyên Vĩnh Hằng) ở mức **catalog static** + **runtime hook**.
 *
 * Kiến trúc:
 *   - `STORY_CHAPTERS_V2` — 19 chương Chap 9–27, mỗi chương khai báo:
 *       requiredRealmKey/order, mainNpcKeys, bossKeys, dungeonKeys, mainQuest /
 *       sideQuest / hiddenQuest / dailyQuest / weeklyQuest keys, storyFlagKeys,
 *       endingFlagKeys (Quyển IV), rewardPolicyKey, repeatableAfterClear.
 *   - Helper `phase33ChapterByKey`, `phase33ChaptersByVolume`,
 *     `phase33ChaptersByRealmOrder` để API/UI dùng.
 *
 * Reward policy keys (catalog-only, runtime áp dụng ở phase sau):
 *   - `reward_policy_quyen_ii` — Quyển II: bind reward + daily/weekly cap +
 *     no top item.
 *   - `reward_policy_quyen_iii` — Quyển III: tăng cap cho Thánh Cảnh / Đạo Vực
 *     nhưng cấm grant Tiên Ngọc nạp + cấm Thánh Vị/Đạo Quả miễn phí.
 *   - `reward_policy_quyen_iv` — Quyển IV: endgame, ending route flags, cấm
 *     grant Bản Nguyên Khí/Vĩnh Hằng/Hư Không bừa bãi.
 *
 * Tiến độ triển khai Phase 33 ở `docs/story/PHASE12_STORY_PROGRESS.md`.
 *
 * Source canon: `docs/story/TU_TIEN_LO_QUYEN_II_TIEN_GIOI.md`,
 * `docs/story/TU_TIEN_LO_QUYEN_III_THANH_DAO_VAN_THIEN.md`,
 * `docs/story/TU_TIEN_LO_QUYEN_IV_BAN_NGUYEN_VINH_HANG.md`.
 */

import type { QuestChoiceOption } from './quests';
import { REALMS, realmByKey } from './realms';

export type Phase33VolumeKey =
  | 'quyen_ii_tien_gioi'
  | 'quyen_iii_thanh_dao'
  | 'quyen_iv_ban_nguyen';

export type Phase33RewardPolicyKey =
  | 'reward_policy_quyen_ii'
  | 'reward_policy_quyen_iii'
  | 'reward_policy_quyen_iv';

export interface Phase33RepeatableConfig {
  /** Có daily quest sau khi clear chap. */
  daily: boolean;
  /** Có weekly quest sau khi clear chap. */
  weekly: boolean;
  /** Số lần claim daily/ngày. */
  dailyCap: number;
  /** Số lần claim weekly/tuần. */
  weeklyCap: number;
}

export interface Phase33ChapterDef {
  /** Unique key, format `ch{NN}` (ch09 .. ch27). */
  chapKey: string;
  /** Số chương (9..27) cho UI sort. */
  chapNumber: number;
  /** Volume key. */
  volumeKey: Phase33VolumeKey;
  titleVi: string;
  titleEn: string;
  themeVi: string;
  themeEn: string;
  /** Realm key (match `REALMS[].key`). */
  requiredRealmKey: string;
  /** Realm order (match `REALMS[].order`). Test enforce. */
  requiredRealmOrder: number;
  /** Previous chap key (null nếu là Chap 9 — gate boundary từ Phase 21 chap 8). */
  previousChapKey: string | null;
  /** Next chap key (null nếu là Chap 27 endgame). */
  nextChapKey: string | null;
  /** NPC chính xuất hiện (match `npc_*` key). */
  mainNpcKeys: readonly string[];
  /** Boss chính của chap (match `boss_*` key). */
  bossKeys: readonly string[];
  /** Hệ thống mở khoá sau chap (display + hook). */
  unlocks: readonly string[];
  /** Quest chính tuyến — 5 quest mỗi chap. */
  mainQuestKeys: readonly string[];
  /** Quest phụ giới thiệu trong mục lục chương. */
  sideQuestKeys: readonly string[];
  /** Quest ẩn / cơ duyên — 1 quest mỗi chap. */
  hiddenQuestKeys: readonly string[];
  /** Daily repeatable sau khi clear (≥ 0). */
  dailyQuestKeys: readonly string[];
  /** Weekly repeatable sau khi clear (≥ 0). */
  weeklyQuestKeys: readonly string[];
  /** Story dungeon templates gắn chap (≥ 1). */
  storyDungeonKeys: readonly string[];
  /** Story flag mới phát sinh trong chap (intro + clear + route + boss). */
  storyFlagKeys: readonly string[];
  /** Ending route flag (chỉ Quyển IV — Chap 26–27). */
  endingFlagKeys: readonly string[];
  /** Dialogue node ids cho chap (Phase 33 dialogue catalog). */
  dialogueNodeKeys: readonly string[];
  /** Reward policy key (xem `Phase33RewardPolicyKey`). */
  rewardPolicyKey: Phase33RewardPolicyKey;
  /** Cấu hình repeatable sau khi clear. */
  repeatableAfterClear: Phase33RepeatableConfig;
  /** Tóm tắt cốt truyện ngắn cho UI tooltip (Vietnamese). */
  summaryVi: string;
  /** English summary (i18n parity). */
  summaryEn: string;
}

function mainQuestKeysFor(chapNumber: number): readonly string[] {
  const padded = String(chapNumber).padStart(2, '0');
  return [
    `q_ch${padded}_main_01`,
    `q_ch${padded}_main_02`,
    `q_ch${padded}_main_03`,
    `q_ch${padded}_main_04`,
    `q_ch${padded}_main_05`,
  ];
}

function sideQuestKeysFor(chapNumber: number): readonly string[] {
  const padded = String(chapNumber).padStart(2, '0');
  return [
    `q_ch${padded}_side_01`,
    `q_ch${padded}_side_02`,
    `q_ch${padded}_side_03`,
    `q_ch${padded}_side_12`,
  ];
}

function hiddenQuestKeysFor(chapNumber: number): readonly string[] {
  const padded = String(chapNumber).padStart(2, '0');
  return [`q_ch${padded}_hidden_01`];
}

function dailyQuestKeysFor(chapNumber: number): readonly string[] {
  const padded = String(chapNumber).padStart(2, '0');
  return [`q_ch${padded}_daily_01`];
}

function weeklyQuestKeysFor(chapNumber: number): readonly string[] {
  const padded = String(chapNumber).padStart(2, '0');
  return [`q_ch${padded}_weekly_01`];
}

function rewardPolicyFor(volume: Phase33VolumeKey): Phase33RewardPolicyKey {
  switch (volume) {
    case 'quyen_ii_tien_gioi':
      return 'reward_policy_quyen_ii';
    case 'quyen_iii_thanh_dao':
      return 'reward_policy_quyen_iii';
    case 'quyen_iv_ban_nguyen':
      return 'reward_policy_quyen_iv';
  }
}

type Phase33ChapterSeed = Omit<
  Phase33ChapterDef,
  | 'mainQuestKeys'
  | 'sideQuestKeys'
  | 'hiddenQuestKeys'
  | 'dailyQuestKeys'
  | 'weeklyQuestKeys'
  | 'rewardPolicyKey'
  | 'volumeKey'
  | 'repeatableAfterClear'
  | 'summaryVi'
  | 'summaryEn'
>;

const QUYEN_II_TIEN_GIOI: readonly Phase33ChapterSeed[] = [
  {
    chapKey: 'ch09',
    chapNumber: 9,
    titleVi: 'Cửu Trọng Thiên Kiếp',
    titleEn: 'Nine-Layer Heavenly Tribulation',
    themeVi: 'Vượt Cửu Trọng Thiên Kiếp khi Tịch Thiên Ấn lén cắm ngầm dưới linh mạch.',
    themeEn: 'Cross the nine-layer tribulation while a Tịch Thiên seal sabotages the spirit vein.',
    requiredRealmKey: 'do_kiep',
    requiredRealmOrder: 9,
    previousChapKey: null,
    nextChapKey: 'ch10',
    mainNpcKeys: [
      'npc_lang_van_sinh',
      'npc_moc_thanh_y',
      'npc_han_da',
      'npc_huyet_la_sat',
    ],
    bossKeys: ['boss_thien_kiep_hoa_than'],
    unlocks: [
      'Cửu Trọng Kiếp Đài',
      'Đường vào Tiên Giới',
      'Tiên Thạch sơ cấp',
      'Tiên Khí sơ cấp',
    ],
    storyDungeonKeys: ['ch09_cuu_trong_thien_kiep'],
    storyFlagKeys: [
      'flag_ch09_intro',
      'flag_ch09_tichthien_an_found',
      'flag_ch09_cleared',
      'flag_ch10_unlocked',
      'route_ch09_inner_demon_resolved',
    ],
    endingFlagKeys: [],
    dialogueNodeKeys: [
      'dlg_ch09_intro',
      'dlg_ch09_preboss',
      'dlg_ch09_postboss',
      'dlg_ch09_choice',
    ],
  },
  {
    chapKey: 'ch10',
    chapNumber: 10,
    titleVi: 'Phi Thăng Doanh',
    titleEn: 'Ascension Camp',
    themeVi: 'Phi thăng giả bị Tiên Đình lùa vào trại lao động, thuế tài nguyên, xiềng luật.',
    themeEn: 'Ascendants are herded into Tiên Đình labor camps with resource taxes and law chains.',
    requiredRealmKey: 'nhan_tien',
    requiredRealmOrder: 10,
    previousChapKey: 'ch09',
    nextChapKey: 'ch11',
    mainNpcKeys: [
      'npc_lang_van_sinh',
      'npc_to_nguyet_ly',
      'npc_luc_binh',
      'npc_van_kim_nuong',
    ],
    bossKeys: ['boss_tien_gioi_giam_cong'],
    unlocks: [
      'Danh vọng Phi Thăng Giả',
      'Trạm tiếp tế Phi Thăng Doanh',
      'Phân biệt Tiên Đình / Phản Tiên Đình (sơ cấp)',
    ],
    storyDungeonKeys: ['ch10_phi_thang_doanh_mine_break'],
    storyFlagKeys: [
      'flag_ch10_intro',
      'flag_ch10_doanh_truong_seen',
      'flag_ch10_cleared',
      'flag_ch11_unlocked',
      'route_ch10_saved_prisoners',
    ],
    endingFlagKeys: [],
    dialogueNodeKeys: [
      'dlg_ch10_intro',
      'dlg_ch10_preboss',
      'dlg_ch10_postboss',
      'dlg_ch10_choice',
    ],
  },
  {
    chapKey: 'ch11',
    chapNumber: 11,
    titleVi: 'Tiểu Tiên Mạch Đầu Tiên',
    titleEn: 'First Minor Immortal Vein',
    themeVi: 'Đặt nền móng Phân Điện Hoa Thiên đầu tiên trên Tiên Giới, đối đầu Địa Mạch Tiên Thú.',
    themeEn: 'Build the first Hoa Thiên branch palace in Tiên Giới and face the Earth Vein Beast.',
    requiredRealmKey: 'dia_tien',
    requiredRealmOrder: 11,
    previousChapKey: 'ch10',
    nextChapKey: 'ch12',
    mainNpcKeys: [
      'npc_lang_van_sinh',
      'npc_moc_thanh_y',
      'npc_to_nguyet_ly',
    ],
    bossKeys: ['boss_dia_mach_tien_thu'],
    unlocks: [
      'Tiên Phủ',
      'Phân Điện Hoa Thiên Tiên Giới',
      'Tiên Mạch khai thác sơ cấp',
    ],
    storyDungeonKeys: ['ch11_tieu_tien_mach_guardian'],
    storyFlagKeys: [
      'flag_ch11_intro',
      'flag_ch11_mach_secured',
      'flag_ch11_cleared',
      'flag_ch12_unlocked',
      'route_ch11_branch_palace_built',
    ],
    endingFlagKeys: [],
    dialogueNodeKeys: [
      'dlg_ch11_intro',
      'dlg_ch11_preboss',
      'dlg_ch11_postboss',
    ],
  },
  {
    chapKey: 'ch12',
    chapNumber: 12,
    titleVi: 'Thiên Môn Không Mở Cho Kẻ Nghèo',
    titleEn: 'The Heavenly Gate Does Not Open to the Poor',
    themeVi: 'Tiên Đình chặn Tiên Thuật trừ người nộp đủ thuế — người chơi gia nhập Phản Tiên Đình.',
    themeEn: 'Tiên Đình locks immortal arts behind a tax wall; the player joins the counter-court.',
    requiredRealmKey: 'thien_tien',
    requiredRealmOrder: 12,
    previousChapKey: 'ch11',
    nextChapKey: 'ch13',
    mainNpcKeys: [
      'npc_lang_van_sinh',
      'npc_han_da',
      'npc_luc_binh',
      'npc_van_kim_nuong',
    ],
    bossKeys: ['boss_thien_mon_thu_tuong'],
    unlocks: [
      'Tiên Thuật',
      'Tiên Đình',
      'Phản Tiên Đình',
      'Thiên Môn thí luyện',
    ],
    storyDungeonKeys: ['ch12_thien_mon_trial'],
    storyFlagKeys: [
      'flag_ch12_intro',
      'flag_ch12_trial_passed',
      'flag_ch12_cleared',
      'flag_ch13_unlocked',
      'route_ch12_anti_tien_dinh',
      'route_ch12_tien_dinh',
    ],
    endingFlagKeys: [],
    dialogueNodeKeys: [
      'dlg_ch12_intro',
      'dlg_ch12_preboss',
      'dlg_ch12_postboss',
      'dlg_ch12_choice',
    ],
  },
  {
    chapKey: 'ch13',
    chapNumber: 13,
    titleVi: 'Sử Sách Bị Xóa',
    titleEn: 'Histories Erased',
    themeVi: 'Hoa Thiên Tiên Vực bị xóa khỏi sử Tiên Giới; người chơi khôi phục truyền thừa cổ.',
    themeEn: 'The Hoa Thiên Immortal Domain is erased from Tiên Giới history; the player recovers lost lineage.',
    requiredRealmKey: 'huyen_tien',
    requiredRealmOrder: 13,
    previousChapKey: 'ch12',
    nextChapKey: 'ch14',
    mainNpcKeys: [
      'npc_lang_van_sinh',
      'npc_to_nguyet_ly',
      'npc_hoa_thien_dao_to',
    ],
    bossKeys: ['boss_huyen_co_khoi_loi'],
    unlocks: [
      'Di tích Tiên Vực',
      'Cổ truyền thừa Hoa Thiên',
      'Dấu pháp tắc cổ',
    ],
    storyDungeonKeys: ['ch13_thu_kho_cam'],
    storyFlagKeys: [
      'flag_ch13_intro',
      'flag_ch13_thu_kho_opened',
      'flag_ch13_cleared',
      'flag_ch14_unlocked',
      'route_ch13_lineage_restored',
    ],
    endingFlagKeys: [],
    dialogueNodeKeys: [
      'dlg_ch13_intro',
      'dlg_ch13_preboss',
      'dlg_ch13_postboss',
    ],
  },
  {
    chapKey: 'ch14',
    chapNumber: 14,
    titleVi: 'Kim Thân Bất Hủ',
    titleEn: 'Indestructible Golden Body',
    themeVi: 'Luyện Kim Thân — nền tảng chống pháp tắc cao cấp; đối đầu Kim Giáp Tiên Quan.',
    themeEn: 'Forge the Golden Body — a foundation against higher law; face the Golden Guard.',
    requiredRealmKey: 'kim_tien',
    requiredRealmOrder: 14,
    previousChapKey: 'ch13',
    nextChapKey: 'ch15',
    mainNpcKeys: [
      'npc_lang_van_sinh',
      'npc_moc_thanh_y',
      'npc_han_da',
    ],
    bossKeys: ['boss_kim_giap_tien_quan'],
    unlocks: [
      'Kim Thân',
      'Tiên Khí cao',
      'Bộ Tiên Khí sơ cấp',
    ],
    storyDungeonKeys: ['ch14_kim_than_tri'],
    storyFlagKeys: [
      'flag_ch14_intro',
      'flag_ch14_kim_than_forged',
      'flag_ch14_cleared',
      'flag_ch15_unlocked',
    ],
    endingFlagKeys: [],
    dialogueNodeKeys: [
      'dlg_ch14_intro',
      'dlg_ch14_preboss',
      'dlg_ch14_postboss',
    ],
  },
  {
    chapKey: 'ch15',
    chapNumber: 15,
    titleVi: 'Thái Ất Tranh Pháp',
    titleEn: 'Tai Yi Law Contest',
    themeVi: 'Tranh pháp tắc sơ cấp với Thái Ất Pháp Linh; mở set Tiên Khí và pháp tắc nguyên thủy.',
    themeEn: 'Contest primary law against the Tai Yi Spirit; open primal law and Tiên Khí sets.',
    requiredRealmKey: 'thai_at_kim_tien',
    requiredRealmOrder: 15,
    previousChapKey: 'ch14',
    nextChapKey: 'ch16',
    mainNpcKeys: [
      'npc_lang_van_sinh',
      'npc_han_da',
      'npc_to_nguyet_ly',
    ],
    bossKeys: ['boss_thai_at_phap_linh'],
    unlocks: [
      'Pháp tắc sơ cấp',
      'Bộ Tiên Khí Thái Ất',
      'Manh mối Đại La Đạo Quả',
    ],
    storyDungeonKeys: ['ch15_thai_at_phap_linh'],
    storyFlagKeys: [
      'flag_ch15_intro',
      'flag_ch15_phap_seed_obtained',
      'flag_ch15_cleared',
      'flag_ch16_unlocked',
    ],
    endingFlagKeys: [],
    dialogueNodeKeys: [
      'dlg_ch15_intro',
      'dlg_ch15_preboss',
      'dlg_ch15_postboss',
    ],
  },
  {
    chapKey: 'ch16',
    chapNumber: 16,
    titleVi: 'Đại La Bất Diệt',
    titleEn: 'Da Luo Imperishable',
    themeVi: 'Bạch Đế Tử lộ diện; người chơi hoàn chỉnh Đại La Đạo Quả, mở đường Chuẩn Thánh.',
    themeEn: 'Bạch Đế Tử reveals himself; the player completes the Da Luo Dao Fruit and unlocks the Saint path.',
    requiredRealmKey: 'dai_la_kim_tien',
    requiredRealmOrder: 16,
    previousChapKey: 'ch15',
    nextChapKey: 'ch17',
    mainNpcKeys: [
      'npc_lang_van_sinh',
      'npc_moc_thanh_y',
      'npc_han_da',
      'npc_to_nguyet_ly',
      'npc_huyet_la_sat',
    ],
    bossKeys: ['boss_bach_de_tu'],
    unlocks: [
      'Đạo Quả Đại La',
      'Đường tới Chuẩn Thánh',
      'Đường sang Quyển III',
    ],
    storyDungeonKeys: ['ch16_bach_de_final'],
    storyFlagKeys: [
      'flag_ch16_intro',
      'flag_ch16_bach_de_truth',
      'flag_ch16_cleared',
      'flag_volume_ii_cleared',
      'flag_volume_iii_unlocked',
      'route_ch16_saved_prisoners',
    ],
    endingFlagKeys: [],
    dialogueNodeKeys: [
      'dlg_ch16_intro',
      'dlg_ch16_preboss',
      'dlg_ch16_postboss',
      'dlg_ch16_choice',
    ],
  },
];

const QUYEN_III_THANH_DAO: readonly Phase33ChapterSeed[] = [
  {
    chapKey: 'ch17',
    chapNumber: 17,
    titleVi: 'Trảm Tam Niệm',
    titleEn: 'Sever the Three Thoughts',
    themeVi: 'Ba ký ức buộc người bước vào Chuẩn Thánh nhìn lại cái giá của những lời hứa.',
    themeEn: 'Three memories force the Sage Candidate to reckon with the cost of old promises.',
    requiredRealmKey: 'chuan_thanh',
    requiredRealmOrder: 17,
    previousChapKey: 'ch16',
    nextChapKey: 'ch18',
    mainNpcKeys: [
      'npc_lang_van_sinh',
      'npc_moc_thanh_y',
      'npc_han_da',
      'npc_huyet_la_sat',
    ],
    bossKeys: ['boss_tam_niem_hoa_than'],
    unlocks: [
      'Lời giải Tam Niệm',
      'Thử thách Thánh Cảnh',
      'Tam Niệm Đài',
    ],
    storyDungeonKeys: ['ch17_tam_niem_dai'],
    storyFlagKeys: [
      'flag_ch17_intro',
      'flag_ch17_niem_tham_resolved',
      'flag_ch17_niem_so_resolved',
      'flag_ch17_niem_chap_resolved',
      'flag_ch17_cleared',
      'flag_ch18_unlocked',
    ],
    endingFlagKeys: [],
    dialogueNodeKeys: [
      'dlg_ch17_intro',
      'dlg_ch17_preboss',
      'dlg_ch17_postboss',
      'dlg_ch17_choice',
    ],
  },
  {
    chapKey: 'ch18',
    chapNumber: 18,
    titleVi: 'Lập Đạo Không Quỳ Trời',
    titleEn: 'Found a Dao Without Kneeling to Heaven',
    themeVi: 'Chọn đạo hiệu, lập Thánh vị, đối đầu Tịch Thiên Pháp Tướng và Thành Thánh Kiếp.',
    themeEn: 'Choose a dao title, claim sainthood, face the Tịch Thiên Dharma Avatar and the Saint Tribulation.',
    requiredRealmKey: 'thanh_nhan',
    requiredRealmOrder: 18,
    previousChapKey: 'ch17',
    nextChapKey: 'ch19',
    mainNpcKeys: [
      'npc_lang_van_sinh',
      'npc_tich_thien_thanh_su',
      'npc_to_nguyet_ly',
    ],
    bossKeys: ['boss_tich_thien_phap_tuong'],
    unlocks: [
      'Lập Đạo',
      'Thánh vị',
      'Lời khấn lập đạo',
      'Đạo hiệu',
    ],
    storyDungeonKeys: ['ch18_thanh_nhan_kiep'],
    storyFlagKeys: [
      'flag_ch18_intro',
      'flag_ch18_dao_hieu_chosen',
      'flag_ch18_tin_nguong_returned',
      'flag_ch18_cleared',
      'flag_ch19_unlocked',
      'route_ch18_thanh_doc_lap',
      'route_ch18_thanh_lien_minh',
    ],
    endingFlagKeys: [],
    dialogueNodeKeys: [
      'dlg_ch18_intro',
      'dlg_ch18_preboss',
      'dlg_ch18_postboss',
      'dlg_ch18_choice',
    ],
  },
  {
    chapKey: 'ch19',
    chapNumber: 19,
    titleVi: 'Hỗn Nguyên Quy Nhất',
    titleEn: 'Primordial Unification',
    themeVi: 'Hợp nhất pháp tắc tại Hỗn Nguyên Chi Hải, ổn định Đạo Liên Hoa Thiên.',
    themeEn: 'Fuse laws at the Primordial Sea, stabilizing the Hoa Thiên Dao Lotus.',
    requiredRealmKey: 'hon_nguyen',
    requiredRealmOrder: 19,
    previousChapKey: 'ch18',
    nextChapKey: 'ch20',
    mainNpcKeys: [
      'npc_lang_van_sinh',
      'npc_moc_thanh_y',
      'npc_hoa_thien_dao_to',
    ],
    bossKeys: ['boss_hon_nguyen_co_thu'],
    unlocks: [
      'Hợp nhất pháp tắc (sơ cấp)',
      'Hỗn Nguyên Chi Hải',
      'Đạo Liên Hoa Thiên',
    ],
    storyDungeonKeys: ['ch19_hon_nguyen_chi_hai'],
    storyFlagKeys: [
      'flag_ch19_intro',
      'flag_ch19_co_thu_calmed',
      'flag_ch19_cleared',
      'flag_ch20_unlocked',
    ],
    endingFlagKeys: [],
    dialogueNodeKeys: [
      'dlg_ch19_intro',
      'dlg_ch19_preboss',
      'dlg_ch19_postboss',
    ],
  },
  {
    chapKey: 'ch20',
    chapNumber: 20,
    titleVi: 'Một Đạo Vực, Vạn Sinh Linh',
    titleEn: 'One Dao Domain, Ten Thousand Lives',
    themeVi: 'Mở Đạo Vực Hoa Thiên — quản lý vạn sinh linh; chọn luật mềm hay luật sắt.',
    themeEn: 'Open the Hoa Thiên Dao Domain — govern ten thousand lives; soft law or iron law.',
    requiredRealmKey: 'dao_quan',
    requiredRealmOrder: 20,
    previousChapKey: 'ch19',
    nextChapKey: 'ch21',
    mainNpcKeys: [
      'npc_lang_van_sinh',
      'npc_to_nguyet_ly',
      'npc_dao_vuc_chi_tam',
    ],
    bossKeys: ['boss_dao_quan_doi_lap'],
    unlocks: [
      'Ranh Đạo Vực Hoa Thiên',
      'Quân Đoàn Hoa Thiên',
      'Luật giữ Đạo Vực',
    ],
    storyDungeonKeys: ['ch20_dao_vuc_tai_ach'],
    storyFlagKeys: [
      'flag_ch20_intro',
      'flag_ch20_dao_vuc_opened',
      'flag_ch20_cleared',
      'flag_ch21_unlocked',
      'route_ch20_luat_mem',
      'route_ch20_luat_sat',
    ],
    endingFlagKeys: [],
    dialogueNodeKeys: [
      'dlg_ch20_intro',
      'dlg_ch20_preboss',
      'dlg_ch20_postboss',
      'dlg_ch20_choice',
    ],
  },
  {
    chapKey: 'ch21',
    chapNumber: 21,
    titleVi: 'Ta Là Trời Hay Trời Là Ta',
    titleEn: 'Am I Heaven, or Is Heaven Me?',
    themeVi: 'Tìm dấu Tịch Thiên trong điều luật Thiên Đạo tự áp lên người sống.',
    themeEn: 'Trace Tịch Thiên through the laws Heaven imposes on the living.',
    requiredRealmKey: 'thien_dao',
    requiredRealmOrder: 21,
    previousChapKey: 'ch20',
    nextChapKey: 'ch22',
    mainNpcKeys: [
      'npc_lang_van_sinh',
      'npc_tich_thien_thanh_su',
      'npc_hoa_thien_dao_to',
    ],
    bossKeys: ['boss_tich_thien_thanh_su_chan_than'],
    unlocks: [
      'Pháp lệnh Thiên Đạo',
      'Thế Giới Chi Tâm',
      'Đường sang Quyển IV',
    ],
    storyDungeonKeys: ['ch21_thien_dao_ban_nga'],
    storyFlagKeys: [
      'flag_ch21_intro',
      'flag_ch21_ban_nga_cleansed',
      'flag_ch21_thanh_su_truth',
      'flag_ch21_cleared',
      'flag_volume_iii_cleared',
      'flag_volume_iv_unlocked',
    ],
    endingFlagKeys: [],
    dialogueNodeKeys: [
      'dlg_ch21_intro',
      'dlg_ch21_preboss',
      'dlg_ch21_postboss',
      'dlg_ch21_choice',
    ],
  },
];

const QUYEN_IV_BAN_NGUYEN: readonly Phase33ChapterSeed[] = [
  {
    chapKey: 'ch22',
    chapNumber: 22,
    titleVi: 'Trở Về Nơi Sinh Ra Đạo',
    titleEn: 'Return to Where the Dao Was Born',
    themeVi: 'Bản Nguyên Hải đang bị ăn mòn; Đạo Liên héo úa; sửa nguồn cung pháp tắc.',
    themeEn: 'The Origin Sea is being eroded; the Dao Lotus withers; repair the law supply.',
    requiredRealmKey: 'ban_nguyen',
    requiredRealmOrder: 22,
    previousChapKey: 'ch21',
    nextChapKey: 'ch23',
    mainNpcKeys: [
      'npc_lang_van_sinh',
      'npc_nguyen_linh_nu',
      'npc_hoa_thien_dao_to',
    ],
    bossKeys: ['boss_ban_nguyen_thu'],
    unlocks: [
      'Bản Nguyên Hải',
      'Bản Nguyên Khí',
      'Đạo Liên tiến hóa',
      'Dấu vết nguồn pháp tắc',
    ],
    storyDungeonKeys: ['ch22_ban_nguyen_hai'],
    storyFlagKeys: [
      'flag_ch22_intro',
      'flag_ch22_dao_lien_stabilized',
      'flag_ch22_cleared',
      'flag_ch23_unlocked',
    ],
    endingFlagKeys: [],
    dialogueNodeKeys: [
      'dlg_ch22_intro',
      'dlg_ch22_preboss',
      'dlg_ch22_postboss',
    ],
  },
  {
    chapKey: 'ch23',
    chapNumber: 23,
    titleVi: 'Đạo Ngoài Đạo',
    titleEn: 'A Dao Beyond Dao',
    themeVi: 'Phát hiện quy luật ngoài Thiên Đạo; Huyền Huyền Cổ Bi và Vô Tướng Đạo Ảnh.',
    themeEn: 'Discover laws beyond Heaven; the Mystery Stele and Formless Dao Shadow.',
    requiredRealmKey: 'huyen_huyen',
    requiredRealmOrder: 23,
    previousChapKey: 'ch22',
    nextChapKey: 'ch24',
    mainNpcKeys: [
      'npc_lang_van_sinh',
      'npc_huyen_huyen_giam_quan',
      'npc_to_nguyet_ly',
    ],
    bossKeys: ['boss_vo_tuong_dao_anh'],
    unlocks: [
      'Huyền Huyền Cổ Bi',
      'Pháp tắc Ngoại Đạo',
      'Lời giải trên Cổ Bi',
    ],
    storyDungeonKeys: ['ch23_huyen_huyen_co_bi'],
    storyFlagKeys: [
      'flag_ch23_intro',
      'flag_ch23_co_bi_read',
      'flag_ch23_cleared',
      'flag_ch24_unlocked',
    ],
    endingFlagKeys: [],
    dialogueNodeKeys: [
      'dlg_ch23_intro',
      'dlg_ch23_preboss',
      'dlg_ch23_postboss',
    ],
  },
  {
    chapKey: 'ch24',
    chapNumber: 24,
    titleVi: 'Không Có Khởi Đầu',
    titleEn: 'No Beginning',
    themeVi: 'Thời gian luân hải bị bẻ cong; ký ức và vòng lặp; Thời Gian Tàn Ảnh.',
    themeEn: 'Time loops bend; memories and cycles; the Time Remnant.',
    requiredRealmKey: 'vo_thuy',
    requiredRealmOrder: 24,
    previousChapKey: 'ch23',
    nextChapKey: 'ch25',
    mainNpcKeys: [
      'npc_lang_van_sinh',
      'npc_vo_thuy_lao_nhan',
      'npc_moc_thanh_y',
    ],
    bossKeys: ['boss_thoi_gian_tan_anh'],
    unlocks: [
      'Thời Gian Luân Hải',
      'Thử thách Thời Gian',
      'Ký ức về Thanh Khê',
    ],
    storyDungeonKeys: ['ch24_thoi_gian_luan_hai'],
    storyFlagKeys: [
      'flag_ch24_intro',
      'flag_ch24_vong_lap_broken',
      'flag_ch24_cleared',
      'flag_ch25_unlocked',
    ],
    endingFlagKeys: [],
    dialogueNodeKeys: [
      'dlg_ch24_intro',
      'dlg_ch24_preboss',
      'dlg_ch24_postboss',
    ],
  },
  {
    chapKey: 'ch25',
    chapNumber: 25,
    titleVi: 'Không Có Kết Thúc',
    titleEn: 'No Ending',
    themeVi: 'Một lá thư qua Vô Chung Chi Môn chỉ cách đưa người giữ cửa về trước hồi hiệu cuối.',
    themeEn: 'A letter through the Endless Gate shows how to recall its keeper before the last signal.',
    requiredRealmKey: 'vo_chung',
    requiredRealmOrder: 25,
    previousChapKey: 'ch24',
    nextChapKey: 'ch26',
    mainNpcKeys: [
      'npc_lang_van_sinh',
      'npc_vo_chung_dong_tu',
      'npc_tich_thien_thanh_su',
    ],
    bossKeys: ['boss_vo_chung_chi_mon'],
    unlocks: [
      'Chiến trường tương lai',
      'Lá thư về định mệnh',
      'Vô Chung Chi Môn',
    ],
    storyDungeonKeys: ['ch25_vo_chung_chi_mon'],
    storyFlagKeys: [
      'flag_ch25_intro',
      'flag_ch25_tichthien_future_seen',
      'flag_ch25_cleared',
      'flag_ch26_unlocked',
    ],
    endingFlagKeys: [],
    dialogueNodeKeys: [
      'dlg_ch25_intro',
      'dlg_ch25_preboss',
      'dlg_ch25_postboss',
    ],
  },
  {
    chapKey: 'ch26',
    chapNumber: 26,
    titleVi: 'Vĩnh Hằng Không Phải Bất Tử',
    titleEn: 'Eternity Is Not Immortality',
    themeVi: 'Buộc Tịch Thiên Đạo Chủ thử một lời ước mà người sống có quyền sửa.',
    themeEn: 'Face the Tịch Thiên Dao Master; choose the Tịch Thiên / Dao Lotus / Without-Dao ending route.',
    requiredRealmKey: 'vinh_hang',
    requiredRealmOrder: 26,
    previousChapKey: 'ch25',
    nextChapKey: 'ch27',
    mainNpcKeys: [
      'npc_lang_van_sinh',
      'npc_tich_thien_dao_chu',
      'npc_hoa_thien_dao_to',
    ],
    bossKeys: ['boss_tich_thien_dao_chu'],
    unlocks: [
      'Vĩnh Hằng Đạo Nguyên',
      'Lời ước Tịch Thiên',
      'Lời ước Đạo Liên',
    ],
    storyDungeonKeys: ['ch26_tich_thien_dao_chu'],
    storyFlagKeys: [
      'flag_ch26_intro',
      'flag_ch26_tichthien_truth_full',
      'flag_ch26_cleared',
      'flag_ch27_unlocked',
    ],
    endingFlagKeys: [
      'ending_tich_thien_tan_uoc',
      'ending_van_dao_tu_do',
      'ending_hoa_thien_phuc_sinh',
    ],
    dialogueNodeKeys: [
      'dlg_ch26_intro',
      'dlg_ch26_preboss',
      'dlg_ch26_postboss',
      'dlg_ch26_choice',
    ],
  },
  {
    chapKey: 'ch27',
    chapNumber: 27,
    titleVi: 'Hoa Thiên Nở Trong Hư Không',
    titleEn: 'Hoa Thiên Blooms in the Void',
    themeVi: 'Giữ đường trở về trong Hư Không khi Vô Đạo Chung cất tiếng.',
    themeEn: 'Keep a way home through the Void while the Without-Dao Bell tolls.',
    requiredRealmKey: 'hu_khong_chi_ton',
    requiredRealmOrder: 27,
    previousChapKey: 'ch26',
    nextChapKey: null,
    mainNpcKeys: [
      'npc_lang_van_sinh',
      'npc_hoa_thien_dao_to',
      'npc_tich_thien_dao_chu',
    ],
    bossKeys: ['boss_vo_dao_chung'],
    unlocks: [
      'Hư Không Ngoại Vực',
      'Hạt giống Hoa Thiên',
      'Những đường trở về',
    ],
    storyDungeonKeys: ['ch27_vo_dao_chung'],
    storyFlagKeys: [
      'flag_ch27_intro',
      'flag_ch27_vo_dao_chung_sealed',
      'flag_ch27_cleared',
      'flag_volume_iv_cleared',
      'flag_endgame_routes_unlocked',
    ],
    endingFlagKeys: [
      'ending_hu_khong_khai_hoa',
      'ending_vo_dao_tram_mac_bad_route',
    ],
    dialogueNodeKeys: [
      'dlg_ch27_intro',
      'dlg_ch27_preboss',
      'dlg_ch27_postboss',
      'dlg_ch27_choice',
    ],
  },
];

function defaultRepeatable(): Phase33RepeatableConfig {
  return {
    daily: true,
    weekly: true,
    dailyCap: 1,
    weeklyCap: 1,
  };
}

function expandChapters(
  raw: readonly Phase33ChapterSeed[],
  volumeKey: Phase33VolumeKey,
): readonly Phase33ChapterDef[] {
  return raw.map((chapter) => {
    const [summaryVi, summaryEn] = phase33ChapterStory(chapter.chapKey).setup;
    return {
      ...chapter,
      volumeKey,
      mainQuestKeys: mainQuestKeysFor(chapter.chapNumber),
      sideQuestKeys: sideQuestKeysFor(chapter.chapNumber),
      hiddenQuestKeys: hiddenQuestKeysFor(chapter.chapNumber),
      dailyQuestKeys: dailyQuestKeysFor(chapter.chapNumber),
      weeklyQuestKeys: weeklyQuestKeysFor(chapter.chapNumber),
      rewardPolicyKey: rewardPolicyFor(volumeKey),
      repeatableAfterClear: defaultRepeatable(),
      summaryVi,
      summaryEn,
    };
  });
}

export type Phase33StoryText = readonly [vi: string, en: string];

export interface Phase33ChapterStory {
  /** Quest journal beats in quest order. */
  setup: Phase33StoryText;
  lead: Phase33StoryText;
  decision: Phase33StoryText;
  approaches: readonly [QuestChoiceOption, QuestChoiceOption];
  trial: Phase33StoryText;
  payoff: Phase33StoryText;
  handoff: Phase33StoryText;
  side: {
    title: Phase33StoryText;
    setup: Phase33StoryText;
    visit: Phase33StoryText;
    resolution: Phase33StoryText;
  };
}

function approach(
  key: string,
  [labelVi, labelEn]: Phase33StoryText,
  [consequenceVi, consequenceEn]: Phase33StoryText,
): QuestChoiceOption {
  return { key, labelVi, labelEn, consequenceVi, consequenceEn };
}

const CHAPTER_STORY: Readonly<Record<string, Phase33ChapterStory>> = {
  ch09: {
    setup: ['Lăng Vân Sinh thấy một tia kiếp lôi đánh ngược xuống linh mạch Thanh Khê. Nếu trận dưới đất còn nguyên khi kiếp thứ chín tới, cả làng sẽ chịu thay người độ kiếp.', 'Lăng Vân Sinh sees tribulation lightning run backward into the Thanh Khê vein. If the array survives to the ninth strike, the village will bear it in your place.'],
    lead: ['Yêu lôi tụ quanh những mảnh ấn chôn ở chân đài. Trên hai mảnh có cùng nét khắc Tịch Thiên, đủ để Mộc Thanh Y dựng lại đường sét bị dẫn lệch.', 'Lightning fiends gather around seal fragments buried at the platform. Matching Tịch Thiên marks on two fragments let Mộc Thanh Y trace the diverted strike.'],
    decision: ['Mộc Thanh Y có thể cắt từng nhánh dẫn sét hoặc dồn chúng về pháp đàn. Một cách cho dân làng thêm thời gian, một cách giữ được dấu kẻ đặt ấn.', 'Mộc Thanh Y can sever the lightning branches one by one or draw them back to the altar. One buys the villagers time, the other preserves the planters’ trail.'],
    approaches: [
      approach('cut_branches',
        ['Cắt từng nhánh dẫn sét', 'Sever the lightning branches'],
        ['Mộc Thanh Y đánh dấu nhánh gần xóm cần cắt trước.', 'Mộc Thanh Y marks the branch nearest the village as the first to cut.']),
      approach('return_to_altar',
        ['Dồn sét về pháp đàn', 'Draw lightning back to the altar'],
        ['Mộc Thanh Y giữ bản vẽ đường sét để lần tới chỗ ấn được đặt.', 'Mộc Thanh Y keeps the lightning diagram to trace where the seals were planted.']),
    ],
    trial: ['Đi hết Cửu Trọng Kiếp Đài để ngắt trận dẫn lôi. Thiên Kiếp Hóa Thân sẽ mượn hình những người từng chịu hậu quả từ quyết định của ngươi.', 'Cross the Nine-Layer Tribulation Platform to sever the lightning array. The Tribulation Avatar wears the faces of those who paid for your old decisions.'],
    payoff: ['Khi Hóa Thân tan, sét dừng ở chân đài và mái làng vẫn nguyên. Trong mảnh ấn cuối có dấu thông hành dẫn thẳng đến Phi Thăng Doanh.', 'The Avatar falls, the lightning stops at the platform, and the village roofs still stand. The last seal fragment bears a pass mark for Ascension Camp.'],
    handoff: ['Mang dấu thông hành sang bờ bên kia. Hãy hỏi người đứng cuối hàng phi thăng vì sao ai qua cửa cũng bị đếm thêm một lần.', 'Take the pass across. Ask the last person in the ascension line why everyone beyond the gate is counted twice.'],
    side: {
      title: ['Chuông gọi người về', 'A Bell to Call Them Home'],
      setup: ['Sau cơn kiếp, một nhóm dân Thanh Khê vẫn lánh trong khe núi. Lăng Vân Sinh nhờ ngươi tìm lại dấu hiệu họ dùng để biết đường về đã an toàn.', 'Some Thanh Khê villagers are still sheltering in a ravine. Lăng Vân Sinh asks you to find their signal for a safe road home.'],
      visit: ['Trở lại chân kiếp đài, tìm dây chuông đỏ bị gió quấn quanh cột đá.', 'Return to the platform and find the red bell rope tangled around a stone post.'],
      resolution: ['Mộc Thanh Y buộc lại dây. Ba tiếng chuông vọng vào khe núi, rồi đèn trong làng lần lượt sáng.', 'Mộc Thanh Y ties the rope back. Three rings reach the ravine, and the village lamps light up one by one.'],
    },
  },
  ch10: {
    setup: ['Người mới qua Tiên Môn bị cấp số lao dịch thay cho chỗ ở. Một cai ngục sắp chuyển cả tốp của Lục Bình xuống hầm quặng đã bị niêm vì sụt lở.', 'New ascendants receive work numbers in place of lodging. A warden is about to send Lục Bình’s entire group into a mine sealed after a collapse.'],
    lead: ['Hai chiếc xiềng mang tên của cùng một người ở hai ca mỏ khác nhau. Sổ công Tiên Đình đang giữ cả giờ lao động của người được ghi là đã thả.', 'Two shackles name the same person on different mine shifts. The court ledger is charging labor to someone it claims to have released.'],
    decision: ['Tô Nguyệt Ly cân nhắc đưa người ra trước hoặc ép Giám Công mở sổ trước mặt lính. Dọn một lối thoát đủ rộng mới giữ được cả người lẫn chứng cứ.', 'Tô Nguyệt Ly weighs getting workers out first against forcing the Overseer to open the ledger before his guards. A wide enough exit can save both people and evidence.'],
    approaches: [
      approach('move_workers',
        ['Mở lối cho thợ mỏ trước', 'Open a way for the workers first'],
        ['Tô Nguyệt Ly đánh dấu đường gió để dẫn tốp mắc kẹt lên mặt đất.', 'Tô Nguyệt Ly marks the ventilation path to guide the trapped crew up.']),
      approach('open_ledger',
        ['Buộc Giám Công mở sổ', 'Make the Overseer open the ledger'],
        ['Tô Nguyệt Ly đánh dấu hai ca trùng tên cần đọc trước mặt lính gác.', 'Tô Nguyệt Ly marks the duplicate shifts to read out before the guards.']),
    ],
    trial: ['Mở đường qua hầm Phi Thăng Doanh và lần theo tiếng gõ của tốp bị kẹt. Giám Công giữ khóa cuối cùng ở cửa kiểm công.', 'Break through the Ascension Camp mine and follow the trapped crew’s tapping. The Overseer keeps the last key at the work checkpoint.'],
    payoff: ['Giám Công thua trận. Khóa cửa được trao lại cho người từng đeo xiềng. Sổ cắt giảm khẩu phần dẫn tới nguồn tiên thạch ở Tiểu Tiên Mạch.', 'The Overseer falls. Someone who wore a shackle now holds the gate key. The records of ration cuts point to the immortal stones of the Minor Vein.'],
    handoff: ['Những người rời trại cần chỗ ở, còn Tiên Đình vẫn nắm nguồn tiên thạch. Hãy tìm một mạch có thể nuôi họ qua mùa tới.', 'Those leaving the camp need shelter, and the court still controls the stone supply. Find a vein that can sustain them through the next season.'],
    side: {
      title: ['Những tên còn trên vách', 'Names Still on the Wall'],
      setup: ['Lăng Vân Sinh thấy những ô trống trong danh sách người thoát trại. Có người đã chết dưới mỏ, giấy Tiên Đình vẫn để họ mang nợ.', 'Lăng Vân Sinh finds blanks on the roll of freed workers. Some died in the mine, and the court still lists them as owing labor.'],
      visit: ['Tìm hàng tên do thợ mỏ tự khắc bên lối thông gió của Phi Thăng Doanh.', 'Find the roll the workers carved themselves beside the camp’s ventilation shaft.'],
      resolution: ['Tô Nguyệt Ly đọc từng tên cho người nhà chép lại. Sổ của đoàn người thoát trại có một chỗ cho họ.', 'Tô Nguyệt Ly reads each name for the families to copy. The freed workers’ own roll has a place for them.'],
    },
  },
  ch11: {
    setup: ['Người rời trại đến chân Tiểu Tiên Mạch đúng lúc thợ đào cắt vào nguồn nước của rừng. Địa Mạch Tiên Thú trồi lên chặn cửa mỏ.', 'The camp survivors reach the Minor Vein as miners cut into the forest’s water source. The Earth Vein Beast rises to block the mine.'],
    lead: ['Dấu móng dừng ngay ở vết cọc khảo sát. Mảnh khoáng lấy từ khe nứt cho thấy mạch nước và mạch tiên thạch dùng chung một lòng đá.', 'Claw marks stop at the survey stakes. Ore from the fissure shows the spring and the immortal stone share one bed.'],
    decision: ['Muốn dựng Phân Điện, Hoa Thiên phải định phần giữ rừng và phần cấp cho người mới đến. Mang chứng cứ về để bàn cách xuống mạch an toàn.', 'Before Hoa Thiên can build a branch hall, it needs limits for the forest and provision for the arrivals. Bring back the evidence and discuss a safe descent.'],
    approaches: [
      approach('protect_spring',
        ['Đặt mốc giữ đầu nguồn', 'Mark a boundary for the spring'],
        ['Bản vẽ Phân Điện chừa khoảng rừng quanh khe nước cũ.', 'The branch hall plans reserve the forest around the old spring.']),
      approach('ration_ore',
        ['Chia phần quặng cho các hộ mới', 'Reserve ore for the arriving households'],
        ['Danh sách người rời trại được ghim cạnh mốc khai thác có thể dùng.', 'The roll of camp survivors is pinned beside the usable mining boundary.']),
    ],
    trial: ['Xuống lòng Tiểu Tiên Mạch theo lối địa tầng còn nguyên. Địa Mạch Tiên Thú đang giữ đúng chỗ mà một nhát đục sai sẽ tháo cạn cả nguồn nước.', 'Enter the Minor Vein through the intact strata. The Beast guards the point where one wrong cut would drain the spring.'],
    payoff: ['Sau trận, nước chảy lại qua khe cũ và mốc khai thác được lùi khỏi đầu nguồn. Tiên thạch từ phần mạch mở đủ để xin lối qua Thiên Môn.', 'After the trial, water runs through its old channel and the mining stakes move below the spring. Stone from the opened seam can sponsor passage through Heaven’s Gate.'],
    handoff: ['Mang phép khai thác có tên các hộ tới Thiên Môn. Hãy xem họ tính một suất qua cửa bằng bao nhiêu mùa thợ mỏ.', 'Take the mining charter and its household names to Heaven’s Gate. See how many seasons of mining they charge for one passage.'],
    side: {
      title: ['Đường nước cũ', 'The Old Watercourse'],
      setup: ['Phân Điện đã có nước, nhưng vòi dẫn về nơi ở của thợ mỏ vẫn đục. Lăng Vân Sinh nhờ ngươi lần đường rãnh từ trước khi có mỏ.', 'The branch hall has water, but the workers’ pipe still runs muddy. Lăng Vân Sinh asks you to trace the channel from before the mine.'],
      visit: ['Tìm cọc đánh dấu dòng nước cũ ở mép Tiểu Tiên Mạch.', 'Find the old channel marker at the edge of the Minor Vein.'],
      resolution: ['Mốc mới giữ chiếc rãnh thông tới xóm thợ. Trẻ con ở hai bên mỏ cùng xuống lấy nước buổi sớm.', 'The new marker protects the channel to the workers’ homes. Children on both sides of the mine come down for water in the morning.'],
    },
  },
  ch12: {
    setup: ['Tại Thiên Môn, một gia đình nộp đủ thuế mỏ vẫn bị giữ tên ngoài sổ học pháp. Thủ Tướng nói suất đó đã được bán cho một người đi sau.', 'At Heaven’s Gate, a family that paid its mining dues is still struck from the register of students. The Marshal sold their place to a later arrival.'],
    lead: ['Biên lai trên đường trạm giữ hai mức thuế cho cùng một lượt qua cửa. Dấu niêm của Thủ Tướng nằm trên cả chứng từ gốc lẫn bản sửa.', 'Receipts along the checkpoint show two prices for one passage. The Marshal’s seal is on both the original and the amended copy.'],
    decision: ['Đưa biên lai lên người giữ cửa hoặc công bố trước hàng người đang chờ. Cần chọn cách làm lộ vụ thuế trước khi sổ gốc bị đốt.', 'Put the receipts before the gatekeepers or read them to the waiting line. Decide how to expose the levy before the original is burned.'],
    approaches: [
      approach('petition_gatekeepers',
        ['Đặt biên lai trước người coi cửa', 'Bring the receipts to the gatekeepers'],
        ['Hàn Dạ chép riêng hai mức thu để mỗi người coi cửa có thể tự đối chiếu.', 'Hàn Dạ copies both prices so each gatekeeper can compare them.']),
      approach('read_to_queue',
        ['Đọc biên lai trước hàng người đợi', 'Read the receipts to the waiting line'],
        ['Hàn Dạ ghi tên những người sẵn lòng làm chứng về số tiền họ từng nộp.', 'Hàn Dạ records the names of people willing to testify to what they paid.']),
    ],
    trial: ['Qua các lớp phong ấn của Thiên Môn, giữ sổ gốc và chặn Thủ Tướng đặt lại một niêm mới dưới danh nghĩa Tiên Đình.', 'Pass the gate’s seals, recover the original register, and stop the Marshal from stamping a fresh decree in the court’s name.'],
    payoff: ['Thủ Tướng mất quyền thu tại cửa. Những người bị gạch tên qua được hàng đầu tiên. Trong cuốn sổ cũ, một vụ xóa tên từng làm biến mất cả Hoa Thiên Tiên Vực.', 'The Marshal loses his toll authority, and the first people struck from the roll pass through. The old register records an erasure that once swallowed the entire Hoa Thiên Domain.'],
    handoff: ['Người coi cửa nhớ bản gốc của án xóa tên nằm tại Thư Khố Cấm. Mang theo biên lai có dấu đôi để tìm đúng ngăn.', 'A gatekeeper remembers the original erasure order in the Forbidden Archive. Take a double-stamped receipt to find the right shelf.'],
    side: {
      title: ['Tờ biên lai gấp tư', 'The Folded Receipt'],
      setup: ['Có người từng bán ruộng để mua một suất qua cổng cho em. Gia đình ấy giữ biên lai suốt ba năm và cần biết nó còn giá trị gì.', 'Someone sold a field for a younger sibling’s passage. The family has kept the receipt for three years and needs to know what it still proves.'],
      visit: ['Đối chiếu dấu trên biên lai với quyển sổ thu được trưng ở Thiên Môn.', 'Compare the receipt’s mark with the seized toll book on display at Heaven’s Gate.'],
      resolution: ['Khoản đã nộp được ghi vào tên người em. Người coi cửa cho cô ấy giữ lại tờ giấy có chữ ký của chị mình.', 'The payment is credited to the younger sibling. The clerk lets her keep the paper with her elder sister’s signature.'],
    },
  },
  ch13: {
    setup: ['Thư Khố Cấm có cả một dãy giá gỗ không đề tên. Mộc Thanh Y nhận ra vết mực Hoa Thiên dưới lớp sơn mới và nghe tiếng bánh răng rà soát lối đi.', 'The Forbidden Archive holds a whole row of nameless shelves. Mộc Thanh Y finds Hoa Thiên ink beneath new paint and hears the sweep of a mechanism.'],
    lead: ['Những thẻ mục lục vỡ còn phân biệt hai cột. Một cột xóa tên Hoa Thiên, cột kia chuyển những pháp môn còn hữu dụng sang tên Tiên Đình.', 'The broken index tablets still show two columns. One strikes out Hoa Thiên, while the other transfers useful arts into the court’s name.'],
    decision: ['Chọn cách mang bản chép ra ngoài mà không lộ người từng giấu nó. Mộc Thanh Y có thể nhờ người phiên bản hoặc giữ riêng tên người sao.', 'Decide how to get a copy outside while protecting the one who hid it. Mộc Thanh Y can call on a copyist or keep the scribe’s name private.'],
    approaches: [
      approach('share_masked_copy',
        ['Nhờ sao sách và che tên người chép', 'Use a copyist and shield the scribe'],
        ['Tô Nguyệt Ly khoanh phần có thể sao để bảo vệ người từng giấu bản gốc.', 'Tô Nguyệt Ly marks what can be copied while protecting the keeper of the original.']),
      approach('carry_sealed_copy',
        ['Tự giữ bản sách còn niêm', 'Carry the sealed copy yourself'],
        ['Tô Nguyệt Ly ghi nơi gửi bản niêm nếu ngươi phải rời Thư Khố bằng lối khác.', 'Tô Nguyệt Ly notes where to leave the sealed copy if you have to exit another way.']),
    ],
    trial: ['Qua Thư Khố Cấm trước khi cơ quan tự xóa khởi động hết vòng. Huyền Cơ Khôi Lỗi vẫn giữ chỗ của thủ thư đã mất.', 'Cross the Forbidden Archive before the erasure mechanism completes its cycle. The Mechanism Puppet still stands in the place of its dead librarian.'],
    payoff: ['Khôi Lỗi dừng và mở bản sao không có trong mục lục. Tàn ảnh Hoa Thiên Đạo Tổ quay lại cùng bản vẽ một Kim Thân đủ sức mang pháp tắc đã thất truyền.', 'The Puppet stills and opens a copy outside the index. The Patriarch’s remnant returns with plans for a Golden Body that can bear the lost laws.'],
    handoff: ['Dẫn bản vẽ đến Kim Thân Trì. Chỗ bị gạch trên bản chú giải cho biết một vết nứt có thể trở thành đường dẫn lực.', 'Take the plans to the Golden Body Pool. An erased margin shows how a fracture can become a channel for force.'],
    side: {
      title: ['Chữ ký người sao sách', 'A Copyist’s Signature'],
      setup: ['Bản sao được cứu có một dòng dành cho người chép. Mộc Thanh Y thấy sợi chỉ khâu giấu bên gáy và muốn trả đúng tên người để lại sách.', 'The rescued volume has a blank line for its copyist. Mộc Thanh Y finds thread hidden in the spine and wants to restore the scribe’s name.'],
      visit: ['Đến bàn sao bên ngoài Thư Khố Cấm và tìm nét khắc trùng với chỉ đánh dấu trong gáy.', 'Visit the copying desk outside the archive and match its carved mark to the binding thread.'],
      resolution: ['Tên người chép được thêm vào lời tựa, cạnh tên tác giả. Từ nay người đọc biết ai đã giữ bản sách qua lần đốt cuối.', 'The copyist’s name enters the preface beside the author’s. Readers will know who carried the book through the last burning.'],
    },
  },
  ch14: {
    setup: ['Bản vẽ từ Thư Khố Cấm cho thấy Kim Thân Trì vốn dùng để chia lực giữa các đường mạch. Kim Giáp Tiên Quan ép người thử dồn mọi lực vào một điểm.', 'The archive plans show that the Golden Body Pool once distributed force between channels. The Golden Guard makes every aspirant bear it through a single point.'],
    lead: ['Mảnh giáp vỡ quanh bờ đều nứt từ cùng một chốt. Đó là dấu của phép thử bị sửa. Người thử trước ngươi đã bỏ lại dấu chân máu ở lối ra.', 'Every broken armor plate shows a crack from the same pin. The trial was altered. The last aspirant left a trail of bloody footprints toward the exit.'],
    decision: ['Bàn cách tháo chốt cưỡng lực hoặc dẫn tải qua đường mạch dự phòng. Phải để đường thoát mở cho người đang ngâm ở tầng dưới.', 'Discuss opening the constraining pin or redirecting the load through a spare channel. Keep the exit clear for anyone soaking on the lower level.'],
    approaches: [
      approach('remove_pin',
        ['Tháo chốt cưỡng lực', 'Remove the binding pin'],
        ['Mộc Thanh Y ghi điểm cần ngắt trên bản vẽ để giữ lối thoát ở tầng dưới.', 'Mộc Thanh Y marks the cutoff on the plans to keep the lower exit open.']),
      approach('redirect_load',
        ['Chuyển lực sang đường mạch dự phòng', 'Divert the load through a spare channel'],
        ['Mộc Thanh Y dò lại đường dự phòng và đánh dấu nơi phải dừng nếu nước dâng.', 'Mộc Thanh Y checks the spare channel and marks where to stop if the water rises.']),
    ],
    trial: ['Vào Kim Thân Trì, băng qua pháp lực đã bị dồn lệch và chạm tới đài đối luyện của Kim Giáp Tiên Quan.', 'Enter the Golden Body Pool, cross the skewed currents, and reach the Golden Guard’s trial dais.'],
    payoff: ['Thắng Tiên Quan, ngươi đúc Kim Thân đủ chỗ nhường lực khi nhận đòn. Vân pháp trên lớp giáp mới bắt nhịp với mảnh pháp tắc đang được tranh tại Thái Ất.', 'With the Guard defeated, your Golden Body has room to yield under a blow. Its grain answers the law shard being contested at Tai Yi.'],
    handoff: ['Mang hình vân lực đến đại hội tranh pháp. Một thân thể đã biết đổi hướng lực có thể chạm mảnh pháp tắc mà không làm nó vỡ.', 'Take the load pattern to the contest. A body that can redirect force might touch the law shard without breaking it.'],
    side: {
      title: ['Áo giáp cho người về muộn', 'Armor for a Late Return'],
      setup: ['Một người từng bỏ cuộc ở Kim Thân Trì muốn quay lại tìm bạn đồng hành. Họ cần biết lối nào còn mở khi nước trong trì dâng.', 'Someone who fled the Pool wants to return for a companion. They need a path that stays open when the water rises.'],
      visit: ['Đi dọc bờ Kim Thân Trì và tìm vạch mực báo mức nước an toàn.', 'Follow the bank of the Golden Body Pool and locate the safe-water mark.'],
      resolution: ['Hai người gặp nhau ở cửa cạn. Một người trao vai đỡ, người kia giữ mảnh giáp vỡ để lần sau nhớ gọi nhau sớm hơn.', 'The two meet at the shallow exit. One offers a shoulder, and the other keeps the broken plate as a reminder to call sooner next time.'],
    },
  },
  ch15: {
    setup: ['Mảnh pháp tắc tại đại hội Thái Ất rung lên mỗi khi có người dùng cùng một chiêu. Mỗi lần chen lực làm nó nứt thêm, hại cả người đứng ngoài vòng đấu.', 'The law shard at the Tai Yi contest rings when two fighters repeat the same technique. Every collision cracks it further and hurts people outside the ring.'],
    lead: ['Vệt va chạm dẫn về những dấu khắc trùng nhau ở rìa trường đấu. Các đấu thủ được dạy một thế giống nhau để ép mảnh pháp tắc phục tùng.', 'Collision scars lead to matching inscriptions around the arena. Competitors were taught one identical form to force the shard into submission.'],
    decision: ['Có thể đổi nhịp trong vòng đấu hoặc thuyết phục vài đối thủ ngừng vây ép. Hãy chọn cách giữ mảnh pháp tắc nguyên để quan sát điều nó làm.', 'Change your timing in the ring or ask several rivals to stop pressing. Decide how to keep the shard intact long enough to see what it does.'],
    approaches: [
      approach('change_cadence',
        ['Đổi nhịp trong vòng đấu', 'Change your cadence in the ring'],
        ['Hàn Dạ đánh dấu nhịp trống cần giữ giữa hai đòn thử.', 'Hàn Dạ marks the pause to leave between two trial strikes.']),
      approach('ask_rivals_to_wait',
        ['Thuyết phục đối thủ ngừng vây ép', 'Ask rivals to ease the pressure'],
        ['Hàn Dạ ghi tên người chịu lùi và chỗ đứng để họ làm chứng.', 'Hàn Dạ records who agreed to withdraw and where they can stand as witnesses.']),
    ],
    trial: ['Qua đài Tranh Pháp, nơi mỗi pháp thuật bị phản lại theo nhịp cũ. Thái Ất Pháp Linh giữ bản khắc gốc ở tâm đài.', 'Cross the contest platform, where spells rebound in their old cadence. The Tai Yi Spirit guards the original inscription at the center.'],
    payoff: ['Pháp Linh yên lại khi ngươi chịu một nhịp trống giữa hai đòn. Mảnh pháp tắc giữ nguyên và để lộ phần khuyết của Đại La Đạo Quả.', 'The Spirit settles when you allow a beat of silence between strikes. The law shard survives and reveals the missing part of the Da Luo Fruit.'],
    handoff: ['Đưa mảnh pháp tắc tới Đại La Đạo Đài. Bạch Đế Tử cũng đang hỏi đường đến chỗ mảnh khuyết ấy.', 'Bring the shard to the Da Luo Platform. Bạch Đế Tử has been asking for the way to that same missing place.'],
    side: {
      title: ['Tiếng vỗ tay cuối sân', 'Applause at the Far End'],
      setup: ['Đại hội ghi người bỏ đấu là thua. Một đấu thủ đã chủ động lui để cứu người ngoài vòng và chưa ai hỏi anh ta muốn ghi việc ấy thế nào.', 'The contest records withdrawals as losses. One contestant stepped away to save bystanders, and nobody asked how he wanted that recorded.'],
      visit: ['Tìm hàng ghế vỡ ở rìa đài Tranh Pháp và nghe những người được kéo ra.', 'Find the broken stands by the arena and hear from the people who were pulled free.'],
      resolution: ['Người ghi sổ giữ kết quả trận đấu và thêm câu chuyện của khán giả bên lề. Lần này tiếng vỗ tay vang từ chỗ ghế vỡ.', 'The clerk keeps the match result and adds the spectators’ account beside it. This time the applause comes from the broken stands.'],
    },
  },
  ch16: {
    setup: ['Mảnh Thái Ất khớp Đại La Đạo Quả, rồi mỗi vết sứt trên quả hiện thành một tên người đã khuất. Bạch Đế Tử đòi xóa các tên ấy để giữ quả vĩnh viễn.', 'The Tai Yi shard fits the Da Luo Fruit. Each chip now bears the name of someone long dead. Bạch Đế Tử demands their erasure to preserve the Fruit forever.'],
    lead: ['Dấu sửa trên mảnh luật trùng cách Tiên Đình từng tẩy Thư Khố. Bạch Đế Tử mượn danh Đại La để dọn đường cho Tịch Thiên Điện.', 'The law shard carries the same alterations the court used in the archive. Bạch Đế Tử is using Da Luo to clear a path for Tịch Thiên.'],
    decision: ['Bàn cách giữ phần tên người trong Đạo Quả khi hoàn chỉnh nó. Giữ cho từng nét đọc được đồng nghĩa phải mang cả vết rạn vào thử thách.', 'Discuss how to complete the Fruit with the names still inside it. Keeping each stroke legible means carrying every crack through the trial.'],
    approaches: [
      approach('trace_names',
        ['Chép lại các tên trước khi ghép quả', 'Copy the names before joining the Fruit'],
        ['Tô Nguyệt Ly nhận bản tên để so từng nét sau thử thách.', 'Tô Nguyệt Ly takes the roll for comparison after the trial.']),
      approach('open_cracks',
        ['Giữ các vết rạn mở khi ghép', 'Leave the cracks open while joining it'],
        ['Tô Nguyệt Ly đánh dấu ba khe cần chừa để tên trên quả vẫn đọc được.', 'Tô Nguyệt Ly marks the three gaps that must remain open to keep the names legible.']),
    ],
    trial: ['Tiến qua Đại La Đạo Đài với mảnh pháp tắc còn nguyên. Bạch Đế Tử đang dùng pháp lệnh của Tịch Thiên để siết những đường rạn.', 'Cross the Da Luo Platform with the shard intact. Bạch Đế Tử is using a Tịch Thiên decree to bind the cracks shut.'],
    payoff: ['Bạch Đế Tử bại, và Đạo Quả giữ đủ tên. Ba vết rạn vẫn mở, phản lại ba điều kẻ tu đạo sợ mất nhất khi bước tới Tam Niệm Đài.', 'Bạch Đế Tử falls, and the Fruit still carries every name. Three open cracks reflect what a cultivator most fears losing on the road to the Three Thoughts Platform.'],
    handoff: ['Đem Đạo Quả vào Tam Niệm Đài. Ở đó, những điều ngươi giữ sẽ tự lên tiếng.', 'Carry the Fruit to the Three Thoughts Platform. What you kept will speak there.'],
    side: {
      title: ['Một tên còn thiếu nét', 'A Name with One Stroke Missing'],
      setup: ['Trong những tên trên Đạo Quả có một nét bị xóa dở. Lăng Vân Sinh nhờ ngươi tìm một người còn nhớ cách gọi tên ấy.', 'One name on the Fruit still lacks a stroke. Lăng Vân Sinh asks you to find someone who remembers how to say it.'],
      visit: ['Tìm bảng ghi người đã dựng Đại La Đạo Đài và hỏi về hàng cuối.', 'Find the roll of the Da Luo Platform’s builders and ask about its last entry.'],
      resolution: ['Tên được đọc trọn trước khi thêm lại một nét. Người giữ đài nhắc tới một lời hứa mà người ấy đã bắt mình giữ đến tận hôm nay.', 'The whole name is spoken before the stroke is restored. The keeper recalls a promise that person made him keep to this day.'],
    },
  },
  ch17: {
    setup: ['Đại La Đạo Quả nứt thành ba nhịp. Mỗi nhịp giữ hình một người ngươi muốn cứu, một mất mát ngươi không dám nhìn, hoặc một lời hứa đã trói người khác.', 'The Da Luo Fruit cracks in three beats. Each holds someone you want to save, a loss you fear to face, or a promise that has bound another person.'],
    lead: ['Những mảnh gương dưới Tam Niệm Đài cho thấy cùng một việc qua ba ký ức. Trong mỗi mảnh, ngươi nhớ rất rõ ý định của mình và rất mờ phần người khác phải gánh.', 'Mirrors below the Three Thoughts Platform show the same act in three memories. In each you recall your intentions clearly and the cost to others only dimly.'],
    decision: ['Mang các mảnh gương tới người đồng hành. Gọi tên thứ đang chi phối quyết định kế tiếp, rồi chọn cách đối diện với nó trên đài.', 'Bring the mirrors to your companion. Name what is shaping your next decision and decide how to meet it on the platform.'],
    approaches: [
      approach('question_the_promise',
        ['Hỏi lại người đã nhận lời hứa', 'Question the person you made the promise to'],
        ['Mộc Thanh Y ghi câu hỏi để ngươi nghe cả lời đáp sau khi lên đài.', 'Mộc Thanh Y writes down the question so you remember to hear the whole answer on the platform.']),
      approach('name_the_loss',
        ['Gọi tên điều ngươi sợ mất', 'Name what you fear losing'],
        ['Mộc Thanh Y giữ mảnh gương có lời của người đã mất điều ấy trước ngươi.', 'Mộc Thanh Y keeps the mirror holding the words of someone who lost it before you.']),
    ],
    trial: ['Qua Tam Niệm Đài và nhìn thẳng vào các ký ức còn thiếu. Tam Niệm Hóa Thân sẽ đặt trước mặt ngươi cái giá người khác từng trả.', 'Cross the platform and face the missing memories. The Three Thoughts Avatar will show you what others once paid.'],
    payoff: ['Hóa Thân tan khi ngươi chịu nhìn cùng một việc đến hết từ phía người kia. Đạo Quả thôi rạn. Lời khấn ở xa bắt đầu tìm đến người vừa thành Chuẩn Thánh.', 'The Avatar yields when you see the same act through to the end from the other side. The Fruit stills. Prayers from afar begin to find the new Sage Candidate.'],
    handoff: ['Những lời khấn ấy có tên người gửi. Hãy gặp họ ở Thánh Kiếp Đài trước khi nhận lời đứng tên một đạo.', 'Those prayers carry the names of the people who sent them. Meet them at the Sage Trial before agreeing to found a dao.'],
    side: {
      title: ['Lời hứa được trả lại', 'A Promise Returned'],
      setup: ['Lăng Vân Sinh nghe một lời hứa vọng từ dưới đài. Người nhận lời hứa đã đổi ý từ lâu và muốn tự nói điều đó.', 'Lăng Vân Sinh hears a promise echo below the platform. The person it was made to changed their mind years ago and wants to say so themselves.'],
      visit: ['Tìm mảnh gương còn giữ nguyên hai giọng nói ở chân Tam Niệm Đài.', 'Find the mirror that still holds both voices below the Three Thoughts Platform.'],
      resolution: ['Người kia nói hết câu trước khi mảnh gương lặng. Lời hứa cũ được gác lại bằng sự đồng ý của cả hai.', 'The other person finishes speaking before the mirror falls quiet. Both agree to set the old promise aside.'],
    },
  },
  ch18: {
    setup: ['Lời khấn dồn lên Thánh Kiếp Đài thành một âm. Trong tiếng ấy có lời của người chưa từng nghe đạo hiệu của ngươi, bị người khác thay mặt dâng tín ngưỡng.', 'Prayers gather at the Sage Trial into a single voice. Some belong to people who have never heard your title. Others have offered faith in their names.'],
    lead: ['Thẻ khấn bị sửa tên tại cùng một bàn. Dấu trên thẻ cho thấy Tịch Thiên Pháp Tướng có thể đứng thay bất cứ ai đã bị buộc vào lễ lập đạo.', 'Prayer tablets were altered at the same table. Their marks let the Tịch Thiên Avatar stand in for anyone bound into the founding rite.'],
    decision: ['Hãy bàn cách cho người khấn lấy lại lời của mình trước khi lập đạo. Cửa đài cần đủ thời gian để mọi người tự chọn đứng lại hay ra về.', 'Work out how to return the supplicants’ voices before founding your dao. The platform must stay open long enough for each to choose whether to stay.'],
    approaches: [
      approach('return_tablets',
        ['Trả thẻ khấn cho từng người', 'Return each prayer tablet to its owner'],
        ['Danh sách người bị ghi tên được đặt cạnh cửa để họ tự đối chiếu.', 'The roll of people enrolled by others is placed by the door so each can check it.']),
      approach('pause_the_rite',
        ['Dừng lễ cho đến khi họ tự chọn', 'Pause the rite until they can choose'],
        ['Người giữ đài ghi lại thời điểm ngưng lễ và chừa lối cho người muốn ra về.', 'The trial keeper notes when the rite will pause and leaves an exit for anyone going home.']),
    ],
    trial: ['Qua Thánh Kiếp Đài bằng đạo hiệu của mình và đối mặt Pháp Tướng. Nó mang lời khấn của những người chưa từng đồng ý theo ngươi.', 'Cross the Sage Trial under your own title and face the Avatar, which carries the prayers of those who never agreed to follow you.'],
    payoff: ['Pháp Tướng rã xuống, từng lời khấn trở lại đúng giọng. Đạo hiệu được xướng trước những người tự nguyện ở lại. Từ các giọng ấy, những pháp tắc khác nhau cùng tụ về một mạch.', 'The Avatar breaks and each prayer finds its own voice again. Your title is spoken before those who freely stay. Their different laws begin to gather in one current.'],
    handoff: ['Các dòng pháp tắc hút về Hỗn Nguyên Chi Hải. Hãy theo chúng trước khi hai dòng mạnh nhất ép những dòng còn lại đổi hướng.', 'The laws flow toward the Primordial Sea. Follow before the strongest two force every other current to turn.'],
    side: {
      title: ['Một thẻ khấn bỏ trống', 'One Blank Prayer Tablet'],
      setup: ['Có người trở lại Thánh Kiếp Đài để lấy thẻ mang tên mẹ. Bà đã ngoài làng từ mùa lúa trước khi lễ được dựng.', 'Someone returns to the Sage Trial for a tablet bearing their mother’s name. She had left the village a harvest before the rite was set.'],
      visit: ['Tìm bàn thẻ còn để nguyên tên người rời lễ ở rìa Thánh Kiếp Đài.', 'Find the table where the names of people who left the rite were kept.'],
      resolution: ['Người giữ đài bỏ tên bà khỏi danh sách. Người con giữ một thẻ trống cho ngày bà muốn tự viết lời khấn.', 'The keeper removes her name from the roll. Her child saves a blank tablet for the day she chooses to write her own prayer.'],
    },
  },
  ch19: {
    setup: ['Ở Hỗn Nguyên Chi Hải, phép dựng bờ và phép dẫn nước va nhau giữa một bến có người qua lại. Hai bên càng củng cố pháp của mình, nước càng chật chỗ chảy.', 'At the Primordial Sea, the laws that raise banks and channel water clash at a busy crossing. The more either side reinforces its law, the less room the water has.'],
    lead: ['Dấu trên hai mảnh luật cho thấy ba nhịp ngắn có thể đi qua nhau. Chỗ rối bắt đầu ở chỗ người giữ bờ kéo dài nhịp thứ tư.', 'Two fragments show that three brief pulses can pass through one another. The conflict begins where the bankkeepers extend the fourth.'],
    decision: ['Đạo Vực Chi Tâm cần mỗi bên tự giữ được cách dùng pháp của mình. Đem kết quả thử nhịp về bàn cách thay phần giao nhau.', 'The Domain Heart needs each side to keep its own way of using law. Bring back the timing test and discuss where their workings overlap.'],
    approaches: [
      approach('shorten_fourth_beat',
        ['Rút ngắn nhịp thứ tư', 'Shorten the fourth pulse'],
        ['Mộc Thanh Y giữ bản thử nhịp ngắn để đem ra so ở tầng nước sâu.', 'Mộc Thanh Y keeps the short timing chart to compare in deeper water.']),
      approach('open_a_merge_channel',
        ['Chừa một đường nước chung', 'Leave a channel for both currents'],
        ['Mộc Thanh Y đánh dấu phần hai dòng có thể gặp nhau mà người chèo đò vẫn qua được.', 'Mộc Thanh Y marks where the currents can join and still leave room for the ferry.']),
    ],
    trial: ['Tới tầng sâu của Hỗn Nguyên Chi Hải theo nhịp đã thử. Hỗn Nguyên Cổ Thú ép hai dòng cùng dâng để xem chỗ nối có chịu được hay không.', 'Reach the lower sea using the tested cadence. The Primordial Beast raises both currents together to test the join.'],
    payoff: ['Khi Cổ Thú chịu lui, bến nước đứng vững qua cả hai dòng. Đạo Liên Hoa Thiên giữ được chỗ giao, đủ để dựng một Đạo Vực có nhiều phép cùng sống.', 'When the Beast withdraws, the crossing holds under both currents. The Hoa Thiên Lotus sustains their join, enough to found a domain in which several laws can live.'],
    handoff: ['Mang Đạo Liên tới ranh Hoa Thiên. Người sống trong ranh ấy phải được xem và thử quy tắc trước khi nó khép kín.', 'Take the Lotus to the Hoa Thiên boundary. The people who will live inside must see and try its rules before the boundary closes.'],
    side: {
      title: ['Bến đò qua hai dòng', 'Ferry at Two Currents'],
      setup: ['Người đưa đò đã thuộc nhịp cũ của Hỗn Nguyên Chi Hải. Dòng mới đều hơn, nhưng chỗ dễ mắc cạn đã đổi.', 'The ferryman knows the sea’s old cadence by heart. The new current is steadier, but the shoal has moved.'],
      visit: ['Theo mép bến ở Hỗn Nguyên Chi Hải và đo chỗ nước đổi nhịp.', 'Follow the edge of the landing and mark where the cadence changes.'],
      resolution: ['Người đưa đò dời một cọc buộc thuyền. Chuyến đầu tiên qua được cả hai dòng với đủ người và hàng.', 'The ferryman moves a mooring post. The first crossing clears both currents with every passenger and parcel aboard.'],
    },
  },
  ch20: {
    setup: ['Ranh Đạo Vực Hoa Thiên khép đúng lúc một đoàn thuốc vào cửa muộn. Luật chạy đều trong lần thử đầu tiên, nhưng người bệnh bên trong sắp hết thuốc.', 'The Hoa Thiên Domain boundary closes just as a medicine caravan arrives late. Its first rule runs exactly as designed, while patients inside are running out of medicine.'],
    lead: ['Mốc ranh ghi đúng giờ mở cửa. Chứng từ đoàn thuốc cho thấy họ dừng dọc đường để cấp cứu và có người đủ sức xác nhận.', 'The boundary recorded the correct opening hours. The caravan papers show it stopped for an emergency, and someone can attest to it.'],
    decision: ['Bàn cách ghi một ngoại lệ có người chịu trách nhiệm hoặc định lại giới hạn giờ vào. Hãy xét xem người bình thường sẽ chứng minh việc của họ bằng gì.', 'Consider an exception with an accountable witness or reset the entry window. Ask how an ordinary person would prove what happened.'],
    approaches: [
      approach('witness_exception',
        ['Ghi ngoại lệ có người làm chứng', 'Write an exception with a witness'],
        ['Tô Nguyệt Ly ghi câu hỏi người coi ranh cần hỏi khi đoàn thuốc xin qua muộn.', 'Tô Nguyệt Ly records what the keeper must ask when a medicine convoy arrives late.']),
      approach('revise_gate_hours',
        ['Định lại giờ mở cửa', 'Revise the gate hours'],
        ['Tô Nguyệt Ly giữ giờ đi thật của đoàn thuốc để đối chiếu với lịch mở ranh mới.', 'Tô Nguyệt Ly keeps the convoy’s actual travel times to check against the revised hours.']),
    ],
    trial: ['Qua ranh thử của Đạo Vực trong lúc hai luật bị ép chồng lên nhau. Đạo Quân Đối Lập nắm quyền mở cửa và sẽ thử buộc ngươi bỏ mọi ngoại lệ.', 'Cross the trial boundary while two laws are forced over each other. The Rival Dao Lord holds the gate and will try to make you surrender every exception.'],
    payoff: ['Đạo Quân Đối Lập thua. Thuốc tới nơi cùng một thủ tục mà người dân có thể dùng lần sau. Trên luật đóng cửa cũ còn một nét giống pháp lệnh của Thiên Đạo.', 'The Rival Lord falls. The medicine gets through, and citizens gain a procedure they can use again. One stroke of the old closure law matches a decree from Heaven.'],
    handoff: ['Tìm nguồn nét luật đó ở Thiên Đạo. Việc ngươi vừa phải giải thích cho người dân cũng phải giải thích được trước trời.', 'Trace that stroke to Heaven’s law. Be ready to answer there for what you just explained to the people.'],
    side: {
      title: ['Phiên nghe việc đầu tiên', 'The First Hearing'],
      setup: ['Người giao thuốc đã được phép vào, nhưng người giữ ranh vẫn mang lỗi vì nghe cùng lúc hai lệnh trái nhau. Cả hai bên muốn được nói trước người dân.', 'The courier got in, but the boundary keeper is blamed for receiving two conflicting orders. Both sides want to be heard in public.'],
      visit: ['Đến mốc vào Đạo Vực và đối chiếu thứ tự hai lệnh.', 'Go to the domain’s entry post and establish which order arrived first.'],
      resolution: ['Hai người đọc lại lệnh cạnh nhau. Người coi ranh được sửa lời ghi và người giao thuốc chỉ chỗ đội sau có thể nộp chứng cứ.', 'The two read their orders side by side. The keeper corrects the record, and the courier shows the next crew where to submit evidence.'],
    },
  },
  ch21: {
    setup: ['Một pháp lệnh Thiên Đạo lặp lại quy tắc ở ranh Hoa Thiên bằng chính giọng ngươi. Trong mỗi lần lặp, nó bỏ thêm một phần dành cho người khiếu nại.', 'A heavenly decree repeats the Hoa Thiên boundary rule in your own voice. Each repetition drops another clause protecting a person’s right to appeal.'],
    lead: ['So các mảnh pháp lệnh cho thấy nét của Tịch Thiên đã luồn qua chính chỗ Thiên Đạo tự sửa luật cho mình. Một vết mòn giống hệt vết trên hai bản chép khác nhau.', 'The decree fragments show Tịch Thiên entering where Heaven rewrites its own law. The same worn mark appears on two otherwise different copies.'],
    decision: ['Chọn cách tách giọng ngươi khỏi giọng lệnh trước khi bước vào. Có người cần giữ bản chứng ở ngoài để ngươi còn được gọi tên khi trở về.', 'Decide how to separate your voice from the decree. Someone needs to hold a copy outside so they can still call you by name on your return.'],
    approaches: [
      approach('leave_witness_copy',
        ['Giao bản chứng cho người ở ngoài', 'Leave a witness copy outside'],
        ['Hoa Thiên Đạo Tổ giữ một bản có nhịp ngắt trong lời ngươi từng nói.', 'The Hoa Thiên Patriarch keeps a copy that preserves your original pauses.']),
      approach('agree_on_response',
        ['Hẹn một câu đáp riêng', 'Agree on a private reply'],
        ['Hoa Thiên Đạo Tổ ghi câu ngươi sẽ đáp khi có người thử gọi về.', 'The Hoa Thiên Patriarch records how you will answer when someone tries to call you back.']),
    ],
    trial: ['Vượt nơi Thiên Đạo Bản Ngã đọc lại những lệnh ngươi từng ban. Tịch Thiên Thánh Sứ chân thân chờ ở điểm tiếng nói bị nhập làm một.', 'Cross the place where Heaven’s Ego reads your past decrees back to you. The Saint Envoy waits where the two voices join.'],
    payoff: ['Thánh Sứ lộ chân thân rồi bị đẩy lùi. Giọng người giữ bản chứng gọi ngươi về. Vết mòn trên lệnh chạy tiếp xuống Bản Nguyên Hải.', 'The Envoy is exposed and driven back. The witness holding the copy calls you home. The worn mark continues down into the Origin Sea.'],
    handoff: ['Giữ bản chứng thêm một lần nữa và đi xuống nguồn pháp tắc. Chỗ bị ăn mòn vẫn có người tìm cách giữ nước cho đời sống phía trên.', 'Keep the witness copy and descend to the source of law. Someone at the erosion site is still keeping the waters alive for those above.'],
    side: {
      title: ['Giọng của người giữ cửa', 'The Gatekeeper’s Own Voice'],
      setup: ['Bản lệnh Thiên Đạo bỏ mất giọng của người đọc đầu tiên. Một người coi cửa muốn biết câu nào trong lời mình đã bị đổi.', 'The decree erased the first reader’s voice. A gatekeeper wants to know which words in their own statement were changed.'],
      visit: ['Tìm chỗ lưu âm đầu tiên ở rìa Thiên Đạo và nghe lại lời đọc trước khi bị chép.', 'Find the first recording at Heaven’s edge and hear the reading before it was copied.'],
      resolution: ['Người coi cửa đọc lại cả câu khiếu nại bị bỏ. Hai bản được giữ cùng nhau, có người đứng tên nghe và làm chứng.', 'The keeper reads the omitted appeal aloud. Both copies are kept together with a named witness to the reading.'],
    },
  },
  ch22: {
    setup: ['Nguyên Linh Nữ thấy Đạo Liên Hoa Thiên héo ở đúng phía dòng nước chảy lên Thiên Đạo. Bản Nguyên Hải đang nuôi mọi tầng bằng một nguồn hụt dần.', 'The Origin Spirit sees the Lotus wilt on the side of the current feeding Heaven. The Origin Sea is sustaining every layer from a dwindling source.'],
    lead: ['Mảnh nguồn lấy từ quanh Bản Nguyên Thú giữ âm của nhiều luật. Ở đâu âm mất, nước rút xuống một lớp và rễ Đạo Liên cũng cụp lại.', 'Fragments from around the Origin Beast hold the tones of several laws. Wherever a tone vanishes, the water drops and the Lotus roots curl.'],
    decision: ['Bàn cách dùng Đạo Liên giữ các dòng còn sống qua lúc chạm đáy nguồn. Cần dành đường thoát cho Bản Nguyên Thú, kẻ đã giữ tầng sâu trước khi nước cạn.', 'Work out how the Lotus can sustain living currents while you reach the bottom. Keep an escape current for the Origin Beast, which guarded the depths before the drought.'],
    approaches: [
      approach('secure_escape_current',
        ['Giữ dòng thoát của Bản Nguyên Thú', 'Protect the Origin Beast’s escape current'],
        ['Nguyên Linh Nữ vạch một dòng chảy phải để trống khi rễ Đạo Liên bén vào nguồn.', 'The Origin Spirit marks a current to keep clear as the Lotus takes root.']),
      approach('bind_shallow_currents',
        ['Neo các dòng nông trước', 'Anchor the shallow currents first'],
        ['Nguyên Linh Nữ đánh dấu các rễ nông có thể giữ nước qua lúc ngươi xuống sâu.', 'The Origin Spirit marks shallow roots that can hold water while you descend.']),
    ],
    trial: ['Xuống vùng Bản Nguyên Hải không còn nghe tiếng nước. Bản Nguyên Thú thử sức Đạo Liên ở chỗ nguồn và nhánh bị kéo tách nhau.', 'Descend where the Origin Sea makes no sound. The Beast tests the Lotus where the source and its branches are being pulled apart.'],
    payoff: ['Sau trận, rễ Đạo Liên bám lại vào nhiều dòng cùng lúc. Nước lên một vạch. Một chữ trên mảnh nguồn vẫn phát âm dù mọi luật quanh nó đã dừng.', 'After the trial, the Lotus roots grip several currents at once. The water rises one mark. One letter on a fragment still speaks after every local law stops.'],
    handoff: ['Mang chữ còn vang tới Huyền Huyền Cổ Bi. Hãy nghe xem người đứng cạnh ngươi đọc nó thành câu gì.', 'Take the still-sounding letter to the Mystery Stele. Listen for the sentence the person beside you hears.'],
    side: {
      title: ['Vạch nước để lại', 'The Watermark Left Behind'],
      setup: ['Có người từng đếm mực Bản Nguyên Hải mỗi ngày rồi mất dấu chỗ mình đứng. Họ muốn giữ một vạch cũ làm chứng về lần nước cạn.', 'Someone marked the sea’s level daily and lost the place where they stood. They want to keep an old mark as a witness to the drought.'],
      visit: ['Tìm vệt muối dưới bậc thấp của Bản Nguyên Hải.', 'Locate the salt mark below the lowest steps of the Origin Sea.'],
      resolution: ['Người giữ bến khắc vạch cũ cạnh mực nước mới. Lần tới nước hạ, người tới sau có chỗ để so.', 'The keeper carves the old mark beside the new level. The next person who sees the water drop will have a point of comparison.'],
    },
  },
  ch23: {
    setup: ['Huyền Huyền Cổ Bi đọc cho hai người hai câu khác nhau. Cả hai câu đều đúng ở nơi chúng được sống. Khi một người xóa câu kia, bóng của chữ bị xóa bước ra.', 'The Mystery Stele reads different lines to two people. Both hold where they were lived. When one reader erases the other’s line, its shadow steps out.'],
    lead: ['Thu lại mảnh chữ quanh chân bia. Hai mảnh ghi cùng một dấu mà phản chiếu hai ký ức, giống chữ còn vang khi Bản Nguyên Hải đã lặng.', 'Recover the broken writing below the stele. Two pieces carry the same mark and reflect different memories, like the letter that rang after the sea fell silent.'],
    decision: ['Chọn cách thử hai lời giải mà vẫn giữ được bản của người kia. Hãy đem cả dấu gạch xóa vào trong để biết điều gì từng bị gạt đi.', 'Decide how to test both readings while keeping the other reader’s copy. Take the erasure marks along to see what was pushed aside.'],
    approaches: [
      approach('keep_both_readings',
        ['Mang theo cả hai bản đọc', 'Carry both readings'],
        ['Huyền Huyền Giám Quan ghi tên mỗi người đọc cạnh bản của họ.', 'The Mystery Examiner records each reader’s name beside their version.']),
      approach('trace_erasure',
        ['Giữ dấu chữ đã bị gạch', 'Keep the mark of the erasure'],
        ['Huyền Huyền Giám Quan chép nét gạch để ngươi biết chỗ phải dừng nghe.', 'The Mystery Examiner copies the crossed-out line so you know where to stop and listen.']),
    ],
    trial: ['Qua lối khắc chữ của Cổ Bi và tìm Vô Tướng Đạo Ảnh. Nó nói bằng câu ngươi từng để người khác phải ngừng đọc.', 'Cross the Stele’s passages and find the Formless Shadow. It speaks the line you once made someone else stop reading.'],
    payoff: ['Đạo Ảnh tan khi hai lời được nghe hết. Trên mặt bia trống còn lại một địa danh chưa có ở Thanh Khê và một ngày sớm hơn ký ức đầu tiên của ngươi.', 'The Shadow dissolves when both readings are heard in full. The bare stone retains a place unknown in Thanh Khê and a date before your earliest memory.'],
    handoff: ['Đưa địa danh và ngày ấy cho người canh Thời Gian Luân Hải. Hỏi xem họ còn giữ phiên bản nào của ngày đó.', 'Take the place and date to the keeper of the Timewheel Sea. Ask what versions of that day they still hold.'],
    side: {
      title: ['Hai bản cùng một chữ', 'Two Copies of One Letter'],
      setup: ['Một người đọc Cổ Bi muốn gửi lời giải cho nhà, nhưng sợ bản của mình sẽ thay thế bản của bạn đồng hành.', 'A reader wants to send their reading home, but fears their copy will displace their companion’s.'],
      visit: ['Tìm mặt bia giữ được hai nét chồng nhau ở Huyền Huyền Cổ Bi.', 'Find the face of the Mystery Stele that holds both overlapping strokes.'],
      resolution: ['Hai bản được sao cạnh nhau và đề tên người đọc. Người mang thư hẹn khi về sẽ đọc cả hai thành tiếng.', 'Both copies are made side by side with the readers’ names. The messenger promises to read both aloud at home.'],
    },
  },
  ch24: {
    setup: ['Vô Thủy Lão Nhân nhận ra ngày trên Cổ Bi. Cùng một lối về Thanh Khê ở Thời Gian Luân Hải đang đưa mỗi người tới một ngày đã mất khác nhau.', 'The Elder of No-Beginning recognizes the date. At the Timewheel Sea the same path to Thanh Khê is taking people to different lost days.'],
    lead: ['Các mảnh giờ vỡ ghi hai lần đặt chân đến Thanh Khê. Lần đầu ngươi đến từ nơi mang tên trên Cổ Bi, và có người đã chọn giữ kín chuyện đó.', 'Broken time fragments record two arrivals in Thanh Khê. The first came from the place named by the Stele, and someone chose to keep it hidden.'],
    decision: ['Bàn cách đi qua ngày cũ mà vẫn còn người giữ một mốc ở hiện tại. Chọn lời ngươi muốn hỏi phiên bản đã quay lưng với Thanh Khê.', 'Plan a passage through the old day with someone holding a point in the present. Decide what you wish to ask the self who turned away from Thanh Khê.'],
    approaches: [
      approach('mark_present',
        ['Giao mốc hiện tại cho người đợi', 'Leave a present-day marker with the witness'],
        ['Vô Thủy Lão Nhân ghi vị trí ngươi sẽ quay lại khi nước đổi chiều.', 'The Elder of No-Beginning records where you will return when the water changes direction.']),
      approach('ask_departed_self',
        ['Hỏi người đã rời Thanh Khê', 'Question the self who left Thanh Khê'],
        ['Vô Thủy Lão Nhân giữ câu hỏi về người đã đợi ngươi ở bậc cửa.', 'The Elder of No-Beginning keeps your question about the person who waited on the doorstep.']),
    ],
    trial: ['Qua Thời Gian Luân Hải theo mốc đã giữ. Thời Gian Tàn Ảnh tìm mọi cách đưa ngươi về khoảnh khắc có thể bỏ làng mà đi.', 'Cross the Timewheel Sea using the marker. The Time Remnant tries to return you to the instant you could have left the village.'],
    payoff: ['Tàn Ảnh bị đẩy lùi và đường về hiện tại đứng yên. Ngươi giữ lại hai khởi đầu. Một lá thư từ ngày chưa tới nổi lên từ chỗ dòng giờ rẽ.', 'The Remnant yields and the way back to the present holds. You keep both beginnings. A letter from a day yet to come rises where time forks.'],
    handoff: ['Mang lá thư tới Vô Chung Chi Môn. Dấu niêm chỉ một trận đánh còn chưa diễn ra, và nét chữ cuối là của người ngươi đã gặp.', 'Take the letter to the Endless Gate. Its seal points to a battle that has yet to happen, and the last strokes are in a hand you know.'],
    side: {
      title: ['Dấu chân của ngày hôm nay', 'Footprints of Today'],
      setup: ['Có người mắc vào ngày họ từng hứa sẽ trở về. Người đợi họ vẫn sống ở hiện tại và muốn gõ cửa đúng một lần.', 'Someone is caught in the day they once promised to return. The person waiting is still alive in the present and wants to knock just once.'],
      visit: ['Tìm bậc đá ở Thời Gian Luân Hải nơi dấu chân mới nằm cạnh dấu cũ.', 'Find the stone step at the Timewheel Sea where fresh footprints lie beside old ones.'],
      resolution: ['Họ gặp ở bậc đá khi tiếng gõ hiện tại vọng tới. Cả hai chọn cùng về một ngày có thể sống tiếp.', 'They meet on the step when the present-day knock comes through. Both choose to return to a day they can live forward from.'],
    },
  },
  ch25: {
    setup: ['Lá thư cho thấy Tịch Thiên sẽ bị đẩy tới Vô Chung Chi Môn vào đúng lúc đường lui khép. Trong ngày ấy, Vô Đạo Chung tiếp nhận tất cả phần luật bị bỏ lại.', 'The letter shows Tịch Thiên driven to the Endless Gate just as the retreat closes. On that day the Without-Dao Bell takes up every law left behind.'],
    lead: ['Hai mảnh thư ở chiến trường ghi hai lần phát tín hiệu lui quân. Lần sau đến quá muộn, buộc người giữ cửa đứng lại một mình.', 'Two fragments on the battlefield record two calls to withdraw. The second comes too late, leaving the gatekeeper alone.'],
    decision: ['Chọn cách giữ tín hiệu đầu hoặc mở thêm một đường cho người giữ cửa. Lời nhắn phải đến được với người chưa có lý do tin ngươi.', 'Decide whether to preserve the first call or open another way for the keeper. The message must reach a person with no reason yet to trust you.'],
    approaches: [
      approach('repeat_first_signal',
        ['Giữ hồi hiệu lui quân đầu tiên', 'Keep the first retreat signal'],
        ['Vô Chung Đồng Tử ghi lúc hồi hiệu đầu phải vang tới cửa.', 'The Endless Child records when the first call must reach the Gate.']),
      approach('mark_exit_for_keeper',
        ['Chỉ đường lui riêng cho người giữ cửa', 'Mark a retreat route for the gatekeeper'],
        ['Vô Chung Đồng Tử vẽ lối vòng trên mặt sau lá thư.', 'The Endless Child draws the alternate route on the back of the letter.']),
    ],
    trial: ['Vượt chiến trường tương lai đến Vô Chung Chi Môn. Cánh cửa lặp lại đúng khoảnh khắc người cuối cùng phải đứng lại.', 'Cross the future battlefield to the Endless Gate, which repeats the instant the last person is left to stand alone.'],
    payoff: ['Cửa chịu mở khi người giữ cửa được gọi về trước nhịp cuối. Tương lai trong thư đổi một dòng. Tịch Thiên Đạo Chủ vẫn còn sống để nghe lời đề nghị trước Bia Vĩnh Hằng.', 'The Gate opens when its keeper is recalled before the final beat. One line of the letter changes. The Tịch Thiên Dao Master is still alive to hear an offer at the Eternity Stele.'],
    handoff: ['Đến Bia Vĩnh Hằng khi người giữ cửa còn nhớ cả hai hồi hiệu. Hãy mang theo lá thư đã đổi để đặt lên bàn trước Tịch Thiên.', 'Reach the Eternity Stele while the keeper remembers both calls. Lay the changed letter before Tịch Thiên.'],
    side: {
      title: ['Lá thư chưa gửi', 'The Unsent Letter'],
      setup: ['Người giữ trạm tìm thấy một thư từ chiến trường vẫn trắng tên người nhận. Người viết đã có đường về trong lần mở cửa vừa rồi.', 'The station keeper finds a battlefield letter with its recipient left blank. The writer gained a way home when the Gate opened.'],
      visit: ['Tìm vị trí phát thư của trạm cuối ngoài Vô Chung Chi Môn.', 'Find the last dispatch post beyond the Endless Gate.'],
      resolution: ['Người viết tự đi lấy thư rồi đề tên người nhận. Họ mang thư về bằng đường đã mở cho đoàn rút.', 'The writer retrieves the letter and addresses it in their own hand. They take it home by the road opened for the retreat.'],
    },
  },
  ch26: {
    setup: ['Tịch Thiên Đạo Chủ giữ một dòng luật trên Bia Vĩnh Hằng bằng cách lấy tên người sống đổi vào đó. Mỗi tên ông giữ lại làm mất một lối khác để họ sống tiếp.', 'The Tịch Thiên Dao Master keeps a line of law on the Eternity Stele by trading in living names. Each name he fixes closes another way for its bearer to go on living.'],
    lead: ['Mảnh bia cho thấy chữ bị bong đã rơi về cùng một khoảng rỗng. Vô Đạo Chung sống bằng phần luật và những đời người bị gạt ra ngoài.', 'Pieces of the Stele show every flaked letter falling into the same hollow. The Without-Dao Bell lives on the laws and lives pushed aside.'],
    decision: ['Bàn cách giữ lời ước khi người thực hiện còn được sửa nó. Có thể nương lời cũ, mở lời mới, hoặc giữ Đạo Liên làm chỗ cho nhiều lời cùng có hiệu lực.', 'Discuss how to keep a covenant its living makers can revise. Carry forward an old promise, write a new one, or keep the Lotus as a place where several can work.'],
    approaches: [
      approach('revise_old_covenant',
        ['Sửa lời ước cũ cùng người có tên', 'Revise the old covenant with those named in it'],
        ['Bản ước dành chỗ cho từng người sửa cách tên mình được dùng.', 'The covenant leaves room for each person to revise how their name is used.']),
      approach('keep_lotus_open',
        ['Dành chỗ trong Đạo Liên cho nhiều lời ước', 'Keep room in the Lotus for several covenants'],
        ['Bản vẽ giữ một khoảng trống giữa các lời để người đến sau có thể thêm phần của mình.', 'The draft leaves space between the promises so later arrivals can add their own.']),
    ],
    trial: ['Qua Bia Vĩnh Hằng để gặp Tịch Thiên Đạo Chủ. Ông giữ bộ chữ cuối cùng có thể làm im tiếng lá thư từ Vô Chung Chi Môn.', 'Cross the Eternity Stele to meet the Dao Master. He holds the last inscription that could silence the letter from the Endless Gate.'],
    payoff: ['Đạo Chủ chịu thua và đặt tên mình vào phần lời ước còn sửa được. Bản văn để lộ lúc Vô Đạo Chung phải rời chỗ ẩn để tìm thêm luật.', 'The Dao Master yields and puts his own name among the clauses that can still change. The text reveals when the Bell must leave cover to feed on another law.'],
    handoff: ['Đưa lời ước ra Hư Không vào lúc Chuông phải cất tiếng. Mỗi người đứng cùng ngươi cần được chọn lời nào họ mang theo.', 'Take the covenant into the Void when the Bell has to sound. Each person who stands with you must choose what promise they will carry.'],
    side: {
      title: ['Tên viết bằng mực rửa được', 'A Name in Washable Ink'],
      setup: ['Một người có tên trên Bia Vĩnh Hằng muốn tự sửa cách gọi của mình. Người giữ bia chưa biết dùng loại chữ nào để còn sửa lần sau.', 'A person named on the Stele wishes to change how they are addressed. The keeper needs lettering that can be changed again.'],
      visit: ['Tìm mặt đá cạnh Bia Vĩnh Hằng nơi nét cũ rửa sạch được bằng nước.', 'Find the stone beside the Eternity Stele where the old writing can be washed away with water.'],
      resolution: ['Người ấy viết tên mới, lau một nét, rồi đặt lại theo ý mình. Người giữ bia để cạnh đó một bát nước.', 'They write the new name, wash away one stroke, and put it back where they want it. The keeper leaves a bowl of water beside the stone.'],
    },
  },
  ch27: {
    setup: ['Vô Đạo Chung cất tiếng ngoài Hư Không, kéo từng luật bỏ dở khỏi lời ước. Tàn ảnh Hoa Thiên Đạo Tổ nhờ ngươi nghe những ai sắp mất tiếng trước khi giữ Chuông lại.', 'The Without-Dao Bell sounds in the Void, drawing unfinished laws out of the covenant. The Patriarch asks you to hear those about to lose their voices before binding it.'],
    lead: ['Mảnh vỏ chuông giữ tiếng người giữ mỏ, người coi ranh và người từng bị xóa tên. Mỗi tiếng giúp phân biệt một lời cần giữ với một luật đang nuốt lời ấy.', 'Shell fragments carry the voices of the miner, the boundary keeper, and someone whose name was erased. Each separates a promise worth keeping from a law swallowing it.'],
    decision: ['Bàn với người còn giữ lời ước xem ai sẽ mở lối về khi ngươi chạm Chuông. Hãy đem lời đã tự chọn và để chỗ cho người đứng cạnh làm như vậy.', 'Decide with the covenant’s keepers who holds the way home when you reach the Bell. Bring a promise you freely chose and leave room for your companions’ promises too.'],
    approaches: [
      approach('hold_return_passage',
        ['Giao lối về cho người giữ lời ước', 'Trust the return route to a covenant keeper'],
        ['Hoa Thiên Đạo Tổ ghi ai sẽ gọi ngươi trở về khi nhịp Chuông lắng xuống.', 'The Patriarch records who will call you home when the Bell grows quiet.']),
      approach('carry_the_voices',
        ['Mang theo lời của những người mất tiếng', 'Carry the words of those who lost their voices'],
        ['Hoa Thiên Đạo Tổ giữ bản đối chiếu để người ở ngoài nhận ra từng giọng trở về.', 'The Patriarch keeps a copy so the people outside can recognize each returning voice.']),
    ],
    trial: ['Qua Hư Không Ngoại Vực, giữ lối về qua mỗi nhịp Chuông kéo mất một luật. Vô Đạo Chung đợi ở quãng trống giữa tiếng sau cùng và tiếng dội.', 'Cross the Outer Void, keeping a way home through each toll that draws away a law. The Bell waits in the gap before the last echo.'],
    payoff: ['Chuông im. Từng giọng bị cuốn đi gọi lại nhau qua lối mở. Hạt Hoa Thiên còn đủ chỗ bén rễ trong Hư Không, nơi người sống có thể chọn chăm nó đến mùa sau.', 'The Bell falls silent. Lost voices call to one another through the open passage. The Hoa Thiên seed has room to root in the Void, where the living may tend it for another season.'],
    handoff: ['Giữ lối về cho người cuối cùng, rồi đem một hạt giống về nơi có người chờ. Đạo ngươi lập còn việc phải làm sau trận này.', 'Hold the way home for the last person, then take a seed to those who are waiting. The dao you founded still has work to do after this battle.'],
    side: {
      title: ['Hạt giống gửi về Thanh Khê', 'A Seed Sent to Thanh Khê'],
      setup: ['Lăng Vân Sinh muốn gửi hạt đầu tiên về Thanh Khê. Trước khi gửi, ông cần tìm lại tiếng chuông người làng từng dùng để gọi nhau qua cơn kiếp.', 'Lăng Vân Sinh wants to send the first seed to Thanh Khê. Before sending it, he needs the bell note the villagers used to call one another through the tribulation.'],
      visit: ['Tìm tiếng vọng về làng ở bờ lối ra Hư Không Ngoại Vực.', 'Find the echo of the village along the return path from the Outer Void.'],
      resolution: ['Mộc Thanh Y gói hạt cùng dấu chuông đỏ. Khi người đưa thư đi, mọi người để cửa mở cho chuyến trở về.', 'Mộc Thanh Y wraps the seed with a red bell token. As the messenger leaves, the door stays open for the return.'],
    },
  },
};

export function phase33ChapterStory(chapKey: string): Phase33ChapterStory {
  const story = CHAPTER_STORY[chapKey];
  if (!story) throw new Error(`Missing quest narrative for ${chapKey}`);
  return story;
}

export const STORY_CHAPTERS_V2: readonly Phase33ChapterDef[] = [
  ...expandChapters(QUYEN_II_TIEN_GIOI, 'quyen_ii_tien_gioi'),
  ...expandChapters(QUYEN_III_THANH_DAO, 'quyen_iii_thanh_dao'),
  ...expandChapters(QUYEN_IV_BAN_NGUYEN, 'quyen_iv_ban_nguyen'),
];

export interface Phase33VolumeDef {
  volumeKey: Phase33VolumeKey;
  titleVi: string;
  titleEn: string;
  chapRange: readonly [number, number];
  realmRange: readonly [string, string];
  themeVi: string;
  themeEn: string;
}

export const PHASE33_VOLUMES: readonly Phase33VolumeDef[] = [
  {
    volumeKey: 'quyen_ii_tien_gioi',
    titleVi: 'Quyển II — Tiên Giới Tù Thiên',
    titleEn: 'Volume II — The Caged Heavens',
    chapRange: [9, 16],
    realmRange: ['do_kiep', 'dai_la_kim_tien'],
    themeVi:
      'Phi thăng không phải kết thúc — Tiên Giới là nhà tù cao cấp do Tiên Đình và Tịch Thiên Điện thao túng. Người chơi vạch mặt Bạch Đế Tử và mở đường Chuẩn Thánh.',
    themeEn:
      'Ascension is not the end — Tiên Giới is a high-tier prison run by Tiên Đình and Tịch Thiên Điện. The player exposes Bạch Đế Tử and opens the Saint path.',
  },
  {
    volumeKey: 'quyen_iii_thanh_dao',
    titleVi: 'Quyển III — Thánh Đạo Vấn Thiên',
    titleEn: 'Volume III — Saint Dao Questions Heaven',
    chapRange: [17, 21],
    realmRange: ['chuan_thanh', 'thien_dao'],
    themeVi:
      'Trảm niệm, lập đạo, tín ngưỡng, hợp nhất pháp tắc, đạo vực, Thiên Đạo. Người chơi tự hỏi đạo của mình bảo hộ ai, kiểm soát ai, giải phóng ai.',
    themeEn:
      'Sever thoughts, found a dao, accept faith, fuse laws, govern domains, climb to Heaven. The player asks who their dao guards, controls, or frees.',
  },
  {
    volumeKey: 'quyen_iv_ban_nguyen',
    titleVi: 'Quyển IV — Bản Nguyên Vĩnh Hằng',
    titleEn: 'Volume IV — Eternal Origin',
    chapRange: [22, 27],
    realmRange: ['ban_nguyen', 'hu_khong_chi_ton'],
    themeVi:
      'Bản Nguyên Hải, Ngoại Đạo, thời gian, tương lai, Vĩnh Hằng, Hư Không endgame. Tịch Thiên Đạo Chủ là một nửa sự thật — Vô Đạo Chung ngoài đại đạo đang ăn mòn vạn quy tắc.',
    themeEn:
      'Origin Sea, outer law, time, future, eternity, void endgame. The Tịch Thiên Dao Master is half the truth — the Without-Dao Bell beyond the great dao consumes all laws.',
  },
];

export function phase33ChapterByKey(chapKey: string): Phase33ChapterDef | undefined {
  return STORY_CHAPTERS_V2.find((chapter) => chapter.chapKey === chapKey);
}

export function phase33ChaptersByVolume(
  volumeKey: Phase33VolumeKey,
): readonly Phase33ChapterDef[] {
  return STORY_CHAPTERS_V2.filter((chapter) => chapter.volumeKey === volumeKey);
}

export function phase33ChaptersByRealmOrder(
  realmOrder: number,
): readonly Phase33ChapterDef[] {
  return STORY_CHAPTERS_V2.filter((chapter) => chapter.requiredRealmOrder <= realmOrder);
}

export function phase33VolumeByKey(volumeKey: Phase33VolumeKey): Phase33VolumeDef | undefined {
  return PHASE33_VOLUMES.find((volume) => volume.volumeKey === volumeKey);
}

export function phase33RealmExists(realmKey: string): boolean {
  return realmByKey(realmKey) !== undefined;
}

// Compile-time sanity check helper: each chapter realm key MUST resolve via REALMS.
// Runtime: catalog test enforces.
export function phase33UnresolvedRealmKeys(): readonly string[] {
  const unresolved: string[] = [];
  const realmKeys = new Set(REALMS.map((realm) => realm.key));
  for (const chapter of STORY_CHAPTERS_V2) {
    if (!realmKeys.has(chapter.requiredRealmKey)) {
      unresolved.push(chapter.requiredRealmKey);
    }
  }
  return unresolved;
}
