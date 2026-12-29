# Plan: Nhóm trưởng và mật khẩu do nhóm tự đặt

Trạng thái: chờ duyệt. Branch: `feature/team-leader-password`.

## 1. Specs đã chốt

| Chủ đề                   | Quyết định                                                                                       |
| ------------------------ | ------------------------------------------------------------------------------------------------ |
| Tạo nhóm                 | Admin chỉ nhập tên, mã mời, giới hạn bài. Không còn ô mật khẩu.                                  |
| Người đầu tiên join      | Đặt mật khẩu ngay ở màn join, để trống là không có mật khẩu. Tự động thành nhóm trưởng.          |
| Quyền nhóm trưởng        | Xóa post của mọi người. Không sửa post. Từ `20261230_comment_limits.sql`: xóa được cả bình luận. |
| Đổi mật khẩu             | Nhóm trưởng tự đổi bất cứ lúc nào trong menu.                                                    |
| Admin                    | Chỉ còn nút reset mật khẩu, có popup confirm.                                                    |
| Sau khi reset            | Nhóm trưởng thấy modal đặt mật khẩu khi mở app. Để trống thì hiện popup cảnh báo.                |
| Trong lúc chờ đặt lại    | Người mới tạm thời không vào được. Người đã ở trong nhóm dùng bình thường.                       |
| Nhóm trưởng rời nhóm     | Chọn người nhận quyền trong popup, có gợi ý sẵn một người.                                       |
| Mất máy, đổi trình duyệt | Nhóm trưởng chuyển quyền bất cứ lúc nào trong menu. Mất hẳn thì admin chỉ định từ danh sách.     |
| Lưu mật khẩu             | Mã hóa một chiều (bcrypt). Không ai xem lại được, kể cả admin.                                   |
| Người đang ở trong nhóm  | Đổi hoặc reset mật khẩu không đẩy ai ra, chỉ áp dụng cho người vào sau.                          |
| Hiển thị                 | Mọi người thấy 👑 và tên nhóm trưởng ở đầu timeline. Danh sách thành viên chỉ nhóm trưởng thấy.  |

## 2. Các điểm tôi tự chọn, cần bạn xem lại

1. **Modal sau reset không đóng được**, phải lưu mới dùng tiếp, vì người mới đang bị chặn. Không hiện nếu chuyến đi đã đóng.
2. **Popup cảnh báo khi để trống** dùng cho cả ba chỗ: join lần đầu, sau reset, tự đổi.
3. **Mật khẩu dài 4–50 ký tự**, bỏ khoảng trắng hai đầu. Có nút hiện/ẩn, không bắt nhập lại lần hai.
4. **Gợi ý người nhận quyền**: người vào nhóm sớm nhất trong số đã mở app 7 ngày gần đây. Không có ai thì lấy người mở app gần nhất.
5. **Người cuối cùng rời nhóm**: mật khẩu giữ nguyên. Người tiếp theo vào đúng mật khẩu sẽ thành nhóm trưởng.
6. **Nhóm có sẵn trước khi deploy**: giữ mật khẩu cũ (được mã hóa lại). Ai mở app hoặc join đầu tiên sau deploy sẽ thành nhóm trưởng.
7. **Vào lại trên cùng trình duyệt mà chưa bấm rời nhóm** (ví dụ vừa sang nhóm khác) thì không hỏi mật khẩu và giữ nguyên quyền.
8. **Hai người cùng join lần đầu**: ai gửi trước thành nhóm trưởng. Người sau được báo nhóm vừa có trưởng và thấy lại màn join bình thường.
9. **Người vừa nhận quyền** thấy thông báo một lần khi mở app.
10. **Nhóm trưởng rời nhóm cần có mạng**, để không bỏ lại nhóm không có trưởng. Thành viên thường vẫn rời được khi offline.
11. **Khóa nhóm chỉ chặn đăng bài mới và người mới vào.** Sửa, xóa, bình luận, đổi mật khẩu, chuyển quyền vẫn dùng được;
    người đã ở trong nhóm vẫn vào lại được. **Chuyến đi đã đóng** (qua ngày `close_at`) thì chỉ còn xem, nhóm trưởng cũng không xóa được post.
