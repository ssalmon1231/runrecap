---
title: "Phase 4: Dynamic Templates, Smart Notifications & Viral Growth"
status: in-progress
effort: "2-3w"
---

# Phase 4: Hệ Sinh Thái Template Động, Nhắc Nhở Thông Minh & Tăng Trưởng Viral

## Implementation Status (2026-12-19)

Đã làm các phần không cần khóa:
- **Chủ đề theo mùa** (Tết, 30/4 và 2/9, Trung thu, Giáng sinh, trail, về đích): `src/studio/templates.json`, `templates.ts`, `motifs.ts`. Danh sách có sẵn trong app; muốn thêm chủ đề không cần deploy thì đặt `VITE_TEMPLATES_URL` trỏ tới file cùng định dạng. Chủ đề mới chỉ dùng được 6 kiểu họa tiết có sẵn. Không mô phỏng logo hay nhận diện của giải chạy thật.
- **Thách đấu:** `src/lib/challenge.ts`, `src/components/ChallengeMaker.tsx`. Link chỉ chứa mục tiêu người gửi chọn, không có dữ liệu Strava.
- **Đọc ảnh chụp màn hình:** `src/lib/ocr.ts`, `ocr-parse.ts` (tesseract.js chạy trên máy, tải bộ đọc từ jsDelivr lần đầu). Mới thử bằng ảnh tự tạo, chưa đo mốc 85% trên ảnh thật.

**Còn mở:** nhạc nền thêm (cần file nhạc có giấy phép), thông báo đẩy, email và cron (cần khóa), đo phễu tăng trưởng.

## Overview

Phase 4 xây dựng các vòng lặp kéo người dùng quay lại một cách tự động và mở rộng tập người dùng mới mà **không cần cập nhật lại app trên Store mỗi tuần**:
1. Hệ thống **Template động từ Cloud** (ra mắt nhanh bộ khung theo mùa giải chạy Việt Nam, Tết, 30/4, Giáng sinh…).
2. Kho **nhạc nền bản quyền miễn phí** (5–8 bài) cho video.
3. **Smart Reminders (Web Push & Email)** đánh đúng thời điểm vàng (ngay sau khi chạy xong & 20h Chủ nhật), thiết kế sẵn payload thống nhất để gắn FCM/APNs ở Phase 5.
4. **Screenshot OCR (tùy chọn)** mở cửa cho người dùng Apple Watch / Garmin / Nike Run Club không nối Strava.
5. **Viral Challenge Link & Referral** tuân thủ nghiêm quy định bảo vệ dữ liệu của Strava API.

---

## Requirements

### 1. Hệ Thống Template Động Từ Cloud (Remote Template Registry)
- [ ] Thiết kế định dạng JSON mô tả template (`templates/manifest.json` lưu trên Supabase Storage / CDN) bao gồm: tên, nhóm (`sticker`, `photo`, `race`, `weekly`), bảng màu, tọa độ/bố cục layer, ảnh khung overlay PNG (nếu có), cờ `isPro`, thời gian hiển thị theo mùa.
- [ ] Phát hành sẵn bộ **Template Giải Chạy & Sự Kiện Việt Nam**:
  - Khung Finisher phong cách giải chạy phổ biến (VnExpress Marathon, Longbien Marathon, Techcombank HCMC Marathon, giải Trail, Tết Run, 30/4…).
  - Cho phép người dùng nhập nhanh **Tên giải chạy**, **Số BIB**, **Chip Time** để in lên poster.
- [ ] Cache manifest trong IndexedDB để mở offline vẫn dùng được đầy đủ template đã tải.

### 2. Mở Rộng Kho Nhạc Nền Royalty-Free (5–8 Track)
- [ ] Mở rộng `config.js` từ 1 bài (`music/tech-house.mp3`) lên danh sách 5–8 bài đa dạng vibe: *Upbeat Running (Tech House)*, *Morning Lofi*, *Synthwave Night Run*, *Epic Race Finish*, *Chill Acoustic* (toàn bộ tuân thủ Pixabay Content License / CC0 hoặc tự sinh, ghi credit rõ ràng).
- [ ] Tải lazy từng bài khi người dùng chọn nghe thử để không làm nặng gói cài đặt web/app.

### 3. Smart Notifications (Nhắc Nhở Đúng Thời Điểm Vàng)
- [ ] Tạo bảng `notification_prefs` và `push_subscriptions` trên Supabase (lưu cài đặt opt-in của từng user).
- [ ] **2 kịch bản nhắc nhở có tỷ lệ mở cao nhất (tôn trọng chống spam):**
  1. *Post-Workout Trigger:* Khi Strava Webhook nhận 1 buổi chạy mới (`>= 2 km`) → gửi thông báo *"Bạn vừa hoàn thành 8.5 km! Chạm để tạo Hóa đơn / Sticker ngay"* (dẫn thẳng vào `StudioPage` với buổi chạy đó).
  2. *Sunday Weekly Recap Trigger:* Cron job 20:00 tối Chủ nhật (giờ địa phương user) → chỉ gửi nếu user có ít nhất 1 buổi tập trong tuần: *"Tuần này bạn đã chạy 32.4 km — Xem Weekly Recap ngay"*.
