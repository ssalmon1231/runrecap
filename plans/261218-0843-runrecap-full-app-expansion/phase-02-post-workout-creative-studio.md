---
title: "Phase 2: Post-Workout Creative Studio"
status: in-review
effort: "2w"
---

# Phase 2: Post-Workout Creative Studio (Động Cơ Giữ Chân 3–5 Lần/Tuần)

## Implementation Status (2026-12-19)

Đã code xong trong `src/studio/` (`splits.ts`, `model.ts`, `draw.ts`, `stickers.ts`, `photos.ts`, `route-video.ts`, `encode.ts`, `text.ts`), `src/lib/share.ts` và `src/pages/StudioPage.tsx`.

**Khác với bản kế hoạch:** file nằm ở `src/studio/` thay vì `src/core/`; phần dò codec, nhạc và mã hóa âm thanh dùng lại từ `video.js` (chỉ thêm `export`).

**Còn mở:** split từng km của buổi Strava cần `/api/strava/streams` (chờ khóa); chưa test trên iPhone/Android thật; lưu ảnh/chia sẻ trong app native (`@capacitor/share`, Camera Roll) làm ở Phase 5.

## Overview

Đây là **trái tim của định vị 80% Content Studio**: ngay sau khi chạy bộ, đạp xe, bơi hoặc tập gym xong, buổi tập mới đã tự động nằm ở đầu **Trang chủ** nhờ Strava Webhook (hoặc vừa nạp lẻ `.fit/.gpx` / Quick Input 5s). Người dùng chỉ cần **chạm 1 lần vào buổi tập** để biến nó thành Sticker PNG trong suốt, ảnh Photo Overlay hoặc Video 10s vẽ đường chạy đẹp vượt trội so với ảnh chia sẻ mặc định của Strava/Garmin.

---

## Requirements

### 1. Luồng 1 Chạm Từ Buổi Chạy Mới Nhất
- [ ] Trên tab `Trang chủ`, thẻ nổi bật trên cùng luôn hiển thị **Buổi tập gần nhất** (từ Strava Auto-Sync / Vault) kèm nút CTA **"Tạo ảnh / Sticker ngay"**.
- [ ] Khi mở buổi tập trong Studio:
  - Hiển thị ngay tức thì bằng dữ liệu tổng + `summary_polyline` có sẵn (không bắt chờ).
  - Chạy ngầm lazy-fetch `/api/strava/streams/[id]` (hoặc đọc trackpoints từ `.fit/.gpx/.tcx`) để bổ sung **split pace từng km** và **biểu đồ độ cao (elevation profile)** nếu template cần.

### 2. Chế Độ 1 — Transparent Stats Sticker (PNG Nền Trong Suốt RGBA)
- [ ] Xuất ảnh `PNG` có kênh alpha trong suốt sạch 100% để dán trực tiếp lên ảnh/video bất kỳ trong Instagram Story, TikTok, Facebook Story hoặc CapCut.
- [ ] **5 kiểu bố cục sticker:**
  1. *Minimalist Stack* (Quãng đường lớn + Pace + Thời gian xếp dọc gọn kiểu editorial).
  2. *Horizontal Glass Bar* (thanh ngang bán trong suốt đặt đáy ảnh).
  3. *Neon GPS Route + Pace* (nét vẽ đường chạy phát sáng + 3 chỉ số chính).
  4. *Heart Rate & Splits* (nhịp tim TB + chuỗi split nhanh nhất).
  5. *Vietnamese Fun Equivalence* (*"= 1,5 tô phở 🍜"* / *"2 ly trà sữa 🧋"*).

### 3. Chế Độ 2 — Photo Overlay Card (`9:16` Story, `4:5` Feed, `1:1` Square)
- [ ] Chọn ảnh chụp sau buổi tập (xử lý 100% trên thiết bị, hỗ trợ **kéo/zoom đa điểm trên cảm ứng** hoặc chuột để căn chủ thể).
- [ ] Phủ gradient bảo vệ chữ thông minh (tự động điều chỉnh độ tối vùng chữ) + đặt thông số & đường chạy GPS.
- [ ] **6 template thiết kế cao cấp:**
  1. *Hóa Đơn Chạy Bộ (Workout Receipt)* — phong cách hóa đơn nhiệt siêu viral trên Threads & group chạy bộ VN (liệt kê ngày, giờ, từng km split hoặc tổng quãng đường, calo quy đổi ra tô phở / bánh mì / trà sữa, mã vạch `runrecap.site`).
  2. *Editorial Magazine* — số km cỡ lớn kiểu bìa tạp chí thể thao.
  3. *Race Finisher / PR Poster* — dành riêng ngày chạy giải / phá PR (`5K / 10K / HM / FM`), có trường nhập tên giải & số BIB tùy chọn.
  4. *Track Minimal* — sạch, tinh tế kiểu SHUTT / Strava Pro overlay.
  5. *Split Bars & Elevation* — biểu đồ pace từng km + đường cong độ cao dọc quãng đường.
  6. *Retro Polaroid / Film Frame* — khung ảnh phim kèm ghi chú cảm xúc ngắn.

### 4. Chế Độ 3 — Single-Activity Animated Route Video (MP4 `9:16` 8–12 Giây)
- [ ] Dựng video ngắn cho 1 buổi tập: tia sáng vẽ dần cung đường GPS từ km 0 tới đích trên nền ảnh của người dùng (hoặc nền tối theo theme), đồng bộ bộ đếm số km, pace và độ cao tăng dần + nhạc nền.
- [ ] Hỗ trợ chọn đoạn nhạc nền (tái dùng cơ chế slider chọn đoạn nhạc từ `app.js`).

