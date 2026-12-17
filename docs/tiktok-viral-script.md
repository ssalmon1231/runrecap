# Chiến Lược & Kịch Bản Video TikTok Viral — RunRecap

Tài liệu tổng hợp nghiên cứu xu hướng TikTok viral hiện tại cho nhóm sản phẩm web/app thể thao & cộng đồng runner Việt Nam (`#chaybo`, `#strava`), công thức giữ chân người xem (retention engineering), kịch bản chi tiết từng giây và hướng dẫn sử dụng bộ script tự động dựng video `1080×1920` (có giọng đọc tiếng Việt, hiệu ứng âm thanh và nhạc nền).

---

## 1. Nghiên cứu xu hướng & Công thức TikTok Viral áp dụng cho RunRecap

### 1.1. Insight cốt lõi của cộng đồng Runner / Strava Việt Nam
1. **Nỗi đau Paywall (Pain-Point & Controversy Trigger):** Cuối năm là mùa "flex" thành tích thể thao (*Year in Sport* / *Strava Wrapped*), nhưng Strava khóa tính năng tổng kết năm sau gói trả phí (Subscription). Người dùng miễn phí rất muốn bắt trend khoe tổng km nhưng bị chặn ngay bước xem tổng kết.
2. **Tâm lý tự hào & "bóc phốt" bản thân bằng con số địa phương hóa:** Cộng đồng chạy bộ Việt Nam cực thích chia sẻ các con số vừa tự hào vừa hài hước gần gũi văn hóa Việt: *"Đốt bao nhiêu tô phở"*, *"Chạy bằng mấy lần xuyên Việt Hà Nội → TP.HCM"*, *"Leo mấy đỉnh Fansipan"*, *"Hệ Chim Sớm 5h sáng hay Cú Đêm"*.
3. **Ngại đăng nhập / sợ lộ dữ liệu tài khoản:** RunRecap giải quyết triệt để nhờ chạy **100% ngay trên trình duyệt**, chỉ thả file zip export vào là ra ngay 10 thẻ story & video MP4 9:16 mà không cần đăng nhập hay tải dữ liệu lên server.

### 1.2. Công thức cấu trúc Viral App Demo (30 giây — Tối ưu Completion Rate & Loop)

| Giai đoạn | Thời lượng | Nguyên tắc Retention | Áp dụng vào RunRecap |
| :--- | :--- | :--- | :--- |
| **1. First-Frame Hook** | `0.0s – 3.5s` | Không mở đầu bằng logo. Đánh thẳng vào nỗi đau trong 1.5s đầu kèm hiệu ứng thị giác đối lập (Pattern Interrupt). | Màn hình *"Year in Sport 🔒 Yêu cầu gói trả phí"* bị gạch chéo đỏ + rung chấn chuyển cảnh. |
| **2. The Turn & Micro-Payoff** | `3.5s – 8.2s` | Thao tác UI tốc độ 1.3x–1.5x, thấy kết quả tức thì (thanh tiến trình nhảy 100%). | File `export_strava.zip` bay thẳng vào ô thả của **RunRecap**, nhảy `100% · 237 hoạt động` trong tích tắc. |
| **3. Core Value Showcase** | `8.2s – 15.8s` | Đổi khung hình mỗi `1.8s – 2.5s` (Visual Pattern Interrupt): số đếm chạy, bản đồ tự vẽ, heatmap sáng dần. | Lướt nhanh 3 thẻ đắt giá nhất: **Quãng đường (`2.148 km`)** → **Bản đồ cung đường dài nhất (`21,3 km`)** → **Lịch tập 365 ngày & Chuỗi 19 ngày**. |
| **4. Viral Differentiator** | `15.8s – 22.8s` | Yếu tố kích thích bình luận & tag bạn bè ("Chỉ số độc lạ Strava không có"). | Thẻ **Nhịp sinh hoạt (`Chim sớm` — 58 lần dậy trước 6h)** + Thẻ **Quy đổi vui** nhảy sticker: **tô phở đã đốt**, **lần Hà Nội → TP.HCM**, **lần leo Fansipan**. |
| **5. Feature Climax & Trust** | `22.8s – 28.0s` | Hiệu ứng biến đổi màu liên hoàn + giải tỏa rào cản bảo mật. | Thẻ **Tổng kết có ảnh cá nhân** nháy đổi mượt qua **5 theme màu**, thanh xuất **MP4 9:16 + nhạc nền** chạm 100%, huy hiệu **100% xử lý trên máy**. |
| **6. Frictionless CTA & Loop** | `28.0s – 32.5s` | Kêu gọi hành động rõ địa chỉ web, kết câu nối mượt về giây `0.0s` để tăng >100% thời lượng xem. | Xòe quạt bộ thẻ 9:16 rực rỡ + địa chỉ **`runrecap.site`** nổi bật kèm lời kêu gọi lưu & chia sẻ cho hội chạy bộ. |

