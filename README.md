# Memory Trip

Memory Trip là một ứng dụng web (PWA) giúp lưu giữ những kỷ niệm đáng nhớ trong mỗi chuyến đi. Dự án được xây dựng với
mục tiêu tối ưu cho thiết bị di động (Mobile First) và cung cấp trải nghiệm mượt mà như ứng dụng bản địa.

## 🛠 Công nghệ sử dụng

- **Frontend Framework**: [React 19](https://react.dev/)
- **Build Tool**: [Vite 8](https://vitejs.dev/)
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com/) (Sử dụng `@tailwindcss/vite` plugin)
- **Routing**: [React Router Dom v7](https://reactrouter.com/) (Object-based routing)
- **State Management**:
  - Server State: [TanStack Query v5](https://tanstack.com/query/latest) (React Query)
  - Client State: [Zustand](https://docs.pmnd.rs/zustand/getting-started/introduction)
- **Backend Service**: [Supabase](https://supabase.com/)
- **PWA**: `vite-plugin-pwa`
- **Chất lượng mã nguồn**: ESLint, Prettier, Husky

## 📂 Cấu trúc thư mục

```text
src/
├── assets/             # Tài nguyên tĩnh (hình ảnh, fonts, v.v.)
├── components/         # Các component dùng chung
│   ├── ui/             # Các component UI (Toast, Dialog, v.v. - shadcn style)
│   ├── error-boundary.tsx
│   └── loading.tsx
├── hoc/                # Higher-Order Components
├── hooks/              # Custom React Hooks (use-toast, v.v.)
├── layouts/            # Các layout bao quanh trang (main-layout, v.v.)
├── lib/                # Cấu hình các thư viện bên thứ ba (supabase.ts)
├── routes/             # Cấu hình hệ thống định tuyến (index.tsx)
├── services/           # Các hàm gọi API hoặc logic nghiệp vụ
├── store/              # Quản lý state toàn cục với Zustand
├── utils/              # Các hàm tiện ích (storage.ts)
├── views/              # Các thành phần giao diện theo trang (home, about, not-found)
├── app.tsx             # Component gốc của ứng dụng
├── main.tsx            # Điểm khởi đầu của ứng dụng (Entry point)
└── style.css           # Cấu hình style toàn cục và Tailwind v4 theme

admin/                  # Site quản trị, build và deploy riêng
├── src/                # Giao diện admin, dùng lại component trong src/ ở trên
├── netlify/            # Netlify Functions của admin
└── netlify.toml        # Cấu hình deploy
```

## 🚀 Bắt đầu dự án

### Cài đặt

Sử dụng `pnpm` để quản lý các gói phụ thuộc:

```bash
pnpm install
```

### Biến môi trường

Tạo file `.env` dựa trên mẫu từ `.env.example`:

```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Các biến của site admin nằm trong `.env.example` và [DEPLOY.md](./DEPLOY.md).

### Chạy chế độ phát triển

```bash
pnpm dev
```

Site admin cần Netlify CLI để chạy kèm functions, mở tại `http://localhost:8888`:

```bash
pnpm dev:admin
```

### Kiểm tra trước khi tạo PR

```bash
pnpm typecheck && pnpm lint && pnpm test
```

CI (`.github/workflows/ci.yml`) chạy các bước này, `pnpm build` và `pnpm build:admin`. Test RLS trong `supabase/tests` chạy migration trên
PGlite nên không cần Docker hay project Supabase.

### Xây dựng sản phẩm

```bash
pnpm build        # app công khai -> dist/
pnpm build:admin  # site admin -> admin/dist/
```

Site admin đã tắt auto build trên Netlify, deploy bằng CLI (cần `netlify login` trước):

```bash
pnpm deploy:admin          # build và đưa lên production
pnpm deploy:admin --draft  # chỉ tạo link xem thử
```

Nếu không đứng ở nhánh `develop`, lệnh sẽ cảnh báo và hỏi trước khi tiếp tục.

## 📝 Ghi chú cho lập trình viên

### 1. Path Alias

Dự án sử dụng `@/*` làm alias cho thư mục `src/`, và `@admin/*` cho `admin/src/` (chỉ dùng trong site admin).
Ví dụ: `import Button from '@/components/button';`

### 2. Định tuyến (Routing)

- Hệ thống định tuyến được quản lý dưới dạng object tại `src/routes/index.tsx`.
- Sử dụng `lazy` loading cho các trang để tối ưu hiệu năng.
- Sử dụng HOC `with-suspense` để tự động bọc component bằng `Suspense` và `loading` fallback.

### 3. Tiện ích Storage

Sử dụng `src/utils/storage.ts` để thao tác với `localStorage` một cách an toàn và có hỗ trợ kiểu dữ liệu (TypeScript).
Hàm `clear` có hỗ trợ tùy chọn `keep` để giữ lại các key cần thiết.

### 4. Giao diện Mobile First

- Ứng dụng được thiết kế ưu tiên cho di động.
- Trên Desktop, nội dung được giới hạn ở chiều rộng tối đa của máy tính bảng (768px) và căn giữa màn hình.

### 5. Định dạng mã nguồn

- Dự án áp dụng nguyên tắc đặt tên file và thư mục sử dụng kebab-case (ví dụ: `name-abc`, `main-layout.tsx`).
- Dự án có cấu hình tự động sắp xếp (sort) imports thông qua Prettier plugin.
- Các class Tailwind CSS cũng được tự động sắp xếp lại theo chuẩn.
- Husky sẽ chạy `lint` và `format` trước mỗi lần commit.

### 6. Tài liệu phát triển (Developer Documentation)

Để hiểu sâu hơn về kiến trúc, hệ thống Theme, hiệu ứng Ambient và logic của Radial Wheel Picker, vui lòng tham khảo:

- **[Developer Documentation](./docs/README.md)**

### 7. Các quy tắc phát triển tốt nhất (React Best Practices)

- Sử dụng named imports cho React (ví dụ: `import { useState, useEffect } from 'react'`) thay vì `React.useState`.
- Sử dụng `src/utils/storage.ts` cho tất cả các thao tác với `localStorage`.
- Tránh sử dụng các thẻ tiêu đề như `h1`, `h2`, v.v. Ưu tiên sử dụng `div`, `span`, hoặc `p` với định dạng CSS phù hợp
  để đảm bảo tính linh hoạt và phong cách thiết kế của ứng dụng.
- App công khai không được import code từ `admin/`.

### 8. Cấu trúc Database & Bảo mật (Supabase & Netlify Functions)

Dự án sử dụng kiến trúc bảo mật nhiều lớp:

- **`teams`**: Thông tin nhóm. Chỉ service role đọc được; client dùng các hàm RPC.
- **`posts`**, **`post_reactions`**, **`post_comments`**: Bài viết, tim và bình luận.
- **`content_owners`**: Hash của thiết bị đã tạo bài/bình luận, client không đọc được.
- **`team_members`**: Thành viên và nhóm trưởng của từng nhóm. Client không đọc trực tiếp được.
- **`auth_attempts`**: Đếm số lần thử mật khẩu.

**Quy tắc bảo mật:**

1. **Client**: Người dùng join qua RPC `join_team` để nhận team id. Id này là khóa truy cập, được gửi trong header
   `x-team-id` và RLS dùng nó để giới hạn bài, tim, bình luận và ảnh trong đúng team.
2. **Sửa/xóa nội dung của mình**: Dùng header `x-device-token`, tạo ngẫu nhiên trên từng máy. Xóa dữ liệu trình duyệt là
   mất quyền sửa các bài cũ.
3. **Admin (Teams CRUD)**: **Không** gọi trực tiếp Supabase từ frontend mà dùng **Netlify Functions**
   (`admin/netlify/functions/admin-*`) với `SUPABASE_SERVICE_ROLE_KEY` chỉ có ở server của site admin. Mỗi request gửi token phiên trong
   header `x-admin-auth`.

### 9. Netlify Functions (Backend Layer)

Các API quản trị được đặt tại `admin/netlify/functions/`:

- `admin-login`: Kiểm tra mật khẩu, trả về token phiên có hạn 1 giờ.
- `admin-teams-list`: Lấy danh sách team.
- `admin-teams-create`: Tạo team mới.
- `admin-teams-update`: Cập nhật thông tin/trạng thái khóa team.
- `admin-teams-delete`: Xóa team.
- `admin-teams-clear-data`: Xóa toàn bộ bài và ảnh của team.
- `admin-teams-reset-password`: Xóa mật khẩu để nhóm trưởng đặt lại.
- `admin-teams-members`: Lấy danh sách thành viên.
- `admin-teams-set-leader`: Chỉ định nhóm trưởng.
- `admin-storage`: Xem dung lượng ảnh đã dùng.

Sử dụng `admin/src/services/team.service.ts` để gọi các API này từ giao diện.

## 📱 PWA (Progressive Web App)

Dự án đã tích hợp Service Worker để hỗ trợ cài đặt ứng dụng và chạy offline (cấu hình trong `vite.config.ts`):

- Bài và ảnh đã xem được lưu trên máy, mở lại được khi mất mạng.
- Bài đăng lúc mất mạng nằm trong hàng đợi (`src/features/outbox`) và tự gửi khi có mạng, miễn là app đang mở.
- Có mạng thì app luôn mở bản mới nhất. Bản lưu trên máy chỉ dùng khi mất mạng hoặc mạng quá chậm (trên 3 giây), gồm trang chủ, timeline và các màn hình đã mở.
- Tab đang mở tự kiểm tra bản mới mỗi phút (`src/lib/app-version.ts`). Bản cập nhật chỉ được áp dụng khi không có việc dở dang như soạn bài hoặc xuất album (`src/lib/app-update.ts`).
