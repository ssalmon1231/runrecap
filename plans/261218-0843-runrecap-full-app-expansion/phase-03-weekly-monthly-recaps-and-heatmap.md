---
title: "Phase 3: Weekly & Monthly Recaps, PR Trophy & City Heatmap"
status: in-review
effort: "2w"
---

# Phase 3: Weekly / Monthly Recaps, Tủ Huy Hiệu PR & City Heatmap

## Implementation Status (2026-12-19)

Đã code xong: `src/studio/progress.ts` (tuần, tháng, chuỗi tuần, mục tiêu, PR), `src/studio/geo.ts` (gom khu vực, vùng riêng tư), `src/studio/recaps.ts` (vẽ thẻ), `src/components/RecapMaker.tsx`, `YearRecap.tsx`, `Progress.tsx`, `GoalSheet.tsx`; thẻ so sánh năm nằm trong `cards.js` nên trang tổng kết cũ cũng có.

**Khác với bản kế hoạch:** file nằm ở `src/studio/` thay vì `src/core/`; vùng ẩn được dời lệch tâm để lỗ trống trên poster không chỉ thẳng vào nhà; heatmap không có nền bản đồ.

**Còn mở:** mục tiêu năm mới lưu trên máy (`localStorage`), đồng bộ bảng `user_goals` khi có khóa Supabase; PR của buổi Strava tính theo cả buổi vì chưa có dữ liệu chi tiết; chưa có so sánh pace trung bình trong thẻ năm; chưa đo độ mượt của heatmap trên điện thoại thật; xuất 4K để Phase 5.

## Overview

Phase 3 biến RunRecap từ 1 mùa viral tháng 12 thành **64+ dịp tạo nội dung mỗi năm** (52 tuần + 12 tháng + các cột mốc phá PR & hoàn thành mục tiêu), đồng thời hoàn thiện **20% "Chỉ số biết kể chuyện"** để người dùng có lý do mở app kiểm tra tiến độ kể cả những ngày không đăng bài.

---

## Requirements

### 1. Weekly Recap (Nghi thức mỗi tối Chủ nhật — 52 lần/năm)
- [ ] Tự động tổng hợp tuần hiện tại (hoặc bất kỳ tuần nào trong lịch sử):
  - Tổng km, tổng thời gian, tổng độ cao, số buổi tập.
  - Biểu đồ 7 ngày `T2 → CN` (tô sáng ngày tập dài nhất).
  - `% tăng/giảm so với tuần trước` (chỉ số cảm xúc tạo động lực).
  - **Multi-Route Overlay:** ghép chồng hình dáng toàn bộ các đường chạy GPS trong tuần thành 1 tác phẩm đồ họa tối giản.
- [ ] Xuất ảnh `9:16` / `4:5` và tùy chọn video ngắn 6–8 giây.

### 2. Monthly Photo Dump & Lock Screen Wallpaper (12 lần/năm)
- [ ] **Monthly Photo Dump Card:** Lịch chấm 30/31 ngày của tháng + khung ghép **4 đến 6 ảnh kỷ niệm** người dùng chọn từ máy + tổng kết km/giờ/số tô phở đốt trong tháng.
- [ ] **Training Calendar Wallpaper (`9:19.5` chuẩn màn hình khóa điện thoại):** Tự tạo hình nền khóa hiển thị lưới ngày tập của tháng/năm kèm thanh tiến độ mục tiêu — nhắc nhớ RunRecap mỗi lần mở điện thoại.

### 3. Dashboard "20% Chỉ Số Biết Kể Chuyện" Trên Trang Chủ
- [ ] **Thanh tiến độ mục tiêu năm (`user_goals`):** Cho phép đặt mục tiêu km năm (VD: `1.000 km / 2026`), hiển thị `% hoàn thành`, dự báo ngày về đích, và trạng thái ngắn gọn (*"Đang sớm hơn tiến độ 14 km"* hoặc *"Cần thêm 18 km/tuần"*).
- [ ] **Chuỗi duy trì theo tuần (Weekly Streak):** Đếm số tuần liên tiếp có ít nhất 1 buổi tập — không gây áp lực gãy chuỗi vô lý như streak từng ngày.
- [ ] **Tủ Huy Hiệu PR (`1K / 5K / 10K / 21.1K / 42.2K`, Buổi dài nhất, Leo cao nhất):**
  - Tự động quét toàn bộ lịch sử (từ Strava + Vault) để tìm thành tích tốt nhất ở từng cự ly tiêu chuẩn.
  - Khi phát hiện buổi chạy mới phá kỷ lục cá nhân → gắn badge **"NEW PR 🏆"** nổi bật trên Trang chủ và mở sẵn **PR Celebration Card** chỉ cần 1 chạm để đăng khoe.

### 4. Personal City Heatmap Poster (Có Privacy Zone)
- [ ] Gom cụm tự động các tuyến đường GPS theo khu vực/thành phố (clustering theo tọa độ trung tâm, VD: Hồ Tây, Thủ Thiêm, Đà Lạt…).
- [ ] Vẽ chồng hàng trăm cung đường trên Canvas 2D với hiệu ứng **additive glow (`globalCompositeOperation = "lighter"`)** trên nền tối/bản đồ vector tối giản → xuất poster nghệ thuật `9:16` hoặc `4:5` (sẵn tùy chọn xuất 4K cho gói Pro ở Phase 5).
- [ ] **Privacy Zone (Bảo vệ địa chỉ nhà — bắt buộc):** Tự động cắt bỏ bán kính `200m` quanh điểm bắt đầu và điểm kết thúc của mỗi đường chạy (có thanh trượt tùy chỉnh `0m / 200m / 500m`) trước khi vẽ lên poster.

