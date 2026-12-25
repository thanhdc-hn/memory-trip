# Checklist nâng cấp Supabase

Dùng khi đưa `supabase/migrations/20261225_hardening_and_memories.sql` lên project đang chạy.
Mọi câu SQL dưới đây chạy trong **Supabase Dashboard → SQL Editor**. Câu ở bước 2, 3 và 6 chỉ đọc, không sửa dữ liệu.

> App cũ không chạy đúng với database mới và ngược lại. Bước 2–4 làm trước lúc nào cũng được; bước 5–7 làm liền một mạch.

## A. Chuẩn bị (app đang chạy không bị ảnh hưởng)

### 1. Sao lưu (bỏ qua)

Dự án chưa có người dùng nên không cần. Khi đã có dữ liệu thật, hãy sao lưu trước mỗi lần chạy migration:
gói Pro xem ở **Database → Backups**, gói Free xuất CSV từ **Table Editor**.

### 2. Kiểm tra database đủ điều kiện

- [ ] Chạy câu này. Tất cả các dòng phải có `ok = true`.

```sql
-- precheck
select 'Có đủ bảng' as muc,
       to_regclass('public.teams') is not null
           and to_regclass('public.posts') is not null
           and to_regclass('public.post_reactions') is not null
           and to_regclass('public.public_team_preview') is not null as ok
union all
select 'teams có close_at và post_limit',
       (select count(*) = 2 from information_schema.columns
        where table_schema = 'public' and table_name = 'teams'
          and column_name in ('close_at', 'post_limit'))
union all
select 'Có hàm get_storage_usage', to_regprocedure('public.get_storage_usage()') is not null
union all
select 'Có hàm realtime.send', to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null
union all
select 'Có bucket memory-images', exists (select 1 from storage.buckets where id = 'memory-images')
union all
select 'Mọi bảng trong public đã bật RLS',
       not exists (select 1 from pg_class
                   where relnamespace = 'public'::regnamespace
                     and relkind in ('r', 'p') and not relrowsecurity)
union all
select 'Ảnh cũ nằm đúng thư mục teams/{team_id}/',
       not exists (select 1 from public.posts
                   where image_path is not null
                     and image_path not like 'teams/' || team_id || '/%');
```

Nếu có dòng `false`, dừng lại và xử lý trước:

| Dòng `false`                     | Cách xử lý                                                                           |
| -------------------------------- | ------------------------------------------------------------------------------------ |
| Thiếu bảng, cột, hàm hoặc bucket | Database khác với repo. So với `20260603_schema.sql` và bổ sung phần thiếu           |
| Mọi bảng trong public đã bật RLS | Bật RLS ở **Table Editor** cho bảng bị thiếu, nếu không ai có anon key cũng đọc được |
| Ảnh cũ nằm đúng thư mục          | Ảnh ở đường dẫn khác sẽ không hiển thị sau khi nâng cấp. Cần chuyển ảnh trước        |

### 3. Tìm policy thừa

Các policy được cộng dồn: chỉ cần còn một policy cũ quá rộng là dữ liệu vẫn hở. Migration chỉ thay những policy có tên trong repo.

- [ ] Chạy câu này để liệt kê policy mà migration **không** quản lý.

```sql
-- extra-policies
select schemaname || '.' || tablename as bang,
       policyname as ten,
       cmd as lenh,
       roles as vai_tro,
       qual as dieu_kien_doc,
       with_check as dieu_kien_ghi,
       format('drop policy %I on %I.%I;', policyname, schemaname, tablename) as cau_lenh_xoa
from pg_policies
where (schemaname = 'public' or (schemaname = 'storage' and tablename = 'objects'))
  and (tablename, policyname) not in (
    ('posts', 'public read posts'),
    ('posts', 'public insert posts'),
    ('post_reactions', 'read reactions'),
    ('post_reactions', 'insert reactions'),
    ('post_reactions', 'delete reactions'),
    ('post_comments', 'read comments'),
    ('post_comments', 'insert comments'),
    ('objects', 'public read'),
    ('objects', 'public upload'),
    ('objects', 'team members can read images'),
    ('objects', 'owners can delete images'))
order by 1, 2;
```

- [ ] Lưu lại kết quả. Với từng dòng, xem policy đó có còn cần không.
- [ ] **Chưa xóa vội.** App đang chạy có thể đang dựa vào các policy này; chúng sẽ được xóa ở bước 5.

Nhiều khả năng bạn sẽ thấy policy lạ cho ảnh. App lưu ảnh ở `teams/{team_id}/...`, còn policy ảnh trong repo cũ lại so thư mục đầu tiên với team id nên không thể khớp. Nếu ảnh vẫn chạy trên bản thật, tức là ở đó có một policy khác.