- [ ] Phase 4 hỗ trợ **Web Push (VAPID)** cho PWA + **Email tóm tắt tùy chọn**; kiến trúc dispatcher tách riêng để Phase 5 chỉ cần cắm thêm **FCM (Android)** và **APNs (iOS)**.

### 4. Screenshot OCR (Tùy Chọn Cho Người Không Dùng Strava)
- [ ] Nút **"Quét từ ảnh chụp màn hình"** trong modal Thêm buổi tập: người dùng chọn ảnh chụp màn hình kết quả từ Nike Run Club, Apple Fitness, Garmin Connect, Coros hoặc máy chạy bộ.
- [ ] Dùng OCR nhẹ (chạy trên máy bằng Tesseract.js lazy-load hoặc Vision Edge API có giới hạn lượt/ngày) bóc tách tự động `Quãng đường`, `Thời gian`, `Pace`, `Ngày` → điền sẵn vào form Quick Input cho người dùng xác nhận 1 chạm.

### 5. Viral Challenge Link & Referral (Tuân Thủ Strava API Terms)
- [ ] Nâng cấp nút Challenge sẵn có trong `app.js` (`utm_source=challenge`):
  - **Lưu ý tuân thủ Strava API:** Tuyệt đối **không** đọc dữ liệu Strava từ DB của user A để hiển thị cho user B qua API chung.
  - Thay vào đó, khi user A chủ động bấm **"Thách đấu bạn bè"**, app tạo 1 **ảnh thẻ thách đấu** (hoặc link kèm thông số tổng gọn nhẹ do chính user chọn chia sẻ, VD: *"Thử thách tháng này: 100 km"*). Khi bạn bè mở link sẽ vào luồng tạo thẻ của chính họ để so kè trực tiếp trên màn hình cá nhân.
- [ ] Theo dõi phễu tăng trưởng (Umami / analytics ẩn danh): tỷ lệ mở link → đăng nhập/kết nối Strava → tạo content đầu tiên → chia sẻ.

---

## Architecture

- **Remote Template Engine (`src/core/template-registry.ts`):**
  - Tách cấu hình màu sắc, vị trí chữ, badge, khung overlay thành JSON schema chuẩn hóa cho `studio-canvas.ts` đọc và vẽ động.
  - Hỗ trợ fallback về bộ template mặc định đóng gói sẵn trong app nếu mất mạng.
- **Notification Dispatcher (`api/notifications/send.ts` & `api/cron/weekly-recap.ts`):**
  - Chạy qua Vercel Cron Jobs (bảo vệ bằng `CRON_SECRET`) và được gọi từ `api/strava/webhook.ts`.
  - Hỗ trợ đa kênh qua interface `ChannelAdapter`: `web-push`, `email`, và mở rộng `fcm`/`apns` ở Phase 5.

---

## Related Code Files

- Create: `supabase/migrations/002_templates_and_notifications.sql`
- Create: `src/core/template-registry.ts`
- Create: `api/notifications/send.ts`, `api/cron/weekly-recap.ts`, `api/ocr/parse-screenshot.ts`
- Create: `src/components/ScreenshotImportModal.tsx`, `src/components/NotificationSettings.tsx`
- Modify: `src/core/config.js` (mảng `MUSIC_TRACKS`), `src/core/studio-canvas.ts`, `api/strava/webhook.ts`, `vercel.json` (khai báo cron)

---

## Implementation Steps

1. Tạo schema `templates/manifest.json` trên Supabase Storage + cài đặt `template-registry.ts` tải động & cache offline; dựng bộ 4–6 template giải chạy VN.
2. Bổ sung 5–8 track nhạc royalty-free vào `music/` (lazy load) và nâng cấp bộ chọn nhạc trong Studio.
3. Tạo migration `002_templates_and_notifications.sql`, cài đặt Web Push (VAPID) + Cron Job 20h Chủ nhật + trigger từ Strava Webhook.
4. Cài đặt tính năng **Quét ảnh chụp màn hình (Screenshot OCR)** cho user ngoài Strava.
5. Nâng cấp Challenge Link & gắn tracking đo tỷ lệ giữ chân D7/D30 và số bài tạo mỗi tuần.

---

## Todo

- [ ] Xây Remote Template Registry tải động từ Supabase Storage + bộ template giải chạy VN
- [ ] Mở rộng kho nhạc nền royalty-free (5–8 bài) hỗ trợ lazy-load
- [ ] Cài đặt Smart Notifications (Post-Workout trigger + Sunday Weekly Recap Cron)
- [ ] Xây Screenshot OCR nhập nhanh từ ảnh chụp màn hình đồng hồ / NRC
- [ ] Nâng cấp Challenge Link tuân thủ Strava Terms + bảng đo retention D7/D30

---

## Success Criteria

- Thêm được 1 template giải chạy mới trên Supabase Storage và toàn bộ user thấy ngay trong app mà không cần deploy lại code hay duyệt lại app trên Store.
- User bật thông báo nhận được nhắc nhở sau khi chạy xong (< 2 phút từ lúc upload Strava) và vào 20h Chủ nhật, bấm vào mở đúng màn hình tạo content tương ứng.
- Ảnh chụp màn hình từ NRC / Garmin / Apple Fitness nhận diện đúng quãng đường & thời gian trong > 85% trường hợp chuẩn, cho phép chỉnh tay nhanh trong 2 giây.
