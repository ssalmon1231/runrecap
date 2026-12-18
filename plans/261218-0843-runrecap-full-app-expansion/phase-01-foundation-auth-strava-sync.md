---
title: "Phase 1: Foundation, Auth (Strava/Google/Email), Strava Sync & PWA"
status: in-review
effort: "2w"
---

# Phase 1: Nền Tảng App v2, Đăng Nhập (Strava / Google / Email), Đồng Bộ Strava & PWA

## Implementation Status (2026-12-18)

Đã code xong, typecheck + build + unit test + smoke test trình duyệt đều qua. Còn lại là việc của bạn: tạo tài khoản/khóa theo [setup-checklist.md](./setup-checklist.md) rồi test đăng nhập & Strava thật.

**Khác với bản kế hoạch (có chủ đích):**
- **Không di chuyển luõng code cũ vào `src/core/`.** Các module lõi (`parse.js`, `stats.js`, `cards.js`, `story.js`, `video.js`…) giữ nguyên ở gốc repo vì trang tổng kết năm đang chạy live dùng trực tiếp chúng (không build). App mới import thẳng từ gốc. Module dùng chung mới (`vault.js`, `polyline.js`) cũng ở gốc để cả hai bên cùng dùng.
- **App mới chạy ở `/app/`**, trang cũ vẫn ở `/` (có thêm link "App" trên thanh điều hướng). `scripts/copy-legacy.mjs` chép trang cũ vào `dist/` khi build.
- **Callback đăng nhập** là `https://runrecap.site/app/` (web) và `runrecap://auth/callback` (Android/iOS), không phải `/auth/callback`.
- **`readExport` của trang cũ vẫn chặn file lẻ** (để người dùng trang tổng kết năm được hướng dẫn lấy file ZIP). App dùng hàm mới `readActivityFiles()` đọc nhiều file `.fit/.gpx/.tcx/.gz` cùng lúc.
- **Xuất video/PNG Year Recap**: tab Tổng kết xem trước 10 thẻ ngay trong app; nút "Xuất video & ảnh" mở trang cũ `/?vault=1` đọc dữ liệu từ IndexedDB (chỉ trên web; bản native có export riêng ở Phase 2).
- **Email**: gửi magic link kèm mã OTP 6 số (nhập mã trong app, hợp với app điện thoại).
- **Đăng nhập bằng Strava**: server tạo tài khoản Supabase với email nội bộ `strava-<id>@users.runrecap.site` rồi trả 1 token magic-link dùng 1 lần để app đổi lấy phiên.

**Còn mở:** thay nút CSS bằng ảnh nút chính thức của Strava trước khi nộp duyệt; chưa test end-to-end với Supabase/Strava thật (cần khóa).

## Overview

Phase 1 đặt nền móng kỹ thuật cho cả **Web, PWA, Android và iOS** mà không làm gián đoạn bản Year Recap hiện tại:
1. Chuyển tầng giao diện sang **Vite + React + TypeScript + PWA** kèm cấu hình sẵn **Capacitor 7** (`com.runrecap.app`), đồng thời tách giữ nguyên 100% lõi tính toán/render cũ (`zip.js`, `parse.js`, `stats.js`, `cards.js`, `video.js`, `themes.js`, `i18n.js`) vào `src/core/`.
2. Xây hệ thống tài khoản **Supabase Auth** hỗ trợ **Đăng nhập bằng Strava, Google, Email** (kèm chuẩn bị sẵn hook **Sign in with Apple** cho iOS) và **Chế độ Khách (Guest)** không bắt buộc đăng nhập.
3. Xây luồng **Strava OAuth + Auto-Sync + Webhook** tiết kiệm quota (1 call = 200 buổi tập kèm `summary_polyline`), tuân thủ đầy đủ Strava Brand Guidelines để nộp hồ sơ xin nâng hạn mức Production API ngay cuối Phase 1.
4. Xây **IndexedDB Local Vault (`vault.js`)**, mở khóa `parse.js` nhận file lẻ `.fit/.gpx/.tcx/.gz` (bỏ chặn `ONE_ACTIVITY`), thêm **Quick Input 5 giây**, và chuyển UI sang **App Shell 4 Tab**.

---