### 4. Realtime

- [ ] Vào **Realtime → Settings**, kiểm tra **Allow public access** đang bật (mặc định là bật).

Kênh có tên chứa team id và tin nhắn chỉ gồm id của bài, không có nội dung.

## B. Nâng cấp (làm liền một mạch)

### 5. Chạy migration

- [ ] Code mới đã sẵn sàng để deploy, và biến môi trường Netlify đã đổi theo [DEPLOY.md mục 8](../../DEPLOY.md).
- [ ] Mở **SQL Editor → New query**, dán toàn bộ `20261225_hardening_and_memories.sql` rồi bấm **Run**.
      Nếu có cảnh báo về lệnh `drop` / `revoke`, đó là phần gỡ quyền cũ của migration.
- [ ] Nếu báo lỗi, sửa nguyên nhân rồi chạy lại cả file; file này chạy lại nhiều lần được.
- [ ] Chạy các câu `cau_lenh_xoa` của những policy thừa đã chọn ở bước 3.

### 6. Kiểm tra kết quả

- [ ] Chạy câu này. Tất cả các dòng phải có `ok = true`.

```sql
-- postcheck
select 'Client không đọc được danh sách team' as muc,
       not has_table_privilege('anon', 'public.public_team_preview', 'select') as ok
union all
select 'Client không sửa / xóa thẳng bài',
       not has_table_privilege('anon', 'public.posts', 'update')
           and not has_table_privilege('anon', 'public.posts', 'delete')
union all
select 'Client không đọc được bảng nội bộ',
       not has_table_privilege('anon', 'public.content_owners', 'select')
           and not has_table_privilege('anon', 'public.auth_attempts', 'select')
union all
select 'Hàm kiểm tra mật khẩu cũ đã bị xóa',
       to_regprocedure('public.verify_team_password(uuid,text)') is null
union all
select 'Client gọi được join_team',
       has_function_privilege('anon', 'public.join_team(text,text)', 'execute')
union all
select 'Chỉ server đếm được lượt đăng nhập admin',
       not has_function_privilege('anon', 'public.register_auth_attempt(text,text)', 'execute')
           and has_function_privilege('service_role', 'public.register_auth_attempt(text,text)', 'execute')
union all
select 'Bucket ảnh là private',
       (select not public from storage.buckets where id = 'memory-images')
union all
select 'Mọi bảng trong public đã bật RLS',
       not exists (select 1 from pg_class
                   where relnamespace = 'public'::regnamespace
                     and relkind in ('r', 'p') and not relrowsecurity)
union all
select 'Đủ trigger cho bài, tim và bình luận',
       (select count(*) = 6 from pg_trigger
        where not tgisinternal
          and tgname in ('posts_enforce_rules', 'posts_record_owner', 'posts_broadcast',
                         'comments_record_owner', 'comments_broadcast', 'reactions_broadcast'));
```

- [ ] Chạy lại câu ở bước 3. Chỉ được còn những policy bạn chủ động giữ.

### 7. Deploy app và thử thật

- [ ] Deploy app mới lên Netlify ngay.
- [ ] Vào trang admin, tạo một team thử có mật khẩu.
- [ ] Điện thoại A: nhập sai mật khẩu thì báo lỗi, nhập đúng thì vào được.
- [ ] Điện thoại A và B cùng vào team. A đăng ảnh, thả tim, bình luận: B thấy ngay, không cần tải lại.
- [ ] A sửa rồi xóa bài của mình. B không có nút sửa / xóa trên bài của A.
- [ ] Mở một team cũ: bài và ảnh cũ vẫn hiển thị.
- [ ] Xóa team thử.

## Khi có lỗi

| Hiện tượng                        | Kiểm tra                                                                    |
| --------------------------------- | --------------------------------------------------------------------------- |
| Không join được team nào          | Migration chưa chạy xong, hoặc máy còn mở app bản cũ: đóng hẳn rồi mở lại   |
| Báo thử quá nhiều lần             | Chờ 10 phút, hoặc chạy `delete from public.auth_attempts where id > 0;`     |
| Bài mới chỉ hiện sau khi tải lại  | **Allow public access** ở bước 4                                            |
| Đăng chữ được nhưng ảnh thì không | Policy `public upload` trên `storage.objects`; team đã đóng hoặc đủ số bài  |
| Ảnh cũ không hiện                 | Dòng cuối của câu kiểm tra ở bước 2                                         |
| Đăng nhập admin luôn báo lỗi      | `ADMIN_SECRET`, `ADMIN_PASSWORD` trên Netlify, và đã deploy lại sau khi đổi |
