# Backup và khôi phục PostgreSQL

Lưu bản backup hằng ngày và trước migration hoặc thao tác rủi ro. Xác minh định kỳ ở một DB riêng. [Runbook sự cố](./RUNBOOK.md#210-backup-restore-procedure)

## Tạo bản backup

Chạy với `DATABASE_URL` trỏ đúng DB. Tên file mặc định là `backups/xuantoi-YYYYMMDD-HHMMSS.sql.gz`. Script dùng `pg_dump` và gzip. Đặt `BACKUP_DIR` để chọn đầu ra và `BACKUP_RETENTION_DAYS` để dọn bản cũ theo mẫu tên của dự án sau khi backup thành công. Dùng `USE_DOCKER=1` để chọn binary trong container khi phù hợp.

```bash
pnpm backup:db
BACKUP_RETENTION_DAYS=7 pnpm backup:db
```

Kiểm tra file không rỗng và có thể đọc trước khi chuyển đi. [Offsite S3, cron và checksum](./ops/backup-restore-runbook.md)

## Disaster recovery checklist

1. Xác nhận DB đích, bản backup, phiên bản PostgreSQL và cửa sổ bảo trì. Dừng ghi vào DB sẽ bị thay thế. Restore xóa và tạo lại DB đích. Nếu production, cần sign-off của tech lead và xác nhận rõ các biến môi trường trước khi chạy.
2. Giữ bản hiện trạng nếu DB còn đọc được. Khi diễn tập, ưu tiên một DB staging khác tên và khác thông tin kết nối.
3. Restore từ file đã kiểm tra. Script hỏi xác nhận mặc định. Thêm `RUN_PRISMA_MIGRATE=1` khi cần apply migration đã commit sau restore. Production bị chặn mặc định và chỉ cho phép khi đặt `ALLOW_PRODUCTION_RESTORE=YES`.
4. Chạy verify, đối chiếu migration và bảng bắt buộc. Bootstrap lại khi cần seed admin/tông môn và chạy audit ledger.
5. Xác nhận API liveness, readiness, auth và một lượt nhận thưởng. Theo dõi lỗi và trạng thái sau khi mở lại.

```bash
DATABASE_URL='postgresql://user:pass@staging:5432/restore_target' pnpm restore:db './backups/<file>.sql.gz'
DATABASE_URL='postgresql://user:pass@staging:5432/restore_target' pnpm verify:restore
DATABASE_URL='postgresql://user:pass@staging:5432/restore_target' pnpm --filter @xuantoi/api audit:ledger
```

Trên staging/CI có thể đặt `CONFIRM_RESTORE=YES` sau khi xác nhận đích. `API_HEALTHCHECK_URL` dùng để thêm kiểm tra API vào verify.

## Lịch và trang admin

Admin có thể xem `BackupRun` và `BackupVerifyRun`, chạy backup hoặc verify. Khôi phục DB thực hiện theo checklist ở trên. Lịch dùng `BACKUP_CRON_ENABLED`, `BACKUP_VERIFY_CRON_ENABLED`, `BACKUP_CRON_SCHEDULE`, `BACKUP_VERIFY_CRON_SCHEDULE` và `BACKUP_CRON_TIMEZONE`. [Scheduler](../apps/api/src/modules/backup/backup.scheduler.ts) · [API](./API.md)

Khi trạng thái stale hoặc failed, xem lần thành công gần nhất, dung lượng, quyền DB và stderr đã che secrets. Xác minh trên DB riêng trước khi đánh dấu đã phục hồi.

## Diễn tập restore

```bash
node scripts/restore-drill.mjs --dry-run
node scripts/restore-drill.mjs
```

Drill tạo DB tạm, restore, kiểm tra và dọn DB tạm. Chạy hằng tháng và sau thay đổi máy chủ DB hoặc cách lưu backup. Ghi ngày, file backup, phiên bản Postgres, thời gian và kết quả. [Script](../scripts/restore-drill.mjs)
