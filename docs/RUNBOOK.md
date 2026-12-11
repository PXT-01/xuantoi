# Runbook vận hành Xuân Tôi

Dùng [deploy](./DEPLOY.md) để phát hành, [Production Runbook](./PRODUCTION_RUNBOOK.md) để tra health và quan sát, và [Backup & Restore](./BACKUP_RESTORE.md) khi cần phục hồi dữ liệu.

## 1. Mức độ sự cố

| Mức | Ví dụ | Phản hồi |
| --- | --- | --- |
| P0 | Toàn bộ dịch vụ gián đoạn, DB mất dữ liệu hoặc lộ JWT secret. | Báo on-call ngay. Nếu chưa liên lạc được sau 10 phút, báo nhóm và tech lead. |
| P1 | Nhiều người chơi mất chức năng, phần thưởng bị cấp trùng hoặc hàng đợi ngừng tiến. | Báo on-call và nhóm trong 30 phút. |
| P2 | Tác động giới hạn ở một số tài khoản hoặc chức năng. | Ghi sự cố và phân công trong giờ làm việc. |
| P3 | Lỗi giao diện, bản dịch hoặc hiển thị không ảnh hưởng dữ liệu. | Ghi vào backlog. |

Ghi thời điểm, phiên bản, môi trường, `x-request-id`, đối tượng bị ảnh hưởng và kết quả kiểm tra. Dùng dữ liệu đã che secrets và định danh nhạy cảm khi chia sẻ sự cố.

## 1.5. Trước khi cutover

### 1.5.6. Deploy readiness check

