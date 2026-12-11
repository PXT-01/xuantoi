import type {
  MissionProgressChange,
  MissionProgressFramePayload,
} from '@xuantoi/shared';
import type { MissionProgressView } from '@/api/mission';

/**
 * Áp một frame `mission:progress` (delta) lên danh sách mission hiện tại.
 *
 * Hành vi:
 *  - Mission không nằm trong `frame.changes` giữ nguyên.
 *  - Mission có trong `frame.changes`: cập nhật tiến độ hoặc nhận thưởng.
 *  - **Không** tạo mission mới (server đảm bảo row đã tồn tại trước khi emit).
 *  - Xác nhận nhận thưởng áp dụng cho cùng cửa sổ nhiệm vụ, kể cả khi số
 *    tiến độ đã đạt mục tiêu trên UI. Tiến độ thường chỉ cập nhật khi tăng.
 *
 * Trả về array MỚI (immutable update) — caller có thể gán trực tiếp vào ref.
 */
export function applyMissionProgressFrame(
  current: MissionProgressView[],
  frame: MissionProgressFramePayload,
): MissionProgressView[] {
  if (frame.changes.length === 0) return current;
  const byKey = new Map<string, MissionProgressChange>();
  for (const c of frame.changes) byKey.set(c.missionKey, c);
  let mutated = false;
  const next = current.map((m) => {
    const ch = byKey.get(m.key);
    if (!ch) return m;
    if (ch.claim) {
      if (ch.claim.windowEnd !== m.windowEnd || m.claimed) return m;
      mutated = true;
      return {
        ...m,
        currentAmount: Math.max(m.currentAmount, ch.currentAmount),
        claimed: true,
        completable: false,
      };
    }
    if (ch.currentAmount <= m.currentAmount) {
      return m; // No-op: stale or duplicate frame (don't trust completable either).
    }
    mutated = true;
    return {
      ...m,
      currentAmount: ch.currentAmount,
      completable: ch.completable && !m.claimed,
    };
  });
  return mutated ? next : current;
}