### 1.3. Quy chuẩn Vùng An Toàn TikTok (Safe Zone `1080×1920`)
- **Tránh vùng trên cùng (`0 – 220 px`):** Thanh tab *Đang Follow / Đề xuất* và ô tìm kiếm.
- **Tránh vùng dưới cùng (`1380 – 1920 px`):** Tên tài khoản, mô tả bài đăng nhiều dòng, tên nhạc đang chạy.
- **Tránh cột nút bên phải (`x: 880 – 1080 px`, từ `y: 840 px` trở xuống):** Avatar, Tim, Bình luận, Lưu, Chia sẻ.
- **Vị trí đặt phụ đề Karaoke động:** Đặt gọn trong khung `x: 80 – 900 px`, `y: 1210 – 1350 px`, chữ đậm viền tương phản cao, tô sáng từ khóa quan trọng bằng màu cam `#FC4C02` và xanh lime `#C6F432`.

---

## 2. Kịch bản chi tiết (Storyboard & Voiceover)

| Cảnh | Hình ảnh trên màn hình (9:16) | Lời thoại (Voiceover tiếng Việt) | Phụ đề nổi bật & SFX |
| :--- | :--- | :--- | :--- |
| **Cảnh 1: Hook** | Thẻ *"Year in Sport"* bị khóa mờ với ổ khóa cam & nhãn *"Yêu cầu trả phí"*. Đóng dấu **`KHÔNG CẦN TRẢ PHÍ!`** đập mạnh làm vỡ lớp khóa. | *"Chạy cả năm trời trên Strava, mà cuối năm xem tổng kết lại bắt trả phí?"* | Bass hit + tiếng kính/khóa bật mở. Từ khóa: **BẮT TRẢ PHÍ?** |
| **Cảnh 2: Giải pháp 3 giây** | Giao diện **RunRecap** trên khung trình duyệt tối giản. Chuột kéo file `export_strava.zip` thả vào vòng tròn cam, thanh đọc file vụt lên **237 hoạt động**. | *"Khoan mua vội! Chỉ cần thả file zip Strava vào RunRecap, miễn phí một trăm phần trăm!"* | Swoosh + UI Pop. Từ khóa: **RUNRECAP · MIỄN PHÍ 100%** |
| **Cảnh 3: Flex số liệu & Bản đồ** | Chuyển nhanh 3 thẻ thật từ engine RunRecap: (1) Tổng km đếm nhảy lên mạnh mẽ + độ cao leo; (2) Bản đồ GPS cung đường Half Marathon Hà Nội tự vẽ sáng rực; (3) Lịch chấm 365 ngày & streak. | *"Chưa tới ba giây, nhận ngay mười thẻ story cực cháy: từ tổng số ki-lô-mét, bản đồ cung đường dài nhất, đến chuỗi ngày tập liên tiếp."* | Beat drop nhạc Tech House + tiếng tích tắc số chạy. |
| **Cảnh 4: Chỉ số độc lạ gây bão comment** | Thẻ **Nhịp sinh hoạt** xoay biểu đồ đồng hồ 24h chốt danh hiệu **"CHIM SỚM"**, cắt nhanh sang thẻ **Quy đổi tương đương** với loạt sticker nghiêng bật nảy: *tô phở đã đốt*, *lần Hà Nội → TP.HCM*, *lần leo Fansipan*. | *"Đỉnh nhất là mấy chỉ số siêu lầy: xem bạn hệ Chim Sớm hay Cú Đêm, đã đốt bao nhiêu tô phở, chạy bằng mấy lần xuyên Việt!"* | Pop-pop liên hoàn theo từng sticker. Từ khóa: **TÔ PHỞ · XUYÊN VIỆT** |
| **Cảnh 5: 5 Theme & Xuất MP4 bảo mật** | Thẻ **Tổng kết năm** kèm ảnh runner tự động lướt đổi qua **5 theme màu** (*Cam lửa → Neon → Đại dương → Hoàng hôn → Đen trắng*), thanh xuất **Video MP4 9:16** báo `100% ✓` và nhãn *Riêng tư tuyệt đối*. | *"Đổi năm theme màu một chạm, gắn ảnh cá nhân, rồi tải thẳng video MP4 kèm nhạc nền. Dữ liệu xử lý ngay trên máy, không lo lộ thông tin!"* | Click-snap theo nhịp đổi màu + Chime hoàn tất. |
| **Cảnh 6: CTA & Loop** | Bộ thẻ xòe quạt 3D phía sau hộp địa chỉ lớn **`runrecap.site`**, các badge *Miễn phí · Không đăng nhập · Xuất MP4 9:16* sáng rõ trong vùng an toàn. | *"Vào ngay runrecap chấm site làm miễn phí và khoe với hội chạy bộ ngay nhé!"* | Nhạc nền dâng lên bắt nhịp rồi kết gọn để nối mượt về Cảnh 1. |