1. Xác nhận commit triển khai, CI và kết quả `pnpm verify:deploy` trên staging.
2. Xác minh backup gần nhất dưới 24 giờ và tình trạng queue. Nếu số job lỗi vượt ngưỡng cảnh báo, điều tra trước khi chuyển traffic.
3. Chạy health, auth, admin, economy và WebSocket smoke theo [QA trước phát hành](./QA_CHECKLIST.md#kiểm-tra-vận-hành-trước-phát-hành). Thêm social/co-op khi chạm các luồng này. Dừng cutover nếu một cổng bắt buộc thất bại.

### 1.5.7. Rollback migration additive

Đọc SQL migration trước khi redeploy bản cũ. Khi schema chỉ thêm trường hoặc bảng và còn tương thích, giữ schema, rollback code. Chuẩn bị bản backup đã xác minh và migration riêng nếu cần thay đổi dữ liệu hoặc loại bỏ cột. [Quy trình deploy](./DEPLOY.md#4-migrate-database)

## 2. Xử lý sự cố

### 2.1. Postgres down

Kiểm tra Postgres, pool kết nối, tài nguyên và `/api/readyz`. Giảm hoặc ngừng luồng ghi nếu còn lỗi giao dịch. Trước khi mở lại, xác minh kết nối từ API, trạng thái migration và một lượt ghi kiểm thử trên môi trường phù hợp. [Quy trình sự cố DB](./INCIDENT_RESPONSE.md)

### 2.2. Redis down

Kiểm tra kết nối từ API đến Redis, sau đó rà queue BullMQ và limiter. Xác nhận worker xử lý lại job, kiểm tra tồn đọng và thưởng trùng trước khi requeue. Xác minh trạng thái degraded ở [system status](./PRODUCTION_RUNBOOK.md#5-admin-system-status-dashboard).

### 2.3. WebSocket và tick

Kiểm tra cookie phiên, WS handshake, proxy và số socket online. Nếu chỉ thiếu tick, kiểm tra worker, lịch BullMQ và thông báo trên gateway. Xác nhận reconnect và tick với `SMOKE_WAIT_TICK_MS=40000 pnpm smoke:ws` trên stack thử nghiệm.

### 2.4. Cron chạy trùng hoặc chậm

Lấy job ID, thời gian, leader lease và kết quả giao dịch. Chặn nguồn chạy lặp nếu đang cấp thưởng sai. Đối chiếu idempotency key và sổ cái trước khi chạy lại. [Cron health, run-now và snapshot](./runbooks/liveops-maintenance.md)

### 2.5. Thưởng trùng hoặc sai

Tạm dừng nguồn phát và giữ log, audit, số dư cùng bản ghi claim. Đối chiếu `refType`, `refId`, tài khoản và chứng từ tương ứng. Đánh giá có bao nhiêu người bị ảnh hưởng trước khi thực hiện điều chỉnh đã được duyệt. [Chính sách thưởng](./REWARD_POLICY.md) · [Audit](./ECONOMY_INTEGRITY_AUDIT.md)

### 2.6. Người chơi báo mất tài sản

Tra giao dịch theo nhân vật, thời gian và mục trong `CurrencyLedger` hoặc `ItemLedger`. So sánh số dư với kết quả của chức năng liên quan. Nếu cần bù trừ, làm qua dịch vụ được phân quyền, ghi lý do và giữ liên kết tới giao dịch gốc. [Kinh tế](./ECONOMY_MODEL.md)

### 2.7. Topup hoặc thanh toán lỗi

Đối chiếu mã đơn, trạng thái giao dịch và provider reference. Nếu provider đã xác nhận, kiểm tra khóa nhận lặp trước khi thực hiện xử lý tiếp. Ghi lại quyết định và chứng từ. [Admin](./ADMIN_GUIDE.md)

### 2.8. Lộ secret hoặc sự cố phiên

Xác định secret bị ảnh hưởng, thu hồi hoặc xoay vòng theo quy trình bảo mật và đánh giá phạm vi phiên cần revoke. Kiểm tra auth và WebSocket sau đó. [Bảo mật](./SECURITY.md) · [Phản ứng sự cố](./INCIDENT_RESPONSE.md)

### 2.9. Deploy rollback

Xác định commit đang chạy và phiên bản tốt gần nhất. Xác minh backup, tương thích schema và cấu hình trước khi chuyển phiên bản. Sau rollback, chạy health, auth, smoke dữ liệu và xem lại error rate. Áp dụng §1.5.7 nếu có migration.

### 2.10. Backup restore procedure

1. Xác nhận DB đích, phiên bản Postgres và bản backup. Khi restore production, cần sign-off của tech lead, cửa sổ bảo trì và dừng các luồng ghi vào DB đích.
2. Nếu DB đích còn đọc được, tạo backup hiện trạng. Chạy đúng quy trình restore và migration trong [Disaster recovery checklist](./BACKUP_RESTORE.md#disaster-recovery-checklist).
3. Chạy `pnpm verify:restore`, bootstrap và audit ledger. Xác nhận health, auth, chỉ số và thử một luồng nhận thưởng trước khi mở lại.
4. Theo dõi trong ít nhất 30 phút sau mở lại, kiểm tra `/api/readyz`, lỗi và ledger.

### 2.11–2.17. Bất thường kinh tế, chợ và Arena

Dùng phạm vi phù hợp trong `pnpm integrity:check` và công cụ admin. Xác minh các lần cấp, hoàn và ledger trong cùng khoảng thời gian. Alert là đầu vào điều tra, xử lý theo bằng chứng và ghi audit. [Audit kinh tế](./ECONOMY_INTEGRITY_AUDIT.md) · [Chợ](./MARKET_AUCTION_HOUSE.md) · [Arena](./PVP_SECT_WAR_SYSTEM.md)

### 2.18. PWA dùng asset cũ

Kiểm tra phiên bản build, service worker, cache và trạng thái đăng xuất. Lặp lại bằng cửa sổ mới và kiểm tra online/offline theo [Playwright](./QA_CHECKLIST.md#12-playwright-golden-path-e2e).

### 2.19–2.22. Event, thông báo và feature flag

Đối chiếu thời gian event, `status`, cấu hình và lịch cron. Khi cần cô lập lỗi, dùng feature flag tương ứng, ghi audit và xác nhận phản hồi runtime. Kiểm tra announcement ở cả WS và lần tải trang mới. [LiveOps](./LIVE_OPS_MODEL.md) · [Feature flags](./FEATURE_FLAGS_REMOTE_CONFIG.md)

### 2.23. Maintenance Window

Chọn target và thời điểm, xác minh phản hồi của player, health, metrics và quyền admin. Sau khi kết thúc, thử kết nối lại và kiểm tra trạng thái frontend cập nhật. [Luồng bảo trì và cron](./runbooks/liveops-maintenance.md)

### 2.27–2.29. Tông môn, lãnh địa và báo cáo kinh tế

So sánh period key và snapshot thành viên với kết quả chốt. Kiểm tra cron health trước khi chạy thủ công, rồi đối chiếu thư và ledger để xác nhận một lần cấp. Với lệch ledger, lưu kết quả scan và điều tra từng nguồn. [Runbook LiveOps](./runbooks/liveops-maintenance.md)

### 2.30–2.32. Rate limit, phiên và security alert

Tách trường hợp một tài khoản khỏi lỗi cấu hình diện rộng. Kiểm tra request ID, trạng thái Redis, sự kiện bảo mật và phạm vi block. Điều chỉnh hoặc thu hồi qua công cụ admin, ghi actor, lý do và kết quả verify. [Bảo mật](./SECURITY.md)

### 2.33. Gameplay anti-cheat

Chạy scan đúng phạm vi và đối chiếu nguồn EXP, thưởng hoặc vật phẩm với ledger. Xác minh thủ công trước khi đổi trạng thái alert hay áp dụng kỷ luật. [API](./API.md) · [Audit kinh tế](./ECONOMY_INTEGRITY_AUDIT.md)

### 2.34. Market trade abuse

Kiểm tra listing, người mua/bán, giá, lượt hoàn và chứng từ đúng mã giao dịch. Phân biệt biến động giá hợp lệ với vi phạm; ghi lý do khi ack hoặc resolve. [Chợ và đấu giá](./MARKET_AUCTION_HOUSE.md)

### 2.35–2.37. Chat và kiểm duyệt

Đọc báo cáo, giữ nội dung bằng chứng và xác minh phạm vi người gửi/nhận. Ack để tránh hai admin xử lý đồng thời, ghi quyết định khi resolve hoặc reject. Nếu số báo cáo tăng nhanh, rà cùng lúc rate limit, quyền phòng và tình trạng gửi tin. [Admin](./ADMIN_GUIDE.md)

### 2.38. Presence và notification

Kiểm tra các tab, session và WS trên từng instance. Đối chiếu mục chưa đọc với response notification của tài khoản. Kiểm tra kết nối lại trước khi đánh giá lỗi hiển thị chưa đọc.

### 2.39–2.41. Party, phụ bản và Boss tổ đội

Đối chiếu thành viên, room/run ID, lượt đang mở, trạng thái sẵn sàng và kết quả thưởng. Kiểm tra reconnect và trường hợp hai thành viên thao tác đồng thời. Nếu kết toán đã có, xác minh chứng từ hiện tại thay vì cấp lại. [QA tổ đội](./QA_CHECKLIST.md#12-playwright-golden-path-e2e)

## 3. Backup định kỳ

Kiểm tra backup hằng ngày, xác minh bản ngoài máy và ghi kết quả restore drill theo lịch. Xem [hướng dẫn backup](./BACKUP_RESTORE.md) và [lưu bản ngoài máy](./ops/backup-restore-runbook.md).

## 4.5. Thử tải

Dùng môi trường thử nghiệm riêng và lưu mốc cấu hình, số socket giữ được, yêu cầu/giây thực nhận, p95, lượt bỏ và độ trễ tick. [Kịch bản k6](../scripts/load/README.md)

## 5. Sau sự cố

Lưu thời gian phát hiện, phạm vi, cách giảm tác động, các bước phục hồi và bằng chứng kiểm tra lại. Ghi nguyên nhân, người phụ trách và điều kiện hoàn thành từng việc còn mở.