12. **Menu ⋮ chỉ thêm một mục "Quản lý nhóm 👑"**, mở ra modal có đổi mật khẩu và chuyển quyền. Thêm hai mục riêng thì menu
    dài 7 dòng, thẻ hướng dẫn dễ che mất mục "Rời nhóm" trên điện thoại màn hình thấp. Mục này ẩn khi chuyến đi đã đóng.

## 3. Trạng thái của một nhóm

Hai thông tin quyết định màn join: nhóm có đang chờ đặt mật khẩu không, và đã có nhóm trưởng chưa.

| Chờ đặt mật khẩu | Có trưởng | Ý nghĩa                | Người mới mở link thấy                                 |
| ---------------- | --------- | ---------------------- | ------------------------------------------------------ |
| Có               | Chưa      | Nhóm mới tạo           | Màn "bạn là người đầu tiên", ô tạo mật khẩu            |
| Có               | Có        | Admin vừa reset        | "Đang chờ nhóm trưởng đặt lại mật khẩu", chưa vào được |
| Không            | Có        | Bình thường            | Ô nhập mật khẩu, hoặc vào thẳng nếu không có mật khẩu  |
| Không            | Chưa      | Nhóm cũ, hoặc đã trống | Như bình thường, vào được thì thành nhóm trưởng        |

Reset một nhóm chưa có trưởng sẽ đưa nhóm về dòng đầu: ai có link cũng có thể thành người đầu tiên và xem được
post cũ. Popup confirm của admin phải nói rõ trường hợp này.

## 4. Database

File mới `supabase/migrations/<ngày chạy>_team_leader.sql`, chạy lại nhiều lần không lỗi.

**Bảng**

- `teams`: thêm `password_hash text`, `password_pending boolean not null default true`. Nhóm có sẵn đặt `false`.
  Mã hóa `invite_password` sang `password_hash` rồi bỏ cột cũ. Bỏ view `public_team_preview` vì không còn ai dùng.
- `team_members`: `id`, `team_id`, `device_hash`, `nickname`, `is_leader`, `joined_at`, `last_seen_at`.
  Unique `(team_id, device_hash)`. Unique một phần `(team_id) where is_leader` để mỗi nhóm có tối đa một trưởng.
  Client không đọc trực tiếp được bảng này.

**Hàm sửa**

- `find_team_by_invite_code`: thêm `join_mode` = `create | waiting | password | open | member`.
- `join_team(code, password, nickname, create)`: khóa dòng `teams` rồi mới quyết định, nên hai người không thể cùng
  thành nhóm trưởng. Thêm trạng thái trả về `setup_required`, `already_set_up`, `password_pending`.
- `get_current_team(nickname)`: ghi nhận thành viên và `last_seen_at` (tối đa một lần mỗi giờ), nhận quyền nếu nhóm chưa
  có trưởng. Trả thêm `is_leader`, `leader_name`, `password_pending`.
- `delete_post`, `can_delete_image`: cho phép tác giả **hoặc** nhóm trưởng. `update_post` và `delete_comment` giữ nguyên.

**Hàm mới**

- Nhóm trưởng: `set_team_password`, `get_team_members`, `transfer_leadership`.
- Mọi thành viên: `leave_team(successor)`. Nếu người được chọn vừa rời nhóm, server tự chọn theo quy tắc gợi ý.
- Chỉ service role: `assign_team_leader`.

Tham số mới đều có giá trị mặc định, nên bản app cũ còn nằm trong cache của điện thoại vẫn gọi được.

## 5. Các bước làm

### Bước 1: Database và test

Migration ở mục 4, thêm test vào `supabase/tests/rls.test.ts`:

- người đầu tiên thành trưởng, người thứ hai không chiếm được quyền
- cả bốn trạng thái ở mục 3, mật khẩu cũ vẫn dùng được sau khi mã hóa
- trưởng xóa được post và ảnh của người khác, không sửa được, không xóa được bình luận
- thành viên thường không gọi được hàm của trưởng, không đọc được hash và danh sách thành viên
- chuyển quyền, rời nhóm, người cuối cùng rời nhóm