---

## 3. Bộ Caption & Hashtag đăng TikTok gợi ý

**Phương án 1 (Đánh vào nỗi đau miễn phí — Tối ưu Lưu & Chia sẻ):**
> Chạy hộc bơ cả năm mà cuối năm bị khóa tổng kết thì vào ngay chiếc web miễn phí này nha anh em runner 🏃‍♂️🔥 Không cần đăng nhập, thả file zip Strava vào 3 giây là ra nguyên bộ 10 thẻ story + video MP4 có sẵn nhạc nền, biết luôn năm qua đốt bao nhiêu tô phở 🍜
> 👉 Web miễn phí: **runrecap.site**
> `#RunRecap` `#chaybo` `#strava` `#runnervietnam` `#tongketnam` `#marathon` `#chaybomoingay` `#xuhuong`

**Phương án 2 (Kích thích bình luận / Flex thành tích):**
> Năm nay anh em đốt được bao nhiêu tô phở rồi? 🍜😂 Mình thuộc hệ Chim Sớm dậy trước 6h sáng nha! Vào `runrecap.site` xuất video tổng kết Strava miễn phí rồi thả con số của mọi người xuống comment nào 👇🔥
> `#RunRecap` `#stravawrapped` `#yearinsport` `#chaybo` `#dapxe` `#trailrunning` `#tongketnam2026`

**Mẹo đăng để dễ cắn đề xuất:**
1. **Ghim bình luận đầu tiên (Pinned Comment):** *"Link cho anh em đỡ phải gõ: runrecap.site — Mở trên máy tính tải file zip từ Strava làm 3 giây là xong nha! Ai chưa biết cách lấy file zip trên web có sẵn video hướng dẫn 26s luôn."*
2. **Chọn ảnh bìa (Cover Frame):** Chọn khung hình giây thứ `1.2s` (cảnh khóa trả phí bị gạch đỏ) hoặc giây thứ `20s` (thẻ sticker đốt hàng trăm tô phở) kèm chữ bìa ngắn: *"Tổng kết Strava MIỄN PHÍ 🔥"*.

---

## 4. Chạy lại Script tạo video bất cứ lúc nào

Toàn bộ pipeline tạo video nằm trong `tools/` (đã nằm trong `.vercelignore` nên không làm nặng bản deploy Vercel):

```powershell
# Mặc định dùng giọng nam tự nhiên 'Hải Đăng' (VieNeu-TTS v3 ONNX)
python tools/make_tiktok_viral.py

# Hoặc đổi sang giọng nữ tự nhiên 'Trúc Ly', giọng review 'Adam bựa', giọng miền Nam 'Adam'...
python tools/make_tiktok_viral.py --voice "Trúc Ly" --speed 1.05
```

