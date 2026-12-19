---
title: "RunRecap 2.0 — Full App Expansion (Web + PWA + Android + iOS)"
description: "Lộ trình mở rộng RunRecap (runrecap.site) từ web tổng kết năm mùa vụ thành ứng dụng sáng tạo nội dung thể thao & theo dõi tiến độ dùng quanh năm (80% Content Studio + 20% Chỉ số biết kể chuyện), hỗ trợ đăng nhập Strava/Google/Email/Apple, tự động đồng bộ Strava và phát hành song song Web, PWA, Android & iOS."
status: pending
priority: P1
effort: "10-14w"
tags: [product-roadmap, content-studio, strava-sync, supabase, pwa, capacitor, android, ios]
created: 2026-12-18
updated: 2026-12-18
---

# RunRecap 2.0 — Kế Hoạch Mở Rộng Thành Ứng Dụng Hoàn Chỉnh (Web · PWA · Android · iOS)

## 1. Chẩn Đoán Thực Trạng Codebase Hiện Tại

Hiện tại **RunRecap (`runrecap.site`)** đã có nền tảng kỹ thuật tốt: parser đa ngôn ngữ hỗ trợ ZIP64/CSV/FIT/GPX/TCX (`parse.js`, `zip.js`), xuất video MP4 9:16 ngay trong trình duyệt (`video.js` dùng WebCodecs + `mp4-muxer.mjs`), bộ lọc in-app browser, challenge link (`utm_source=challenge`), và chân thẻ `cards.js` (dòng 86) **đã in sẵn watermark `runrecap.site` (`SITE_URL`)**.

Tuy nhiên, sản phẩm đang mắc bẫy **"mì ăn liền mùa vụ"** vì 4 điểm nghẽn cốt lõi trong mã nguồn:
1. **Tần suất 1 lần/năm:** Toàn bộ logic chỉ xoay quanh `yearStats` (`stats.js`) và 10 thẻ Year Recap (`cards.js`) — 11 tháng còn lại người dùng không có lý do mở lại.
2. **Đóng tab là mất trắng:** Toàn bộ `activities` và `routes` chỉ nằm trong RAM (`st.data` ở `app.js`), không lưu cục bộ hay đồng bộ đám mây.
3. **Rào cản mobile quá cao:** `parse.js` (dòng 342) đang chủ động chặn file lẻ `.fit/.gpx/.tcx` (`ExportError("ONE_ACTIVITY")`), còn `app.js` phải hiện thông báo nhắc người dùng điện thoại chuyển sang máy tính vì app Strava không hỗ trợ xuất ZIP — dù 80%+ runner truy cập từ điện thoại ngay sau khi chạy xong.
4. **Thiếu đồng bộ tự động & tài khoản:** Người dùng phải tự lên Strava web yêu cầu xuất archive ZIP rồi chờ email mỗi lần muốn cập nhật dữ liệu mới.

---

## 2. Định Vị Sản Phẩm: 80% Content Studio + 20% "Chỉ Số Biết Kể Chuyện"

> **1 câu định vị:** *Garmin / Coros / Strava là nơi **đo** buổi tập — **RunRecap** là nơi biến buổi tập đó thành **nội dung đẹp để khoe và lưu giữ hành trình**.*

- **KHÔNG** biến thành app phân tích chỉ số chuyên sâu kiểu TrainingPeaks / Intervals.icu (đối đầu trực diện hệ sinh thái đồng hồ Garmin/Coros miễn phí, tệp ngách hẹp và không có vòng lặp viral).
- **80% Content Studio:** Mọi buổi chạy xong chỉ cần 1 chạm để ra Sticker PNG trong suốt, Photo Overlay (Hóa đơn chạy bộ, Editorial Magazine, Race Finisher), Video 10s vẽ đường chạy GPS, Weekly Recap, Monthly Photo Dump, City Heatmap Poster và Year Recap.
- **20% Chỉ số có cảm xúc (giữ chân & làm nguyên liệu cho content):** Thanh tiến độ mục tiêu km năm, chuỗi tuần duy trì (Streak), Tủ huy hiệu PR (`1K / 5K / 10K / 21.1K / 42.2K`) tự động dựng **PR Celebration Card**, so sánh tuần/tháng/năm (YoY), và biểu đồ split pace / độ cao đơn giản để trang trí lên ảnh.