## Requirements

### 1. Kiến trúc Frontend & Bảo toàn Year Recap cũ
- [ ] Khởi tạo **Vite + React 19 + TypeScript** (kèm `vite-plugin-pwa`) và file `capacitor.config.ts` (`appId: "com.runrecap.app"`, `appName: "RunRecap"`, `webDir: "dist"`).
- [ ] Di chuyển các module lõi hiện tại vào `src/core/` (`zip.js`, `parse.js`, `stats.js`, `cards.js`, `cards.css`, `video.js`, `story.js`, `themes.js`, `i18n.js`, `demo.js`) và bọc màn hình Year Recap hiện tại thành tab **Tổng kết (Recaps)** để giữ 100% tính năng cũ không regression.
- [ ] Dựng **App Shell 4 Tab** (bottom bar trên mobile, sidebar trên desktop):
  1. `Trang chủ (Home)` — danh sách buổi chạy gần nhất (từ Strava/Vault), nút `+ Thêm nhanh`, nút `Kết nối Strava`.
  2. `Tạo bài (Studio)` — lối vào Post-Workout Creative Studio (kết nối hoàn chỉnh ở Phase 2).
  3. `Tổng kết (Recaps)` — Year Recap hiện tại (chạy được từ cả dữ liệu Strava đã sync lẫn file ZIP) + chỗ cho Weekly/Monthly ở Phase 3.
  4. `Hồ sơ (Profile & Vault)` — trạng thái đăng nhập, nút *"Connect with Strava"* / *"Ngắt kết nối"*, nạp file lẻ/ZIP, cài đặt đơn vị/ngôn ngữ, nút **"Xóa tài khoản & toàn bộ dữ liệu"**.

### 2. Supabase Schema & Bảo mật (Row Level Security)
- [ ] Tạo migration SQL trong `supabase/migrations/001_init.sql`:
  - `profiles`: `id (uuid PK FK auth.users)`, `display_name`, `avatar_url`, `unit_mi (bool)`, `lang (text)`, `strava_athlete_id (bigint unique)`, `is_pro (bool default false)`, `created_at`, `updated_at`.
  - `strava_connections`: `user_id (uuid PK FK auth.users)`, `athlete_id (bigint unique)`, `access_token_enc (text)`, `refresh_token_enc (text)`, `expires_at (timestamptz)`, `scope (text)`, `last_synced_at (timestamptz)`. **RLS: DENY ALL cho `anon`/`authenticated`** — chỉ cho phép truy cập qua `service_role` ở backend.
  - `activities`: `id (uuid PK)`, `user_id (uuid FK auth.users)`, `source ('strava'|'file'|'manual'|'healthkit'|'healthconnect')`, `external_id (text)`, `start_date (timestamptz)`, `type (text)`, `sport_group (text)`, `name (text)`, `distance_m (real)`, `moving_sec (int)`, `elapsed_sec (int)`, `elev_gain_m (real)`, `avg_hr (real)`, `calories (real)`, `summary_polyline (text)`, `has_streams (bool)`, `created_at`. Unique index `(user_id, source, external_id)`. **RLS: `auth.uid() = user_id`**.
  - `activity_streams_cache`: `activity_id (uuid PK FK activities on delete cascade)`, `user_id (uuid)`, `latlng_json`, `altitude_json`, `time_json`, `splits_json`, `fetched_at (timestamptz)`. **RLS: `auth.uid() = user_id`**.
  - `user_goals`: `id (uuid PK)`, `user_id (uuid)`, `year (int)`, `sport_group (text)`, `target_km (real)`. **RLS: `auth.uid() = user_id`**.

### 3. Auth 4 Luồng & OAuth Deep Link Cho Mobile
- [ ] **Google Sign-in** & **Email (Magic Link / OTP hoặc Password)** qua Supabase Auth.
- [ ] **Đăng nhập bằng Strava (Custom OAuth2):**
  - Nếu user chưa đăng nhập → backend đổi `code` lấy token + thông tin VĐV Strava → tìm hoặc tạo user trong Supabase Auth (admin API) → trả về session token một lần để đăng nhập client và gắn `strava_connections`.
  - Nếu user đã đăng nhập bằng Google/Email → liên kết trực tiếp `strava_connections` vào `user_id` hiện tại (không tạo tài khoản trùng).
