# Quy trình làm việc trên Xuân Tôi

Áp dụng [AGENTS.md](../AGENTS.md). Bắt đầu từ mục tiêu người dùng đã giao hoặc công việc trong [tracker](./FEATURE_PROGRESS_TRACKER.md) khi chưa có yêu cầu cụ thể.

## UI Module Rule

Một thay đổi UI cần hoàn thiện luồng liên quan, gồm loading, empty, error, success, mobile và Việt–Anh. Tái sử dụng component và hợp đồng hiện có. Giao diện phản ánh kết quả đã được máy chủ xác nhận.

## Docs Update Rule

| Khi thay đổi | Cập nhật |
| --- | --- |
| Tính năng, UX hoặc vận hành | [Tracker](./FEATURE_PROGRESS_TRACKER.md), [bàn giao](./AI_HANDOFF_REPORT.md) và trang chuyên đề |
| Route hoặc payload | [API](./API.md) |
| Số liệu hoặc catalog | [Cân bằng](./BALANCE_MODEL.md) và [quy trình nội dung](./CONTENT_PIPELINE.md) |
| Deploy, phục hồi hoặc bảo mật | [Deploy](./DEPLOY.md), [runbook](./RUNBOOK.md) hoặc [bảo mật](./SECURITY.md) |

## Handoff Report Structure Rule

Bàn giao giữ nhánh và trạng thái hiện tại, kết quả kiểm tra gần nhất, mục còn mở và bước tiếp theo. Khi một việc đã hoàn tất, giữ một dòng kết quả trong tracker, changelog hoặc lịch sử tùy mục đích. Chi tiết của từng phiên bản tra trong Git.

## Test Fast Path Rule

Chọn phép thử theo đường bị ảnh hưởng trong [checklist QA](./QA_CHECKLIST.md). Docs-only chạy `git diff --check` và kiểm liên kết. Chạy typecheck, lint, build và test liên quan khi đổi code. Với thay đổi schema, quyền, economy hoặc reward, chạy integration và smoke tương ứng trên stack thử nghiệm.

## Batching Rule

Gom các thay đổi nhỏ cùng mục tiêu để một PR có thể review và kiểm thử độc lập. Tách hotfix khẩn, migration rủi ro và công việc không cùng mục đích. Mỗi session ưu tiên 1–3 PR. Nếu cần thêm, giải thích lý do tách trong PR.

## Safety Correction Rule

Giữ CI và test đang bảo vệ hành vi. Khi CI lỗi, điều tra và ghi trạng thái thật. Kiểm tra i18n và Han gate với UI. Chỉ đánh dấu DONE khi đạt tiêu chí; ghi PARTIAL nếu còn công việc. [QA](./QA_CHECKLIST.md)

## Next Task Auto-Selection

Tiếp tục theo yêu cầu đang có. Khi được giao chọn việc tiếp, xem tracker và thay đổi gần đây để tránh trùng phạm vi. Ưu tiên khôi phục kiểm thử bị lỗi, rồi mục còn mở có thể xác minh rõ.