### Thang Tần Suất Giữ Chân (Retention Ladder)

```mermaid
flowchart LR
    A["Sau mỗi buổi tập (3-5x/tuần)<br/>Auto-Sync Strava → Sticker / Photo / Video 10s"] --> B["Mỗi tối Chủ nhật (52x/năm)<br/>Weekly Recap & Multi-Route Card"]
    B --> C["Cuối mỗi tháng (12x/năm)<br/>Monthly Photo Dump & Wallpaper"]
    C --> D["Quanh năm & Cột mốc<br/>PR Trophy · Goal Tracker · City Heatmap · Year Recap v2"]
```

| Tầng tần suất | Tính năng cốt lõi | Nguồn dữ liệu |
| :--- | :--- | :--- |
| **Sau mỗi buổi tập (3–5x/tuần)** | Transparent PNG Sticker (RGBA dán IG/TikTok/CapCut), Photo Overlay (`9:16`, `4:5`, `1:1`), Hóa đơn chạy bộ, Video 10s vẽ route GPS | **Strava Auto-Sync (Webhook)** · File lẻ `.fit/.gpx/.tcx` · Quick Input 5s · HealthKit / Health Connect |
| **Mỗi tối Chủ nhật (52x/năm)** | **Weekly Recap:** Tổng km tuần, lịch tập T2–CN, `% so với tuần trước`, ghép chồng các đường chạy tuần | Cloud Sync (Supabase) + IndexedDB Local Vault |
| **Cuối mỗi tháng (12x/năm)** | **Monthly Photo Dump & Wallpaper:** Lịch chấm 30 ngày + ghép 4–6 ảnh kỷ niệm + hình nền khóa điện thoại | Cloud Sync + Local Vault |
| **Quanh năm & Cột mốc** | Tủ huy hiệu PR (`5K/10K/HM/FM`), Thanh mục tiêu km năm, Poster City Heatmap (có Privacy Zone), Year Recap v2 (thêm so sánh YoY) | Cloud Sync + Local Vault + HealthKit / Health Connect |

---

## 3. Chiến Lược Dữ Liệu 3 Lớp & Tuân Thủ Chính Sách Strava API

Để vừa có trải nghiệm **tự động tuyệt đối** (đăng nhập là có sẵn buổi chạy mới nhất), vừa không bị "tê liệt" trước chính sách siết API của Strava:

1. **Lớp 1 — Strava Auto-Sync & Webhook (Mũi nhọn giữ chân từ Phase 1):**
   - Đăng nhập bằng **Strava**, **Google**, **Email** (và **Sign in with Apple** bắt buộc cho iOS), song song giữ **Chế độ Khách (Guest)** dùng ngay không cần tạo tài khoản.
   - Gọi `GET /athlete/activities` lấy tới **200 buổi tập + `summary_polyline` trong 1 request** để vẽ ngay bản đồ GPS.
   - Chỉ gọi `GET /activities/{id}/streams` (split từng km, elevation chi tiết) theo cơ chế **lazy-fetch** khi user mở buổi tập đó trong Studio → tiết kiệm ~95% quota API.
   - Lắng nghe **Strava Webhook** (`create`, `update`, `delete`, `deauthorize`) để đồng bộ real-time và tự động xóa dữ liệu khi user gỡ bài hoặc ngắt kết nối.
   - **Ràng buộc pháp lý Strava API (2024–2026) cần tuân thủ tuyệt đối:**
     - Dựng đúng chuẩn **Strava Brand Guidelines** (nút *"Connect with Strava"*, nhãn *"Powered by Strava"*) ngay từ Phase 1 để nộp đơn nâng hạn mức **Production API Quota** sớm nhất.
     - **Không hiển thị dữ liệu Strava của user A cho user B** (không làm BXH nhóm bằng dữ liệu Strava API; các tính năng challenge/chia sẻ chỉ xuất từ nội dung cá nhân user tự chọn chia sẻ).
     - Không đưa dữ liệu Strava vào huấn luyện AI/ML; lưu mã hóa `access_token` / `refresh_token` ở server, tuyệt đối không lộ xuống client.