### 5. Year Recap v2 (Nâng cấp từ bản hiện tại)
- [ ] Chạy trực tiếp từ dữ liệu đã đồng bộ Strava / IndexedDB Vault (không còn bắt buộc tải file ZIP; giữ nhập ZIP như tùy chọn mở rộng cho người muốn nạp 5–10 năm lịch sử cũ).
- [ ] Thêm **Thẻ So Sánh Năm Nay vs Năm Ngoái (YoY Comparison Card)** tự động xuất hiện khi người dùng có dữ liệu từ ≥ 2 năm liên tiếp (`+34% km`, `+18 buổi tập`, thay đổi pace trung bình).

---

## Architecture

- **Mở rộng `src/core/stats.js`:** Thêm các hàm thuần (pure functions):
  - `weekStats(acts, weekStartDate, sport)` (kèm so sánh tuần trước).
  - `monthStats(acts, year, month, sport)`.
  - `detectPRs(acts)` (tính kỷ lục theo cự ly chuẩn `1K/5K/10K/HM/FM` với biên độ dung sai hợp lý, VD: `5K` xét buổi từ `4.95km–5.3km` hoặc từ best-effort streams).
  - `goalProgress(acts, goal)` (tính % hoàn thành, tốc độ hiện tại vs tiến độ lý tưởng theo ngày trong năm).
  - `yoyComparison(acts, year, sport)`.
- **Heatmap Renderer (`src/core/heatmap-canvas.ts`):**
  - Thuật toán gom cụm tọa độ nhanh (grid/radius clustering) lọc bỏ các tuyến ở quá xa khu vực đang chọn.
  - Hàm `trimPrivacyZone(pts, radiusMeters = 200)` cắt đầu/đuôi tuyến đường theo khoảng cách Haversine trước khi chiếu tọa độ lên Canvas 2D.

---

## Related Code Files

- Modify: `src/core/stats.js` (thêm `weekStats`, `monthStats`, `detectPRs`, `goalProgress`, `yoyComparison`)
- Modify: `src/core/cards.js`, `src/core/cards.css` (thêm thẻ YoY cho Year Recap v2)
- Create: `src/core/recap-canvas.ts` (Canvas 2D renderer cho Weekly Recap, Monthly Photo Dump, Lock Screen Wallpaper, PR Celebration Card)
- Create: `src/core/heatmap-canvas.ts` (City Heatmap clustering, Privacy Zone trimmer & glow renderer)
- Modify: `src/pages/HomePage.tsx`, `src/pages/RecapsPage.tsx`, `src/core/i18n.js`

---

## Implementation Steps

1. Mở rộng `src/core/stats.js` và viết bộ test kiểm tra tính chính xác của Weekly, Monthly, Streak, Goal Progress, PR Detection và YoY.
2. Xây `src/core/recap-canvas.ts` cho Weekly Recap, Monthly Photo Dump (ghép 4–6 ảnh), Lock Screen Wallpaper và PR Celebration Card.
3. Xây `src/core/heatmap-canvas.ts` có gom cụm thành phố và Privacy Zone `200m`, tối ưu vẽ mượt 300–500 tuyến đường trên mobile.
4. Nâng cấp `HomePage.tsx` hiển thị Goal Progress Card, Weekly Streak và Tủ huy hiệu PR (chạm vào bất kỳ huy hiệu nào để mở PR Card).
5. Nâng cấp `RecapsPage.tsx` gom gọn 4 mục: **Tuần này · Tháng này · City Heatmap · Tổng kết năm v2 (YoY)**.

---

## Todo

- [ ] Viết hàm thống kê `weekStats`, `monthStats`, `detectPRs`, `goalProgress`, `yoyComparison` trong `stats.js`
- [ ] Làm Weekly Recap Card & Monthly Photo Dump (ghép ảnh) + Lock Screen Wallpaper
- [ ] Dựng Dashboard mục tiêu năm, Weekly Streak & Tủ huy hiệu PR trên Trang chủ
- [ ] Xây Personal City Heatmap Poster có gom cụm khu vực & Privacy Zone 200m
- [ ] Nâng cấp Year Recap v2 chạy thẳng từ dữ liệu Strava + thêm thẻ so sánh YoY

---

## Success Criteria

- Người dùng xem được ngay Weekly Recap & Monthly Photo Dump từ dữ liệu Strava đã sync mà không cần thao tác nhập thêm.
- Khi có buổi chạy phá kỷ lục `5K/10K/HM/FM`, Trang chủ tự gắn badge PR và xuất được PR Celebration Card trong 1 chạm.
- City Heatmap render mượt trên điện thoại với > 200 tuyến đường và Privacy Zone cắt sạch điểm đầu/cuối quanh nhà người dùng.
- Year Recap v2 hiển thị chính xác thẻ so sánh YoY khi có dữ liệu từ 2 năm trở lên.
