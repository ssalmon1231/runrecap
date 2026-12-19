---
title: "Phase 5: Native Android & iOS App + Monetization (RunRecap Pro)"
status: in-progress
effort: "4-5w"
---

# Phase 5: Đóng Gói Native App (Android & iOS) + Mô Hình Doanh Thu (`RunRecap Pro`)

## Implementation Status (2026-12-19)

Đã chuẩn bị phần không cần tài khoản:
- Dự án Android trong `android/` (icon, màn hình chờ, link đăng nhập `runrecap://auth/callback`, tắt sao lưu dữ liệu app lên cloud).
- Chia sẻ qua bảng chia sẻ của máy và lưu vào thư viện ảnh trong `src/lib/share.ts`; nhạc nền được chép vào app bằng `scripts/copy-native.mjs`.
- Build thử: `npm run cap:sync`, rồi `android/gradlew.bat assembleDebug` với JDK 21 (Gradle 8.11 không chạy được với JDK 25).

**Chưa thử trên điện thoại thật.** Còn mở: dự án iOS (cần macOS hoặc CI, và `NSPhotoLibraryAddUsageDescription` để lưu ảnh), ký bản phát hành, App Links, HealthKit / Health Connect, push, widget, RunRecap Pro.

## Overview

Phase 5 hoàn thiện việc biến RunRecap thành **ứng dụng di động hoàn chỉnh phát hành song song trên cả Google Play (Android) và App Store (iOS)** từ cùng 1 codebase bằng **Capacitor 7**, bổ sung những năng lực mà trình duyệt web không làm được (**Apple HealthKit**, **Google Health Connect**, **Push Notification**, **Home Screen Widget**, **Share trực tiếp Camera Roll/IG Story**), và kích hoạt mô hình doanh thu bền vững **Freemium (`RunRecap Pro`)**.

---

## Requirements

### 1. Đóng Gói Song Song Android & iOS Bằng Capacitor 7
- [ ] Thêm 2 nền tảng native: `npx cap add android` và `npx cap add ios` (`appId: com.runrecap.app`).
- [ ] Cấu hình Splash Screen, Adaptive Icon (Android), App Icon đủ kích thước (iOS), Safe Area (`env(safe-area-inset-*)`), Status Bar và bàn phím native.
- [ ] Cấu hình **Deep Linking / Universal Links**:
  - Android: `assetlinks.json` tại `https://runrecap.site/.well-known/assetlinks.json` + intent-filter `runrecap://auth/callback`.
  - iOS: `apple-app-site-association` tại `https://runrecap.site/.well-known/apple-app-site-association` + URL Scheme `runrecap`.
- [ ] Kiểm thử & tối ưu WebCodecs / Canvas RAM trên iOS WKWebView (cơ chế tự hạ độ phân giải export hoặc fallback encoder nếu bộ nhớ thấp).

### 2. Quy Trình Build & Phát Hành iOS Từ Máy Windows
- [ ] **Android:** Build & test trực tiếp trên máy Windows bằng Android Studio (`./gradlew bundleRelease` xuất `.aab` ký bằng Upload Keystore).
- [ ] **iOS (CI/CD trên đám mây — không cần máy Mac vật lý):**
  - Thiết lập workflow `.github/workflows/ios-release.yml` chạy trên runner **`macos-latest`** kết hợp **Fastlane (`match` + `build_app` + `upload_to_testflight`)** và App Store Connect API Key (`.p8`).
  - Mỗi khi đẩy tag `v1.x.x`, CI tự build Web → `npx cap sync ios` → ký chứng chỉ → đẩy thẳng bản build lên **TestFlight** để cài kiểm thử trên iPhone thật.

### 3. Tích Hợp Native Cốt Lõi (Android & iOS)
- [ ] **Apple HealthKit (iOS) & Google Health Connect (Android):**
  - Đọc trực tiếp danh sách buổi tập (`HKWorkout` / `ExerciseSessionRecord`) và tuyến đường GPS (`HKWorkoutRoute` / `ExerciseRoute`) ngay trên thiết bị.
  - Gộp chống trùng với dữ liệu Strava trong `vault.js` (so khớp `startTime ± 60s` + `dist ± 2%`) → hoạt động ngay cả với người dùng chỉ đeo Apple Watch / Garmin / Coros / Samsung Watch không nối Strava, đồng thời bảo hiểm 100% trước mọi giới hạn quota API.