2. **Lớp 2 — Local-First Vault & Đầu Vào Dự Phòng (Không giới hạn quota):**
   - **IndexedDB Vault (`vault.js`)** cache toàn bộ lịch sử trên máy để mở app trong `< 300ms` kể cả offline.
   - Mở khóa `parse.js` nhận file lẻ `.fit/.gpx/.tcx/.gz` + ZIP archive (cho người muốn nạp lịch sử 5–10 năm hoặc dùng Garmin/Coros/Suunto) + **Quick Input 5 giây** (+ Screenshot OCR tùy chọn ở Phase 4).
3. **Lớp 3 — Native Health Integrations trên Android & iOS (Phase 5):**
   - Đọc trực tiếp bài tập & tuyến đường GPS từ **Apple HealthKit (iOS)** và **Google Health Connect (Android)** ngay trên máy người dùng — không tốn quota API, hoạt động với Apple Watch, Garmin, Coros, Samsung, NRC.

---

## 4. Kiến Trúc 1 Codebase Cho Web · PWA · Android · iOS

```mermaid
flowchart TB
    subgraph Shared["1 Codebase Duy Nhất (Vite + React + TypeScript)"]
        Core["src/core/ (Pure JS/TS)<br/>parse.js · zip.js · stats.js · splits.js · vault.js · i18n.js · themes.js"]
        Render["Dual Render Engine<br/>1) HTML/CSS (cards.js) cho Year Recap<br/>2) Canvas 2D (studio-canvas.js + video-route.js) cho Studio & Heatmap"]
        UI["App Shell 4 Tab<br/>Trang chủ · Tạo bài · Tổng kết · Hồ sơ"]
    end

    Shared --> Web["Web & PWA<br/>(Vercel Hosting + Service Worker)"]
    Shared --> Cap["Capacitor 7 Native Bridge"]
    Cap --> Android["Android App (.aab)<br/>Google Play · Health Connect · Glance Widget"]
    Cap --> iOS["iOS App (.ipa)<br/>App Store · HealthKit · Sign in with Apple · WidgetKit"]
    Shared <--> Backend["Supabase (Auth + Postgres RLS + Storage)<br/>+ Vercel Serverless / Edge Functions (Strava OAuth & Webhook)"]
```

### Quy tắc kỹ thuật bắt buộc cho bản Android & iOS (và máy phát triển Windows)
1. **Sign in with Apple (App Store Guideline 4.8):** Vì app có đăng nhập bên thứ 3 (Google, Strava), Apple **bắt buộc** phải có nút **Sign in with Apple** trên iOS. Supabase hỗ trợ sẵn provider này.
2. **Xóa tài khoản trong app (Apple 5.1.1(v) & Google Play Policy):** Màn hình Cài đặt bắt buộc có nút **"Xóa tài khoản & toàn bộ dữ liệu"** — xóa sạch `auth.users`, `activities`, `strava_connections`, gọi revoke token Strava và xóa IndexedDB.
3. **OAuth Deep Link trên Mobile:** Google chặn OAuth trong WebView (`disallowed_useragent`). Luồng đăng nhập Google & Strava trên Android/iOS **phải mở bằng `@capacitor/browser`** (Chrome Custom Tabs / `ASWebAuthenticationSession`) và quay lại app qua Custom Scheme `runrecap://auth/callback` hoặc Universal Links (`https://runrecap.site/auth/callback`) qua `@capacitor/app`.
4. **Build iOS từ máy Windows:** Android build trực tiếp trên Windows bằng Android Studio; iOS build, ký chứng chỉ và đẩy TestFlight tự động qua **GitHub Actions (`macos-latest`) + Fastlane** (hoặc Codemagic) mà không cần mua máy Mac ngay.