Script tự động thực hiện trọn gói:
1. Sinh giọng đọc AI tiếng Việt bản địa tự nhiên như người thật bằng **VieNeu-TTS v3 ONNX** (thu liền mạch từng cảnh để giữ nhịp thở & ngữ điệu tự nhiên, tự dò khe nghỉ dấu câu để khớp phụ đề tới từng mili-giây).
2. Tổng hợp hiệu ứng âm thanh (SFX: bass hit, swoosh, pop, click, chime) và trộn với nhạc nền `music/tech-house.mp3` có **auto-ducking** (tự hạ nhạc khi có giọng nói và nâng nhạc ở nhịp chuyển cảnh/outro).
3. Khởi chạy trình duyệt Chrome headless kết xuất từng khung hình `1080×1920 @ 30fps` sử dụng trực tiếp engine thẻ thật (`cards.js`, `themes.js`, `stats.js`, `fonts.css`, `cards.css`) của RunRecap.
4. Ghép video H.264 High Profile + âm thanh AAC 192 kbps chuẩn TikTok ra file `assets/videos/runrecap-tiktok-viral.mp4`.


---

## 5. Video #2 — Hướng Dẫn Lấy File Zip Strava Trên Điện Thoại (Tối Ưu Lượt Lưu / Save)

### 5.1. Mục tiêu chiến lược của Video #2
- **Gỡ nút thắt chuyển đổi lớn nhất từ Video #1:** 90%+ người xem TikTok lướt bằng điện thoại, khi mở **App Strava** không thấy nút xuất dữ liệu nên bỏ cuộc.
- **Khai thác thuật toán Lưu video (Save / Bookmark):** Vì sau khi bấm `Request download`, người dùng phải **chờ Strava gửi email** (vài phút đến vài giờ), kịch bản cài 2 điểm nhắc **Lưu video** tự nhiên ở đầu và cuối để họ lưu lại làm theo khi có mail — đẩy chỉ số *Save Rate* lên rất cao.

### 5.2. Bộ Caption & Bình luận ghim khi đăng Video #2

**Caption đăng TikTok (ngắn, trực diện, kích Lưu video):**
> Giải đáp cho nhiều anh em hỏi nhất ở clip trước: Mở app Strava trên điện thoại sẽ KHÔNG có nút tải dữ liệu nha! 🏃‍♂️📱
> Làm đúng 4 bước trên trình duyệt Safari/Chrome trong 25 giây này là lấy được file zip, thả vào **runrecap.site** 3 giây ra ngay 10 thẻ Story + Video tổng kết năm miễn phí!
> 🔖 **Lưu video lại** để lát có email từ Strava mở ra làm theo liền nhé!
> `#RunRecap` `#strava` `#chaybo` `#runnervietnam` `#tongketnam` `#marathon` `#dapxe` `#meohay`

**Bình luận đầu tiên (Ghim ngay khi đăng):**
> Gõ sẵn 2 địa chỉ cho anh em đỡ phải tìm:
> 1️⃣ Trang lấy file zip Strava (mở bằng Safari/Chrome, đừng mở bằng app): **strava.com/account**
> 2️⃣ Trang tạo video tổng kết miễn phí khi có file zip: **runrecap.site**
> Anh em nào làm trên iPhone bị tự nhảy sang app Strava thì **ấn giữ link → chọn Mở trong tab mới** là được 100% nha!

**Mẹo đăng nối sóng Video #1 (8k view):**
- Vào Video #1 đang 8k view, chọn 1 bình luận hỏi *"Làm sao lấy file zip vậy bạn?"* hoặc *"Điện thoại làm được không?"* → bấm nút **Quay video trả lời (Reply with video) → Tải lên Video #2** từ thư viện máy!
- Cách này giúp TikTok gắn thẳng nhãn bình luận thật lên màn hình và **kéo lưu lượng qua lại 2 chiều** giữa Video #1 và Video #2.

### 5.3. Lệnh xuất lại Video #2

```powershell
python tools/make_tiktok_video2.py
# Hoặc đổi sang giọng nữ 'Trúc Ly':
python tools/make_tiktok_video2.py --voice "Trúc Ly" --speed 1.07
```