### Bước 2: Màn join

`views/join`, `use-public-team`, `PasswordInput`: hiển thị theo `join_mode`, popup cảnh báo khi để trống, xử lý trường
hợp có người vừa tạo trước.

### Bước 3: Modal đặt mật khẩu

Một modal dùng cho hai chỗ: bắt buộc sau reset, và nút "Đổi mật khẩu" trong "Quản lý nhóm". Xếp trước cảnh báo đóng chuyến
đi và lời mời xem hướng dẫn. Nếu hướng dẫn đang chạy hoặc đang soạn bài thì chờ xong mới hiện.

### Bước 4: Quyền xóa post và hiển thị nhóm trưởng

`post-footer`, `post-actions`: trên post của người khác, nhóm trưởng chỉ thấy nút xóa, và popup ghi rõ xóa post của ai.
Thêm 👑 tên nhóm trưởng vào `TimelineHeader` và thông báo cho người vừa nhận quyền.

### Bước 5: Quản lý nhóm, chuyển quyền và rời nhóm

Mục "Quản lý nhóm 👑" trong menu, phần chuyển quyền trong đó, và phần chọn người trong `QuitTeamDialog`. Tách `leaveTeam`
thành hai phần: báo server, và xóa dữ liệu trên máy. Trường hợp nhóm đã bị xóa chỉ cần phần sau.

### Bước 6: Hướng dẫn sử dụng (tutorial)

- `tutorial-steps.ts`: thêm tùy chọn `isLeader` và bước `menuManage`, trỏ vào mục "Quản lý nhóm 👑", đứng trước
  `menuTutorial`. Chỉ hiện với nhóm trưởng khi chuyến đi còn mở. Nội dung: đổi mật khẩu, chuyển quyền, xóa được post của mọi
  người bằng nút ⋯.
- Bước `share`: thêm ý "nếu nhóm có mật khẩu, nhớ gửi kèm", vì link và mã QR không chứa mật khẩu.
- Bước `menuQuit`: thêm ý "và mật khẩu nếu nhóm có đặt". Hiện chỉ nói cần mã nhóm hoặc link mời.
- `views/timeline`: `ready` phải chờ thêm modal đặt mật khẩu và thông báo nhận quyền.
- Người nhận quyền sau này thường đã xem hướng dẫn rồi và sẽ không được mời lại. Vì vậy thông báo nhận quyền phải tự nêu đủ
  các quyền và chỉ chỗ mục "Quản lý nhóm".
- Test: thứ tự các bước cho nhóm trưởng và thành viên, lời mời không hiện khi modal mật khẩu đang mở. Xem thử ở khung
  375×553 (iPhone SE mở bằng Safari) để chắc thẻ hướng dẫn không che mục đang trỏ.
- Hướng dẫn trang xuất PDF không đổi.

### Bước 7: Trang admin

- Bỏ ô mật khẩu ở form tạo và form sửa. Form tạo nhắc gửi link cho người tổ chức trước tiên.
- Trang chi tiết: trạng thái mật khẩu, tên nhóm trưởng, nút "Reset password" và "Change leader", đều có confirm.
- Function mới: `admin-teams-reset-password`, `admin-teams-members`, `admin-teams-set-leader`.
- Các function trả về nhóm chỉ chọn đúng cột cần dùng, không gửi `password_hash` xuống trình duyệt.

### Bước 8: Nội dung và tài liệu

- Ba ngôn ngữ (vi, en, ja) cho toàn bộ text mới.
- `contact.json`: bỏ câu "mật khẩu nhóm chỉ được gửi một lần", thay bằng cách nhóm tự đặt mật khẩu.
- `privacy.json` và `UPDATED_AT`: nội dung ở mục 8.
- `app-flow.md`, `docs/README.md`, `.junie/rules.md`, `CHANGELOG.md`.

### Bước 9: Nâng nút "Chia sẻ" lên khỏi footer

- `upload-fab-button.tsx`: đang cách đáy 32px nên đè lên footer cao khoảng 70px. Đổi `bottom-8` thành khoảng `bottom-20`
  (80px). Khoảng trống cuối timeline vẫn đủ để nút không che bài cuối.