---

## 5. Lộ Trình 5 Giai Đoạn & Tài Liệu Chi Tiết

| # | Tài liệu | Mục tiêu chính | Thời gian dự kiến | Trạng thái |
|---|----------|----------------|-------------------|------------|
| 0 | [Setup Checklist (Từ con số 0)](./setup-checklist.md) | Hướng dẫn tạo tài khoản & khóa cấu hình Supabase, Google OAuth, Strava API, Google Play, Apple Developer & CI iOS trên Windows | Chuẩn bị trước Phase 1 & Phase 5 | Pending |
| 1 | [Phase 1: Foundation, Auth (Strava/Google/Email), Strava Sync & PWA](./phase-01-foundation-auth-strava-sync.md) | Nâng cấp Vite + React + TS + Capacitor config, Auth 4 luồng, Strava OAuth + Webhook, IndexedDB Vault, mở khóa `.fit/.gpx`, Quick Input 5s, App Shell 4 Tab, PWA | Tuần 1–2 | Code xong, chờ gắn khóa & test thật |
| 2 | [Phase 2: Post-Workout Creative Studio](./phase-02-post-workout-creative-studio.md) | Studio tạo nội dung sau mỗi buổi tập: 5 Transparent PNG Sticker, 6 Photo Overlay (Hóa đơn chạy bộ, Editorial, Race Finisher…), Video vẽ route 10s, Share 1 chạm | Tuần 3–4 | Code xong, chờ test trên điện thoại thật |
| 3 | [Phase 3: Weekly & Monthly Recaps, PR Trophy & City Heatmap](./phase-03-weekly-monthly-recaps-and-heatmap.md) | Weekly Recap, Monthly Photo Dump & Wallpaper, Dashboard mục tiêu & Tủ huy hiệu PR, City Heatmap (Privacy Zone 200m), Year Recap v2 (YoY từ dữ liệu Strava) | Tuần 5–6 | Code xong, chờ test trên điện thoại thật |
| 4 | [Phase 4: Dynamic Templates, Smart Notifications & Viral Growth](./phase-04-growth-templates-and-notifications.md) | Kho template động từ Cloud (giải chạy VN, lễ Tết), kho nhạc royalty-free 5–8 bài, Web Push / Email nhắc Chủ nhật & buổi chạy mới, Screenshot OCR, Viral Challenge | Tuần 7–9 | Xong phần không cần khóa |
| 5 | [Phase 5: Native Android & iOS App + Monetization (RunRecap Pro)](./phase-05-native-mobile-app-and-monetization.md) | Đóng gói Capacitor 7 lên Google Play & App Store, HealthKit + Health Connect, Sign in with Apple, Push FCM/APNs, Home Screen Widgets, RevenueCat IAP + VietQR/SePay | Tuần 10–14 | Đang chuẩn bị (Android) |

---

## 6. Tiêu Chí Thành Công Tổng Thể (Success Criteria)

- [ ] Người dùng mở lại Web/PWA/App thấy ngay dữ liệu cũ trong `< 300ms` từ IndexedDB và buổi chạy Strava mới nhất tự động có sẵn sau khi chạy xong.
- [ ] Tạo xong Sticker PNG trong suốt hoặc ảnh Photo Overlay trên điện thoại trong `< 15 giây` (từ Strava Auto-Sync, file `.fit/.gpx`, hoặc Quick Input 5s).
- [ ] Toàn bộ 10 thẻ Year Recap cũ hoạt động ổn định không regression, và có thể tạo trực tiếp từ dữ liệu Strava đã đồng bộ mà không cần tải file ZIP.
- [ ] Tuân thủ đầy đủ chính sách Strava API, Apple App Store (Sign in with Apple, Account Deletion) và Google Play (Data Safety, Health Connect).
- [ ] Phát hành thành công đồng thời **Web (`runrecap.site`)**, **Android (Google Play)** và **iOS (App Store)** từ cùng 1 codebase.

<!-- slug: runrecap-full-app-expansion -->