- [ ] **Chế độ Khách (Guest):** Dùng ngay Demo, thả ZIP/FIT/GPX hoặc Quick Input 5s mà không ép đăng nhập; khi user đăng nhập sau đó sẽ hỏi gộp dữ liệu từ IndexedDB lên tài khoản.
- [ ] **Chuẩn bị sẵn Mobile OAuth & Apple Compliance:**
  - Tách helper `openOAuthUrl(url)` dùng `window.location` trên Web và `@capacitor/browser` trên Android/iOS (tránh lỗi `disallowed_useragent` của Google trong WebView).
  - Xử lý Deep Link callback `runrecap://auth/callback` và `https://runrecap.site/auth/callback`.
  - Chừa sẵn nút **Sign in with Apple** (bật cấu hình khi lên iOS ở Phase 5).

### 4. Backend API (Vercel Serverless Functions) Cho Strava Sync & Account Deletion
- [ ] `GET /api/strava/auth`: Tạo state token chống CSRF (lưu cookie HttpOnly hoặc ký HMAC), redirect sang `https://www.strava.com/oauth/authorize` với scope `read,activity:read_all`.
- [ ] `GET /api/strava/callback`: Đổi `code` → mã hóa `access_token` & `refresh_token` bằng AES-256-GCM (`TOKEN_ENCRYPTION_KEY`) → lưu `strava_connections` → kích hoạt đồng bộ đợt đầu (200 buổi gần nhất) → redirect về Web hoặc `runrecap://auth/callback`.
- [ ] `POST /api/strava/sync`: Tự refresh token nếu sắp hết hạn, kéo `GET /athlete/activities?per_page=200`, upsert vào bảng `activities` (kèm `map.summary_polyline`).
- [ ] `GET & POST /api/strava/webhook`:
  - `GET`: xác thực `hub.verify_token === STRAVA_WEBHOOK_VERIFY_TOKEN` và trả `hub.challenge`.
  - `POST`: xử lý sự kiện `activity` (`create`/`update` → fetch & upsert 1 activity; `delete` → xóa khỏi DB) và sự kiện `athlete` (`authorized: "false"` → xóa `strava_connections` & toàn bộ activity nguồn `strava` của user đó).
- [ ] `GET /api/strava/streams/[activityId]`: Kiểm tra cache trong `activity_streams_cache`; nếu chưa có thì gọi `GET /activities/{external_id}/streams?keys=latlng,altitude,time,distance,heartrate`, tính rút gọn và lưu cache.
- [ ] `POST /api/strava/disconnect`: Gọi `POST https://www.strava.com/oauth/deauthorize`, xóa `strava_connections` và tùy chọn xóa hoạt động đã sync.
- [ ] `POST /api/account/delete`: Xóa toàn bộ dữ liệu user trên Supabase, revoke Strava token (nếu có), xóa `auth.users` — đáp ứng bắt buộc Apple 5.1.1(v) và Google Play.

### 5. Local Vault (IndexedDB), File Lẻ & Quick Input 5 Giây
- [ ] Xây `src/core/vault.js` (IndexedDB `runrecap-vault` v1): lưu `meta`, `activities`, `routes` (đã thin tối đa 400 điểm/route), `goals`; hàm `mergeActivities` chống trùng theo `external_id` hoặc `startTime ± 60s` + `dist ± 2%`.
- [ ] Mở khóa `src/core/parse.js`: bỏ dòng chặn `if (/^(fit|gpx|tcx|gz)$/.test(ext)) throw new ExportError("ONE_ACTIVITY", diag);` (dòng 342 hiện tại), export `readSingleFiles(fileList)` để đọc trực tiếp nhiều file `.fit`, `.gpx`, `.tcx`, `.gz` cùng lúc.
- [ ] Thêm `decodePolyline(str)` trong `src/core/polyline.js` để giải mã `summary_polyline` từ Strava thành mảng `[lat, lon]` dùng chung với `cards.js` và Studio.
- [ ] Tạo modal **Quick Workout Input (5 giây)** cho mobile: chọn Môn, Quãng đường, Thời gian, Độ cao (tùy chọn), Tên buổi tập, Ngày/Giờ → lưu ngay vào Vault (và Supabase nếu đã đăng nhập).
- [ ] Cấu hình **PWA** (`manifest.webmanifest`, icon 192/512 maskable, Service Worker cache font/shell/vendor để mở offline tức thì) và cập nhật `privacy.html` giải thích rõ chính sách dữ liệu Strava & Local-First.

