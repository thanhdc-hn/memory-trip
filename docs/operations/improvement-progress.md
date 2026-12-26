# Tiến độ nâng cấp: bảo mật, timeline và feature mới

- **Branch:** `feature/security-and-timeline-upgrade` (tách từ `develop` tại `15909da`)
- **Bắt đầu:** 2026-12-25
- **Hoàn thành:** 2026-12-25, qua PR #50 và #51
- **Trạng thái:** ⬜ chưa làm · 🔄 đang làm · ✅ xong (đã có kiểm chứng) · ⏭️ chủ động bỏ qua

> Vẫn dùng Supabase. Plan thay backend (`feature/migrate-BE-plan`) nằm ngoài phạm vi.

## 1. Bảo mật

| #   | Task                                                                      | Trạng thái | Kiểm chứng / ghi chú                                                                  |
| --- | ------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------- |
| 1.1 | Khóa `public_team_preview`, tìm team và join qua RPC                      | ✅         | Test RLS + thử trên Chrome: join gọi `join_team`, view không còn đọc được             |
| 1.2 | Giới hạn số lần thử mật khẩu team                                         | ✅         | 10 lần sai / 10 phút mỗi người, 100 lần mỗi team. Thử trên Chrome: hiện thông báo chờ |
| 1.3 | Reaction chỉ thao tác được trong team của mình                            | ✅         | Test RLS. Trong cùng team vẫn gỡ được tim của nhau (chưa có đăng nhập)                |
| 1.4 | Sửa policy ảnh khớp đường dẫn `teams/{teamId}/...`                        | ✅         | Test RLS + thử upload, xem, xóa ảnh trên Chrome                                       |
| 1.5 | Chặn giới hạn bài và trip đã đóng ở server                                | ✅         | Trigger `posts_enforce_rules`, test RLS + thử giao diện trip đóng / đầy               |
| 1.6 | Token admin ký ở server, bỏ secret khỏi bundle, giới hạn số lần đăng nhập | ✅         | `admin-login`, test handler. Đã thử trên app thật                                     |
| 1.7 | Test RLS chạy trên Postgres thật (PGlite)                                 | ✅         | `supabase/tests/rls.test.ts`, 23 test                                                 |

## 2. Lỗi chức năng

| #   | Task                                                                | Trạng thái | Kiểm chứng / ghi chú                                                                                             |
| --- | ------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------- |
| 2.1 | Realtime dùng Broadcast từ DB thay cho `postgres_changes`           | ✅         | Thử trên Chrome với server giả lập. Đã thử bằng hai máy trên app thật                                            |
| 2.2 | User ID là UUID ngẫu nhiên thay cho browser fingerprint             | ✅         | `src/utils/identity.ts` + test                                                                                   |
| 2.3 | Không tự reload khi đang soạn bài, upload hoặc xuất album           | ✅         | `src/lib/app-update.ts` + test. App bản cũ từng bị kẹt sau khi deploy, đã sửa ở PR #51 (`public/sw-takeover.js`) |
| 2.4 | Phân trang bằng cursor, không lặp bài; timeline dùng React Query    | ✅         | Test cache; thử trên Chrome: 28 bài, không lặp                                                                   |
| 2.5 | Gộp query tim, card và modal dùng chung số liệu                     | ✅         | Thử trên Chrome: 1 request cho mỗi trang 10 bài                                                                  |
| 2.6 | Lỗi nhỏ: ZIP/PDF không kiểm tra `res.ok`, tên file, chuỗi chưa dịch | ✅         | Test ZIP, parity 3 ngôn ngữ                                                                                      |

## 3. Feature mới

| #   | Task                                                 | Trạng thái | Kiểm chứng / ghi chú                                                     |
| --- | ---------------------------------------------------- | ---------- | ------------------------------------------------------------------------ |
| 3.1 | Sửa / xóa bài của mình                               | ✅         | Test RLS + thử trên Chrome. Bài cũ không có chủ nên không sửa / xóa được |
| 3.2 | Đăng nhiều ảnh một lần                               | ✅         | Tối đa 10 ảnh, mỗi ảnh thành một bài. Test form + thử trên Chrome        |
| 3.3 | Offline: xem lại bài và ảnh đã tải, hàng đợi upload  | ✅         | Test hàng đợi + thử trên Chrome (offline → reload → có mạng thì tự gửi)  |
| 3.4 | Bình luận ngắn                                       | ✅         | Test RLS + thử trên Chrome                                               |
| 3.5 | Ngày chụp (EXIF) và địa điểm, sắp xếp theo ngày chụp | ✅         | Thử trên Chrome với ảnh có EXIF và ảnh không có                          |

## 4. Chất lượng code

| #   | Task                                         | Trạng thái | Kiểm chứng / ghi chú                                                                    |
| --- | -------------------------------------------- | ---------- | --------------------------------------------------------------------------------------- |
| 4.1 | Sửa 9 test đang fail                         | ✅         | Cập nhật test theo wheel picker; phát hiện và sửa lỗi bấm Cancel không trả lại theme cũ |
| 4.2 | CI: type check, lint, test, build            | ✅         | `.github/workflows/ci.yml`. Đã chạy qua trên GitHub                                     |
| 4.3 | Xóa code thừa                                | ✅         | Component, hook, asset và dependency không còn dùng                                     |
| 4.4 | Cập nhật README, DEPLOY, app-flow, CHANGELOG | ✅         | Thêm hướng dẫn nâng cấp ở DEPLOY.md mục 8                                               |

## Môi trường thật

Đã nâng cấp ngày 2026-12-25 theo [checklist Supabase](./supabase-upgrade-checklist.md).

- [x] So policy với repo: có một policy thừa (`delete own reaction`), migration đã xóa
- [x] Realtime: **Allow public access** đang bật
- [x] Chạy `20261225_hardening_and_memories.sql`, câu kiểm tra kết quả đều đạt
- [x] Netlify: đổi `ADMIN_PASSWORD`
- [ ] Netlify: xác nhận `ADMIN_SECRET` là giá trị mới và `VITE_SUPABASE_ADMIN_SECRET` đã bị xóa
- [x] Deploy và thử trên app thật: admin, join, realtime giữa hai máy, sửa / xóa bài, offline, dữ liệu cũ

## Chủ động không làm

- **Gửi hàng đợi khi app đã đóng:** iOS không hỗ trợ Background Sync. Bài sẽ gửi ở lần mở app tiếp theo.
- **Hash mật khẩu team:** admin đang cần xem lại mật khẩu để gửi cho nhóm. Bảng `teams` chỉ service role đọc được, và số lần thử đã bị giới hạn.