- [ ] **Sign in with Apple (Bắt buộc theo App Store Guideline 4.8):**
  - Bật provider Apple trên Supabase Auth và gắn nút **Sign in with Apple** ngang hàng với Google & Strava trên màn hình đăng nhập iOS.
- [ ] **Push Notifications (FCM cho Android + APNs cho iOS):**
  - Dùng `@capacitor/push-notifications` đăng ký device token vào Supabase, nối vào `api/notifications/send.ts` đã dựng ở Phase 4.
- [ ] **Native Media Save & Share:**
  - Lưu ảnh PNG/JPG và video MP4 trực tiếp vào **Thư viện ảnh (Camera Roll / Gallery)** chỉ với 1 chạm.
  - Chia sẻ Sticker PNG nền trong suốt trực tiếp sang **Instagram Story / TikTok / Facebook / Zalo** qua Native Share Sheet.
- [ ] **Home Screen Widgets (Tăng nhận diện hàng ngày):**
  - iOS **WidgetKit** (SwiftUI extension) & Android **Glance AppWidget** (Kotlin) đọc dữ liệu tổng hợp (km tháng này, % mục tiêu năm, streak tuần) từ shared container (`App Groups` trên iOS / `SharedPreferences` trên Android) để hiển thị ngoài màn hình chính điện thoại.

### 4. Mô Hình Doanh Thu Freemium (`RunRecap Pro`)
- [ ] **Gói Free (đủ mạnh để giữ vòng lặp viral tự nhiên):**
  - Đăng nhập & Auto-Sync Strava / HealthKit / Health Connect không giới hạn.
  - Year Recap, Weekly Recap & Monthly Recap cơ bản.
  - 3 mẫu Transparent Sticker + 3 mẫu Photo Overlay (có Hóa đơn chạy bộ bản chuẩn).
  - Xuất ảnh HD & Video 30fps có watermark tinh tế `runrecap.site`.
  - Giữ hộp VietQR Donate tùy tâm trên bản Web.
- [ ] **Gói `RunRecap Pro` (gợi ý giá VN: `39.000đ/tháng` · `249.000đ/năm` · `Early Bird Trọn Đời 499.000đ`; quốc tế `$2.99/tháng` · `$19.99/năm`):**
  - Gỡ watermark `runrecap.site` (hoặc thay bằng tên CLB / chữ ký cá nhân).
  - Mở khóa toàn bộ template Pro, Editorial, Race Finisher & bộ giải chạy độc quyền.
  - Xuất video **60fps / bitrate cao** + toàn bộ kho nhạc nền.
  - **City Heatmap độ phân giải 4K** chuẩn in poster treo tường.
  - Sao lưu ảnh kỷ niệm Monthly Dump lên Cloud & đồng bộ nhiều mục tiêu cùng lúc.
- [ ] **Cổng thanh toán tuân thủ quy định Store:**
  - **Trong app iOS & Android:** Bắt buộc dùng **Apple In-App Purchase** và **Google Play Billing** thông qua **RevenueCat SDK (`@revenuecat/purchases-capacitor`)** — tuyệt đối không dẫn link thanh toán ngoài trong app để tránh bị từ chối duyệt.
  - **Trên Web (`runrecap.site`):** Tích hợp **VietQR / SePay** (cho user VN chuyển khoản tự động kích hoạt trong 5 giây) + **Stripe / Polar** (cho user quốc tế).
  - **Đồng bộ 1 trạng thái Pro duy nhất:** Webhook từ RevenueCat + SePay/Stripe cùng cập nhật cột `profiles.is_pro` và bảng `subscriptions` trên Supabase → mua ở Web hay App đều mở khóa trên mọi thiết bị cùng tài khoản.

---

## Architecture

