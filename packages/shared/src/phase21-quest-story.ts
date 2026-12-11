import { monsterByKey } from './combat';
import { itemByKey } from './items';
import { MAP_REGIONS } from './map-regions';
import { npcByKey } from './npcs';
import { realmByKey } from './realms';
import type { QuestChoiceOption, QuestDef, QuestStepDef } from './quests';
import type { StoryChoice } from './phase21-main-choices';

export type Phase21QuestRecord = Omit<
  QuestDef,
  'name' | 'kind' | 'description' | 'loreSummary' | 'steps'
> & { chapterKey: string; steps: readonly Phase21StepRecord[] };

export type Phase21StepRecord = Omit<QuestStepDef, 'description'>;
export type LocaleText = readonly [vi: string, en: string];

const realmNamesEn: Readonly<Record<string, string>> = {
  luyenkhi: 'Qi Refining',
  truc_co: 'Foundation Establishment',
  kim_dan: 'Golden Core',
  nguyen_anh: 'Nascent Soul',
  hoa_than: 'Spirit Transformation',
};

const itemNamesEn: Readonly<Record<string, string>> = {
  han_ngoc: 'Cold Jade',
  hoi_nguyen_dan: 'Qi Restoration Pill',
  huyet_chi_dan: 'Blood Reishi Pill',
  huyet_tinh: 'Blood Crystal',
  linh_lo_dan: 'Spirit Dew Pill',
  linh_thao: 'Spirit Herb',
  phu_van_ngoc: 'Cloud Glyph Jade',
  thanh_lam_dan: 'Azure Pill',
  tinh_thiet: 'Refined Iron',
  yeu_dan: 'Beast Core',
};

const monsterNamesEn: Readonly<Record<string, string>> = {
  da_quan: 'Stone Casket Spirit',
  hac_yeu_xa: 'Black Viper',
  huyet_lang: 'Blood Wolf',
  kim_giap_thu: 'Goldenarm Beast',
  kim_quang_thach_giap: 'Gilded Stone Guardian',
  son_thu_lon: 'Great Mountain Rat',
  thanh_mang_xa: 'Green Viper',
  thi_quy: 'Corpse Wraith',
  thuy_lan_yeu: 'Water-Scale Fiend',
};

export const phase21SpecialRegions: Readonly<Record<string, LocaleText>> = {
  hoa_thien_hau_son: ['Hậu Sơn Hoa Thiên Môn', 'Hoa Thiên Rear Mountain'],
};

export function phase21TargetName(step: Phase21StepRecord): LocaleText {
  const { targetId } = step;
  if (step.kind === 'explore') {
    const region = MAP_REGIONS.find(({ key }) => key === targetId);
    if (region) return [region.nameVi, region.nameEn];
    return phase21SpecialRegions[targetId] ?? ['điểm đã đánh dấu', 'the marked location'];
  }
  if (step.kind === 'talk') {
    const name = npcByKey(targetId)?.name;
    return name ? [name, name] : ['người phụ trách', 'the person in charge'];
  }
  if (step.kind === 'kill') {
    const name = monsterByKey(targetId)?.name;
    return [name ?? 'yêu thú', monsterNamesEn[targetId] ?? name ?? 'the beast'];
  }
  return [itemByKey(targetId)?.name ?? 'vật chứng', itemNamesEn[targetId] ?? 'the evidence'];
}

// Some old objectives pointed to a map several realms beyond their quest.
// Their slots and counts stay stable so a saved counter still reads correctly.
export function phase21ReachableTarget(step: Phase21StepRecord, order: number): string {
  const { targetId } = step;
  if (step.kind === 'explore') {
    const region = MAP_REGIONS.find(({ key }) => key === targetId);
    if (!region || (realmByKey(region.unlockRealmKey)?.order ?? 0) <= order) return targetId;
    return order < 2 ? 'son_coc' : 'moc_huyen_lam';
  }
  if (step.kind === 'kill') {
    const monster = monsterByKey(targetId);
    const region = MAP_REGIONS.find(({ key }) => key === monster?.regionKey);
    if (!region || (realmByKey(region.unlockRealmKey)?.order ?? 0) <= order) return targetId;
    if (order < 2) {
      return targetId === 'thanh_mang_xa' || targetId === 'kim_giap_thu' ? 'huyet_lang' : 'da_quan';
    }
    return targetId === 'thuy_lan_yeu' ? 'thi_quy' : 'thanh_mang_xa';
  }
  if (step.kind === 'collect') {
    // Early proof is available from the basic shop, Sơn Cốc and Hắc Lâm.
    if (order < 3 && (targetId === 'han_ngoc' || targetId === 'phu_van_ngoc')) return 'huyet_tinh';
    if (order < 2 && targetId === 'tinh_thiet') return 'hoi_nguyen_dan';
    if (order < 3 && targetId === 'yeu_dan') return 'linh_thao';
  }
  return targetId;
}

function describeStep(step: Phase21StepRecord): LocaleText {
  const [vi, en] = phase21TargetName(step);
  switch (step.kind) {
    case 'explore': return ['Khảo sát dấu vết tại ' + vi + '.', 'Investigate the trail at ' + en + '.'];
    case 'talk': return ['Trao đổi với ' + vi + ' về việc đang làm.', 'Speak with ' + en + ' about the investigation.'];
    case 'kill': {
      const regionKey = monsterByKey(step.targetId)?.regionKey;
      const region = MAP_REGIONS.find(({ key }) => key === regionKey);
      return [
        'Đánh bại ' + step.count + ' ' + vi + (region ? ' tại ' + region.nameVi : '') + '.',
        'Defeat ' + step.count + ' × ' + en + (region ? ' in ' + region.nameEn : '') + '.',
      ];
    }
    case 'collect': return ['Chuẩn bị ' + step.count + ' ' + vi + ' trong túi đồ.', 'Carry ' + step.count + ' × ' + en + ' in your inventory.'];
    case 'choice': return ['Chọn cách xử lý và nghe kết quả.', 'Decide how to proceed and hear what follows.'];
  }
}

export function phase21Step(
  step: Phase21StepRecord,
  options?: readonly StoryChoice[],
  text?: LocaleText,
): QuestStepDef {
  const [description, descriptionEn] = text ?? describeStep(step);
  const choiceOptions: QuestChoiceOption[] | undefined = options?.map(
    ([key, labelVi, labelEn, consequenceVi, consequenceEn]) => ({
      key, labelVi, labelEn, consequenceVi, consequenceEn,
    }),
  );
  return choiceOptions ? { ...step, description, descriptionEn, choiceOptions } : { ...step, description, descriptionEn };
}

export function phase21Requirements(quest: Phase21QuestRecord): LocaleText {
  const prior = quest.prerequisiteQuestKey === 'luyenkhi_main_01'
    ? ['Nhận thưởng Linh Khí Nhập Thể.', 'Claim the Qi Infusion quest reward.'] as const
    : ['Nhận thưởng nhiệm vụ chính tuyến liên quan.', 'Claim the linked main story quest reward.'] as const;
  const realm = realmByKey(quest.realmKey);
  if (!realm || quest.requiredRealmOrder === 0) return prior;
  return [
    'Đạt ' + realm.name + '. ' + prior[0],
    'Reach ' + (realmNamesEn[realm.key] ?? realm.name) + '. ' + prior[1],
  ];
}

export function phase21Objective(steps: readonly QuestStepDef[]): LocaleText {
  return [
    steps.map(({ description }) => description).join(' '),
    steps.map(({ descriptionEn }) => descriptionEn).join(' '),
  ];
}