- `ScrollToTopButton.tsx`: trên máy tính, nút cuộn lên đang đè lên nút cài đặt và link "Quyền riêng tư". Nâng lên cùng lúc.
- Xem lại ở cuối trang, cả điện thoại lẫn máy tính, và khi footer xuống hai dòng.

### Bước 10: Kiểm tra

`pnpm typecheck`, `lint`, `test`, `build`, `build:admin`, rồi chạy thử trên trình duyệt với hai người dùng.

## 6. Thứ tự deploy

1. Kiểm tra pgcrypto trên Supabase nằm ở schema `extensions`:
   `select extnamespace::regnamespace from pg_extension where extname = 'pgcrypto';`
2. Chạy migration.
3. Merge vào `develop`, trang public tự deploy.
4. Chạy `pnpm deploy:admin`.

Giữa bước 2 và 4, trang admin cũ không tạo hoặc sửa nhóm được. Nên làm liền một mạch.

## 7. Giới hạn đã biết

- **Người đầu tiên mở link là nhóm trưởng**, kể cả khi không phải người tổ chức. Admin cần gửi link cho người tổ chức
  trước. Lỡ nhầm thì dùng "Change leader".
- **Đổi mật khẩu không đuổi được người lạ đã vào nhóm.** Muốn mời từng người ra phải viết lại phần kiểm tra truy cập của
  post, ảnh, tim và bình luận. Để thành việc riêng nếu cần.
- **Một người dùng hai trình duyệt** sẽ xuất hiện hai lần trong danh sách. Danh sách hiện ngày vào và lần mở app gần nhất
  để phân biệt.

## 8. Nội dung mới cho trang quyền riêng tư

Bản tiếng Việt để duyệt câu chữ. Bản tiếng Anh và tiếng Nhật viết theo bản này.

**Mục mới "Những gì không nên đăng"**, đặt ngay sau "Tóm tắt" để dễ thấy:

- "Đừng đăng ảnh nhạy cảm hoặc ảnh 18+, kể cả khi nhóm chỉ có người quen. Ai trong nhóm cũng xem và tải ảnh về được, và app
  không thu hồi được ảnh đã tải."
- "Không ứng dụng nào an toàn tuyệt đối. Nếu một tấm ảnh bị lộ sẽ gây hại cho bạn hoặc người khác, tốt nhất là đừng đăng."
- "Cũng đừng đăng ảnh giấy tờ tùy thân, thẻ ngân hàng hay mật khẩu."

**App lưu những gì**

- Sửa câu về chuỗi mã hóa: "Một chuỗi được mã hóa từ mã bí mật trên máy bạn, để nhận ra bài, bình luận của bạn và nhận ra
  bạn trong nhóm."
- Thêm: "Danh sách thành viên: biệt danh, ngày vào nhóm, lần mở app gần nhất và ai là nhóm trưởng."
- Thêm: "Mật khẩu nhóm ở dạng mã hóa một chiều, không ai đọc lại được."

**Ai xem được**

- Thêm: "Cả nhóm thấy tên nhóm trưởng. Nhóm trưởng và người vận hành xem được danh sách thành viên."
- Sửa câu về người vận hành: "Người vận hành Memory Trip có quyền kỹ thuật để truy cập dữ liệu, nhưng không đọc được mật khẩu
  nhóm. Dù vậy, đừng đặt mật khẩu trùng với mật khẩu bạn dùng ở nơi khác."

**Lưu bao lâu và cách xóa**

- Thêm: "Khi chuyến đi còn mở, nhóm trưởng xóa được bài của mọi người trong nhóm, nhưng không sửa được."
- Sửa câu về đổi máy: thêm cách nhờ nhóm trưởng xóa bài giúp, bên cạnh cách liên hệ.
- Sửa câu về rời nhóm: "Khi bạn rời nhóm lúc có mạng, app xóa bạn khỏi danh sách thành viên. Những bài bạn đã đăng vẫn còn."

**Ảnh có người khác**

- Sửa: "hãy nhờ người đăng hoặc nhóm trưởng xóa, hoặc liên hệ với chúng tôi."