---

## Related Code Files

- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `capacitor.config.ts`, `.env.example`
- Create: `supabase/migrations/001_init.sql`
- Create: `api/strava/auth.ts`, `api/strava/callback.ts`, `api/strava/sync.ts`, `api/strava/webhook.ts`, `api/strava/streams/[id].ts`, `api/strava/disconnect.ts`, `api/account/delete.ts`
- Create: `src/core/vault.js`, `src/core/polyline.js`, `src/lib/supabase.ts`, `src/lib/auth.ts`
- Move & Update: `parse.js`, `zip.js`, `stats.js`, `cards.js`, `cards.css`, `video.js`, `story.js`, `themes.js`, `i18n.js` → `src/core/`
- Create: `src/App.tsx`, `src/pages/HomePage.tsx`, `src/pages/StudioPage.tsx`, `src/pages/RecapsPage.tsx`, `src/pages/ProfilePage.tsx`, `src/components/AuthModal.tsx`, `src/components/QuickInputModal.tsx`
- Modify: `privacy.html`

---

## Implementation Steps

1. Khởi tạo cấu trúc Vite + React + TypeScript + `vite-plugin-pwa` + `capacitor.config.ts`; chuyển mã nguồn lõi vào `src/core/` và xác minh bản build Year Recap chạy hệt bản hiện tại.
2. Viết `supabase/migrations/001_init.sql` + helper mã hóa token AES-256-GCM + toàn bộ API routes trong `api/strava/*` và `api/account/delete.ts`.
3. Cài đặt `src/core/vault.js`, `src/core/polyline.js` và mở khóa `parse.js` cho file lẻ `.fit/.gpx/.tcx`.
4. Dựng **App Shell 4 Tab**, `AuthModal` (Strava / Google / Email / Guest + chuẩn bị Apple), `QuickInputModal`, và kết nối đồng bộ 2 chiều giữa Supabase ↔ IndexedDB Vault.
5. Gắn đúng asset **Strava Brand Guidelines** (*Connect with Strava*, *Powered by Strava*), cập nhật `privacy.html`, deploy lên Vercel, đăng ký Strava Webhook và nộp đơn xin nâng **Strava Production API Quota**.

---

## Todo

- [ ] Setup Vite + React + TS + PWA + `capacitor.config.ts` & tách `src/core/`
- [ ] Tạo SQL migration Supabase + RLS cho 5 bảng cốt lõi
- [ ] Cài đặt Auth 4 luồng (Strava OAuth2, Google, Email, Guest) + Deep Link helper
- [ ] Xây Vercel API cho Strava Sync, Webhook (`create/update/delete/deauthorize`), Lazy Streams & Account Delete
- [ ] Xây `vault.js` (IndexedDB), `polyline.js`, mở khóa file lẻ trong `parse.js`, làm Quick Input 5s
- [ ] Dựng App Shell 4 Tab + cập nhật `privacy.html` + nộp đơn duyệt Strava Production Quota

---

## Success Criteria

- Đăng nhập bằng **Google**, **Email**, hoặc **Strava** đều hoạt động trơn tru; người dùng không đăng nhập vẫn dùng được Demo/ZIP/FIT/Quick Input.
- Sau khi kết nối Strava, 200 buổi tập gần nhất kèm tuyến GPS (`summary_polyline`) hiện trên Trang chủ và tạo được ngay 10 thẻ Year Recap mà không cần tải file ZIP.
- Đóng tab và mở lại `runrecap.site`: dữ liệu nạp từ IndexedDB trong `< 300ms`.
- Nút **Xóa tài khoản & dữ liệu** và webhook `deauthorize` xóa sạch dữ liệu & token khỏi DB.
- Cài đặt được PWA trên iOS Safari và Android Chrome, chạy full-screen như ứng dụng thật.
