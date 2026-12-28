---
title: "Setup Checklist — Khởi Tạo Tài Khoản & Môi Trường Từ Con Số 0"
status: todo
---

# Setup Checklist — Hướng Dẫn Khởi Tạo Từ Con Số 0 (Web · Backend · Android · iOS)

Tài liệu này liệt kê chính xác các tài khoản, khóa API và bước cấu hình cần tạo mới trước khi chạy **Phase 1** (Web + Auth + Strava Sync) và **Phase 5** (phát hành Android & iOS từ máy Windows).

---

## Phần A — Cần Thiết Ngay Cho Phase 1 (Miễn Phí 100%)

### 1. Supabase (Database + Auth + Storage)
1. Đăng ký tài khoản tại [supabase.com](https://supabase.com) → bấm **New Project** (chọn Region gần Việt Nam: **Singapore `ap-southeast-1`**).
2. Lưu lại **Database Password** và vào **Project Settings → API** lấy 3 giá trị:
   - `VITE_SUPABASE_URL` (Project URL)
   - `VITE_SUPABASE_ANON_KEY` (`anon` public key)
   - `SUPABASE_SERVICE_ROLE_KEY` (`service_role` secret key — **chỉ dùng ở server, tuyệt đối không gắn tiền tố `VITE_`**).
3. Vào **SQL Editor** → dán toàn bộ file [`supabase/migrations/001_init.sql`](../../supabase/migrations/001_init.sql) → **Run** (tạo 5 bảng + RLS + trigger tạo profile).
4. Vào **Authentication → URL Configuration**:
   - **Site URL:** `https://runrecap.site/app/`
   - **Redirect URLs** (thêm tất cả):
     - `http://localhost:5173/app/` và `http://localhost:3000/app/` (dev)
     - `https://runrecap.site/app/`
     - `runrecap://auth/callback` (Android & iOS)
5. Vào **Authentication → Email Templates → Magic Link**: thêm dòng `Mã đăng nhập: {{ .Token }}` để người dùng app điện thoại nhập mã 6 số (link trong email mở trình duyệt, không mở app).
6. Vào **Authentication → Providers**:
   - Bật **Email** (bật OTP / Magic Link hoặc Email + Password).
   - Bật **Google** (điền Client ID & Client Secret tạo ở Bước 2 bên dưới).
   - *(Đến Phase 5)* Bật **Apple** (Sign in with Apple).

### 2. Google Cloud Console (Đăng nhập bằng Google)
1. Vào [console.cloud.google.com](https://console.cloud.google.com) → tạo Project mới tên `RunRecap`.
2. Vào **APIs & Services → OAuth consent screen**:
   - Chọn **External**, điền App name `RunRecap`, User support email, Logo, Authorized domains: `runrecap.site` và `<project-ref>.supabase.co`.
   - Scope cơ bản: `email`, `profile`, `openid`.
3. Vào **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - **Application type:** `Web application`.
   - **Authorized JavaScript origins:** `https://runrecap.site`, `http://localhost:5173`.
   - **Authorized redirect URIs:** `https://<project-ref>.supabase.co/auth/v1/callback`.
4. Copy **Client ID** và **Client Secret** dán vào **Supabase → Authentication → Providers → Google**.

### 3. Strava Developer Portal (Đăng nhập & Đồng bộ Strava)
1. Đăng nhập tài khoản Strava cá nhân → truy cập [strava.com/settings/api](https://www.strava.com/settings/api).
2. Tạo ứng dụng mới:
   - **Application Name:** `RunRecap`
   - **Category:** `Visualizer` (hoặc `Social`)
   - **Website:** `https://runrecap.site`
   - **Authorization Callback Domain:** `runrecap.site` *(callback thực tế: `https://runrecap.site/api/strava/callback`; khi dev local bằng `vercel dev` tạm đổi thành `localhost`, hoặc tạo 1 app Strava riêng cho dev)*.
3. Lưu lại:
   - `STRAVA_CLIENT_ID`
   - `STRAVA_CLIENT_SECRET`
4. Tự sinh 2 chuỗi bí mật ngẫu nhiên bằng `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`:
   - `STRAVA_WEBHOOK_VERIFY_TOKEN` (dùng khi đăng ký Strava Push Subscription).
   - `TOKEN_ENCRYPTION_KEY` (đúng 64 ký tự hex = 32 bytes; mã hóa token Strava bằng AES-256-GCM và ký OAuth state).
5. Sau khi deploy lên Vercel, đăng ký webhook (1 lần):
   ```bash
   npm run strava:webhook -- create https://runrecap.site/api/strava/webhook
   npm run strava:webhook -- list
   ```
6. **Checklist nộp hồ sơ xin nâng hạn mức Strava Production API** (nộp ngay cuối Phase 1 khi Web v2 đã chạy live):
   - Trang web `runrecap.site` hoạt động công khai, có trang [privacy.html](../../privacy.html) cập nhật rõ chính sách lưu & xóa dữ liệu Strava.
   - Sử dụng đúng nút **"Connect with Strava"** và nhãn **"Powered by Strava"** theo Strava Brand Guidelines (code hiện dùng nút CSS tương tự trong `src/components/StravaButton.tsx` — thay bằng ảnh chính thức tải từ developers.strava.com/guidelines trước khi nộp).
   - Có nút **"Ngắt kết nối Strava"** trong Cài đặt và xử lý webhook `deauthorize` / `delete`.
   - Quay sẵn 1 video/ảnh chụp màn hình luồng kết nối & hiển thị thẻ cá nhân để gửi form Strava Developer Program.

### 4. Vercel (Hosting Web + Serverless API Routes)
1. Kết nối repo GitHub với Vercel (nếu chưa có).
2. Vào **Project Settings → Environment Variables**, thêm toàn bộ biến môi trường từ mẫu `.env.example` bên dưới cho cả `Production` và `Preview`.

---

## Phần B — Cần Thiết Cho Phase 5 (Phát Hành Android & iOS)

### 5. Android — Google Play Console & Môi Trường Windows
- **Chi phí:** **$25 USD (trả 1 lần duy nhất)** tại [play.google.com/console](https://play.google.com/console).
- **Cài đặt trên máy Windows:**
  1. Cài **Android Studio** (kèm Android SDK 34/35 & Android Emulator để test trực tiếp).
  2. Cài **JDK 17** (hoặc dùng JBR đi kèm Android Studio).
  3. Tạo **Upload Keystore** (`.jks`) để ký file `.aab` (lưu backup cẩn thận, không commit lên Git).
- **Chuẩn bị hồ sơ Google Play:**
  - Package ID cố định: `com.runrecap.app`.
  - Khai báo **Data Safety** (Auth, Fitness/Location data) và **Health Connect Declaration** (giải thích chỉ đọc bài tập/GPS để tạo ảnh/video cá nhân).
  - Lưu ý với tài khoản Google Play cá nhân mới tạo: Google yêu cầu **Closed Testing tối thiểu 12 tester trong 14 ngày liên tục** trước khi cho phép phát hành Production.

### 6. iOS — Apple Developer Program & Quy Trình Build Từ Máy Windows
- **Chi phí:** **$99 USD/năm** tại [developer.apple.com](https://developer.apple.com) (Bundle ID cố định: `com.runrecap.app`).
- **Capabilities cần bật trong Apple Developer Portal (Identifiers → `com.runrecap.app`):**
  - `Sign in with Apple` (**bắt buộc** theo Guideline 4.8 vì app có Google/Strava login).
  - `HealthKit` (đọc workout & GPS route).
  - `Push Notifications` (APNs).
  - `Associated Domains` (`applinks:runrecap.site` cho Universal Links).
- **Cách build & đẩy iOS lên TestFlight / App Store từ máy Windows (không cần mua Mac ngay):**
  - **Phương án 1 (Khuyên dùng — Miễn phí / chi phí rất thấp):** Dùng **GitHub Actions runner `macos-latest`** kết hợp **Fastlane Match** + **App Store Connect API Key (`.p8`)**. Mỗi khi tạo tag `v1.0.x`, GitHub Actions tự chạy `npm run build` → `npx cap sync ios` → `fastlane beta` đẩy thẳng lên TestFlight để bạn cài test trên iPhone thật.
  - **Phương án 2 (Nhanh, ít cấu hình):** Dùng **Codemagic** (có gói miễn phí 500 phút build macOS/tháng cho dự án cá nhân).
  - *Ghi chú:* 95% giao diện & tính năng sẽ được phát triển và test hàng ngày trên Windows (trình duyệt + iOS Safari thật truy cập qua HTTPS tunnel/Vercel Preview + Android Emulator).

### 7. RevenueCat (Quản lý In-App Purchase Android & iOS — Phase 5)
- Đăng ký miễn phí tại [revenuecat.com](https://www.revenuecat.com) (miễn phí tới mốc doanh thu $2,500 MTR).
- Kết nối App Store Connect & Google Play Console vào 1 project RevenueCat duy nhất, cấu hình Webhook bắn về Supabase để đồng bộ quyền `RunRecap Pro` giữa iOS, Android và Web.

---

## Phần C — Biến Môi Trường & Chạy Thử

File mẫu đầy đủ (có chú thích) nằm ở [`.env.example`](../../.env.example). Copy thành `.env.local` khi chạy máy, và khai báo y hệt trong **Vercel → Settings → Environment Variables**.

| Biến | Lấy từ | Ghi chú |
| --- | --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Supabase → Project Settings → API | Public, đóng gói vào web & app |
| `VITE_SITE_URL` | `https://runrecap.site` | App Android/iOS gọi API ở địa chỉ này |
| `VITE_APPLE_SIGNIN` | `true` khi đã bật Apple trên Supabase | Bắt buộc trước khi lên App Store |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase → API | **Chỉ server**, không gắn `VITE_` |
| `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET` | strava.com/settings/api | **Chỉ server** |
| `STRAVA_WEBHOOK_VERIFY_TOKEN`, `TOKEN_ENCRYPTION_KEY` | Tự sinh (xem mục 3) | **Chỉ server** |
| `SITE_URL`, `ALLOWED_ORIGINS` | `https://runrecap.site` | CORS cho app native |

**Chạy thử trên máy:**
```bash
npm install
npm run dev            # chỉ giao diện: http://localhost:5173/app/ (chế độ khách nếu chưa có key)
npx vercel dev         # giao diện + /api (đăng nhập, Strava): http://localhost:3000/app/
npm test               # unit test lõi (polyline, chống trùng, đọc file GPX)
npm run build          # bản production vào dist/ (web cũ ở /, app mới ở /app/)
```
