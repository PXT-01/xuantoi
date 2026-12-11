import { bossByKey } from './boss';
import { dungeonByKey, monsterByKey } from './combat';
import { itemByKey } from './items';
import type { Phase33QuestDef, Phase33QuestStepDef } from './story-quest-expansion';

// The archive records the original events. Field trials use encounters already
// playable in Xuân Tôi to test the same principles and bring back material proof.
const FIELD_TRIALS: Readonly<Record<string, readonly [string, string, string, string]>> = {
  ch09: ['cuu_la_dien', 'cuu_la_ma_quan', 'so_huyen_dan', 'so_huyen_dan'],
  ch10: ['moc_huyen_lam', 'thanh_mang_xa', 'linh_thao', 'linh_lo_dan'],
  ch11: ['thuy_long_uyen', 'thuy_lan_yeu', 'han_ngoc', 'tieu_phuc_dan'],
  ch12: ['kim_son_mach', 'kim_quang_thach_giap', 'tinh_thiet', 'thanh_lam_dan'],
  ch13: ['hac_lam', 'hac_yeu_xa', 'huyet_tinh', 'linh_lo_dan'],
  ch14: ['kim_son_mach', 'huyen_kim_lang_thu', 'tinh_thiet', 'thanh_lam_dan'],
  ch15: ['hoa_diem_son', 'hoa_yen_thu', 'yeu_dan', 'cuu_huyen_dan'],
  ch16: ['cuu_la_dien', 'cuu_la_ma_quan', 'so_huyen_dan', 'so_huyen_dan'],
  ch17: ['hoang_tho_huyet', 'thach_quang_yeu_thu', 'phu_van_ngoc', 'cuu_huyen_dan'],
  ch18: ['moc_huyen_lam', 'thanh_mang_xa', 'linh_thao', 'linh_lo_dan'],
  ch19: ['hoa_diem_son', 'hoa_yen_thu', 'yeu_dan', 'cuu_huyen_dan'],
  ch20: ['hoang_tho_huyet', 'thach_quang_yeu_thu', 'phu_van_ngoc', 'tieu_phuc_dan'],
  ch21: ['cuu_la_dien', 'cuu_la_ma_quan', 'so_huyen_dan', 'so_huyen_dan'],
  ch22: ['thuy_long_uyen', 'thuy_lan_yeu', 'han_ngoc', 'tieu_phuc_dan'],
  ch23: ['hac_lam', 'hac_yeu_xa', 'huyet_tinh', 'linh_lo_dan'],
  ch24: ['moc_huyen_lam', 'thanh_mang_xa', 'linh_thao', 'linh_lo_dan'],
  ch25: ['hoa_diem_son', 'hoa_yen_thu', 'yeu_dan', 'cuu_huyen_dan'],
  ch26: ['hoang_tho_huyet', 'thach_quang_yeu_thu', 'phu_van_ngoc', 'cuu_huyen_dan'],
  ch27: ['cuu_la_dien', 'cuu_la_ma_quan', 'so_huyen_dan', 'so_huyen_dan'],
};

export function phase33RuntimeStep(chapKey: string, step: Phase33QuestStepDef) {
  const trial = FIELD_TRIALS[chapKey];
  const base = { ...step, dungeonKey: null as string | null };
  if (!trial) return base;
  const [dungeonKey, monsterKey, itemKey] = trial;
  const dungeon = dungeonByKey(dungeonKey);
  if (!dungeon) return base;
  const suffix = { dungeonKey, count: Math.min(step.count, 3) };
  if (step.kind === 'kill' && !monsterByKey(step.targetId)) {
    const name = monsterByKey(monsterKey)?.name ?? dungeon.name;
    return {
      ...base, ...suffix, targetId: monsterKey,
      descriptionVi: `Thử dấu vết tại ${dungeon.name}: hạ ${name} và đối chiếu với lời kể.`,
      descriptionEn: `Test the archive's account at ${dungeon.name} by defeating ${name}.`,
    };
  }
  if (step.kind === 'collect' && !itemByKey(step.targetId)) {
    const name = itemByKey(itemKey)?.name ?? dungeon.name;
    return {
      ...base, ...suffix, targetId: itemKey,
      descriptionVi: `Đối chiếu mẫu ${name} từ ${dungeon.name}. Có thể dùng mẫu đang giữ.`,
      descriptionEn: `Compare a sample of ${name} from ${dungeon.name}. Samples you already hold count.`,
    };
  }
  if (step.kind === 'dungeon_clear' || step.kind === 'boss_defeat') {
    const targetExists = step.kind === 'dungeon_clear'
      ? dungeonByKey(step.targetId)
      : bossByKey(step.targetId);
    if (targetExists) return step.kind === 'dungeon_clear' ? { ...base, dungeonKey: step.targetId } : base;
    return {
      ...base, ...suffix, kind: 'dungeon_clear' as const,
      targetType: 'dungeon' as const, targetId: dungeonKey,
      descriptionVi: `Vượt ${dungeon.name} để kiểm chứng cách vượt qua thử thách trong ghi chép.`,
      descriptionEn: `Clear ${dungeon.name} to put the archived trial's lesson into practice.`,
    };
  }
  return base;
}

export function phase33RuntimeRewards(def: Phase33QuestDef): Phase33QuestDef['rewards'] {
  const supplyKey = FIELD_TRIALS[def.chapKey]?.[3];
  if (!supplyKey || !def.rewards.items) return def.rewards;
  const quantities = new Map<string, number>();
  for (const item of def.rewards.items) {
    const known = Boolean(itemByKey(item.itemKey));
    const key = known ? item.itemKey : supplyKey;
    const qty = known ? item.qty : Math.min(item.qty, 3);
    quantities.set(key, (quantities.get(key) ?? 0) + qty);
  }
  return { ...def.rewards, items: [...quantities].map(([itemKey, qty]) => ({ itemKey, qty })) };
}