- **Native Plugin Layer (`src/lib/native/`):**
  - `health.ts`: interface thống nhất đọc workout + GPS route từ HealthKit (iOS) / Health Connect (Android), tự no-op trên Web.
  - `push.ts`: đăng ký FCM/APNs token lên Supabase.
  - `purchases.ts`: wrapper RevenueCat trên Mobile và SePay/Stripe trên Web.
  - `widget-bridge.ts`: ghi snapshot JSON gọn (`monthKm`, `yearKm`, `goalKm`, `streakWeeks`) xuống shared storage cho WidgetKit / Android Glance.
- **Compliance & Store Readiness:**
  - Kiểm tra kỹ mọi tiêu chí **App Store Review Guidelines** (4.8 Sign in with Apple, 5.1.1(v) Account Deletion, 3.1.1 IAP, HealthKit privacy strings `NSHealthShareUsageDescription`) và **Google Play Policy** (12 testers × 14 ngày Closed Testing cho tài khoản cá nhân mới, Health Connect declaration, Data Safety form).

---

## Related Code Files

- Create: `android/`, `ios/` (sinh bởi Capacitor 7)
- Create: `.github/workflows/ios-release.yml`, `fastlane/Fastfile`, `fastlane/Appfile`
- Create: `public/.well-known/assetlinks.json`, `public/.well-known/apple-app-site-association`
- Create: `src/lib/native/health.ts`, `src/lib/native/push.ts`, `src/lib/native/purchases.ts`, `src/lib/native/widget-bridge.ts`
- Create: `supabase/migrations/003_subscriptions_and_devices.sql`
- Create: `api/billing/revenuecat-webhook.ts`, `api/billing/sepay-webhook.ts`
- Create: `src/components/PaywallModal.tsx`

---

## Implementation Steps

1. Cài đặt Capacitor 7 cho Android & iOS, cấu hình Deep Link (`assetlinks.json`, `apple-app-site-association`), icon, splash screen và test đăng nhập Google/Strava qua `@capacitor/browser` trên máy thật.
2. Thiết lập GitHub Actions `macos-latest` + Fastlane để build & đẩy bản TestFlight đầu tiên từ máy Windows; song song build `.aab` Android trên Windows.
3. Tích hợp **Sign in with Apple**, **Apple HealthKit**, **Google Health Connect**, **Push Notifications (FCM/APNs)** và **Native Share / Camera Roll**.
4. Dựng **Home Screen Widgets** (WidgetKit + Android Glance) hiển thị tiến độ km tháng/năm.
5. Tích hợp **RevenueCat** (iOS/Android) + **SePay/Stripe** (Web) + màn hình `PaywallModal`, kiểm thử sandbox IAP đầy đủ, chạy Closed Testing Android (14 ngày) & TestFlight iOS, rồi phát hành chính thức lên **Google Play** và **App Store**.

---

## Todo

- [ ] Khởi tạo dự án Capacitor Android & iOS + Deep Linking + Icon/Splash
- [ ] Thiết lập GitHub Actions `macos-latest` + Fastlane build iOS TestFlight từ máy Windows
- [ ] Tích hợp Sign in with Apple, HealthKit (iOS), Health Connect (Android)
- [ ] Tích hợp Push Notifications (FCM + APNs) & Native Share / Save Camera Roll
- [ ] Dựng Home Screen Widget cho iOS (WidgetKit) & Android (Glance)
- [ ] Tích hợp RevenueCat (IAP) + SePay/Stripe (Web) + phát hành Google Play & App Store

---

## Success Criteria

- Ứng dụng được duyệt và phát hành công khai trên cả **Google Play** và **Apple App Store** với chung 1 tài khoản Supabase đồng bộ mượt với `runrecap.site`.
- Người dùng iPhone (Apple Watch) và Android (Garmin/Coros/Samsung) nhận được buổi tập tự động qua HealthKit / Health Connect hoặc Strava Webhook, nhận push notification và tạo xong content trong `< 15 giây`.
- Mua gói `RunRecap Pro` trên iOS, Android hoặc Web đều tự động kích hoạt tức thì trên mọi thiết bị đăng nhập cùng tài khoản.