### 5. Tùy Chỉnh Nhanh 1 Chạm & Chia Sẻ Đa Nền Tảng
- [ ] Bật/tắt từng chỉ số (Pace, Nhịp tim, Độ cao, Calo, Ngày/Giờ, Bản đồ GPS), đổi bảng màu chữ (Trắng / Đen / Cam Strava / Lime Neon / Vàng Gold), đổi tỉ lệ khung (`9:16`, `4:5`, `1:1`).
- [ ] Watermark tinh tế `runrecap.site` (miễn phí; sẵn cờ `hideWatermark` cho gói Pro ở Phase 5).
- [ ] Nút **Chia sẻ nhanh 1 chạm**: dùng Web Share API (`navigator.share({ files })`) trên Web/PWA và sẵn adapter `@capacitor/share` / lưu Camera Roll cho Android & iOS.

---

## Architecture

- **Canvas-First Compositor (`src/core/studio-canvas.ts`):**
  - Vẽ trực tiếp bằng **HTML5 2D Canvas API** (kết hợp font `Barlow Condensed` & `Be Vietnam Pro` sau `document.fonts.ready`).
  - **Ưu điểm vượt trội so với `html-to-image`:**
    1. Xuất Sticker PNG trong suốt (`canvas.toBlob("image/png")`) trong `< 50ms`, không bị viền trắng/nền đen trên Safari.
    2. Live preview 60fps khi kéo/zoom ảnh nền trên điện thoại.
    3. Giới hạn kích thước ảnh đầu vào (resize ảnh upload về max `2160px`) để tránh tràn RAM trên iOS Safari / WKWebView.
    4. Nối thẳng frame Canvas 2D vào `VideoEncoder` (WebCodecs + `mp4-muxer.mjs`) để xuất video 10s dưới `< 6 giây` (có fallback `MediaRecorder` hoặc xuất ảnh GIF/WebM nhẹ nếu trình duyệt cũ thiếu WebCodecs).
- **Split Calculator (`src/core/splits.ts`):**
  - Tính pace từng km (hoặc dặm), tốc độ trung bình, km nhanh nhất và mảng độ cao rút gọn từ mảng điểm `[lat, lon, ele, time]` (từ Strava streams hoặc file `.fit/.gpx/.tcx`).
  - Có fallback gọn đẹp khi hoạt động chỉ có tổng số (từ `activities.csv` hoặc Quick Input).

---

## Related Code Files

- Create: `src/core/splits.ts` (tính split pace, elevation profile, fastest km từ GPS trackpoints/streams)
- Create: `src/core/studio-canvas.ts` (Canvas 2D renderer cho 5 Sticker + 6 Photo Overlay + 3 tỉ lệ khung)
- Create: `src/core/video-route.ts` (xuất MP4 10s vẽ đường chạy GPS động, tái dùng `vendor/mp4-muxer.mjs`)
- Create: `src/lib/share.ts` (wrapper thống nhất Web Share API / Download / Capacitor Share)
- Update: `src/pages/StudioPage.tsx`, `src/pages/HomePage.tsx`, `src/core/i18n.js`

---

## Implementation Steps

1. Viết `src/core/splits.ts` xử lý cả dữ liệu Strava streams lẫn trackpoints từ `parse.js`, có fallback sạch khi thiếu timestamp/elevation.
2. Xây dựng engine `src/core/studio-canvas.ts` hỗ trợ pan/zoom ảnh nền trên touch & mouse, hiển thị nền caro checkerboard khi ở chế độ Sticker trong suốt.
3. Hoàn thiện 5 mẫu Transparent Sticker và 6 mẫu Photo Overlay (ưu tiên hoàn thiện độ sắc nét typography cho *Hóa Đơn Chạy Bộ*, *Editorial Magazine* và *Race Finisher*).
4. Xây dựng `src/core/video-route.ts` render MP4 `1080×1920` 30fps dài 8–12 giây kèm nhạc nền, test kỹ giới hạn RAM trên iPhone Safari & Android Chrome.
5. Nối luồng 1 chạm từ danh sách buổi tập trên `HomePage` → `StudioPage` → `share.ts` (Share/Save 1 chạm).

---

## Todo

- [ ] Viết `splits.ts` tính split pace từng km & biểu đồ độ cao từ Strava streams / FIT / GPX
- [ ] Xây 5 mẫu Transparent PNG Stats Sticker (RGBA) trên Canvas 2D
- [ ] Xây 6 mẫu Photo Overlay (`9:16`, `4:5`, `1:1`) hỗ trợ kéo/zoom ảnh cảm ứng
- [ ] Xây `video-route.ts` xuất MP4 10s vẽ đường chạy GPS động + nhạc nền
- [ ] Tích hợp luồng 1 chạm từ Trang chủ & Share 1 chạm sang TikTok / IG / FB / Zalo

---

## Success Criteria

- Xuất Sticker PNG nền trong suốt chuẩn RGBA, dán vào Instagram Story / TikTok / CapCut không có viền trắng hay nền đen.
- Xuất ảnh Photo Overlay `1080×1920` hoặc `1080×1350` trong `< 100ms` trên cả iOS Safari và Android Chrome.
- Video vẽ đường chạy 10s render hoàn tất dưới `< 6 giây` trên thiết bị có WebCodecs, không crash tab trên iPhone.
- Từ lúc mở app sau buổi chạy đến lúc có ảnh/sticker sẵn sàng đăng mất `< 15 giây`.
