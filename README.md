# RunRecap

Tổng kết năm thể thao miễn phí từ file export Strava. Chạy 100% trong trình duyệt: file zip được đọc trên máy người dùng, không tải lên đâu cả. Giao diện song ngữ Việt / Anh.

Free year-in-sport recap cards from a Strava bulk export. Runs entirely in the browser.

## Có gì

- 10 thẻ story 1080 × 1920 kiểu Wrapped: Mở đầu, Quãng đường, Thời gian, Môn số 1 (top 5), Tháng bùng cháy nhất, Lịch tập (chuỗi, kỳ nghỉ dài nhất, % tuần có tập), Hành trình dài nhất (bản đồ), Nhịp sinh hoạt (chim sớm / cú đêm), Quy đổi vui (Hà Nội → TP.HCM, tô phở, nhịp tim, Fansipan…), Tổng kết.
- Trình chiếu story có hiệu ứng: số chạy, biểu đồ mọc, vẽ đường đi, chuyển cảnh hình tròn. Chạm trái/phải, giữ để dừng, phím mũi tên.
- Xuất video MP4 9:16 (WebCodecs + mp4-muxer) kèm nhạc nền tự tạo bằng Web Audio, không dính bản quyền. Trình duyệt không có WebCodecs thì quay thời gian thực bằng MediaRecorder.
- 5 theme màu (`themes.js`), chữ trên thẻ tiếng Việt hoặc tiếng Anh, tách riêng với ngôn ngữ giao diện.
- Trang chủ có nền động (đường GPS tự vẽ, `bg.js`) và điện thoại chạy story mẫu.

## Đọc được những export nào

- Export tiếng Anh, tiếng Việt và các ngôn ngữ khác: tên cột bị dịch thì đọc theo vị trí cột chuẩn của Strava, rồi kiểm tra lại bằng nội dung.
- Ngày kiểu `Dec 12, 2025, 7:00:00 PM`, `12 thg 12, 2025, 7:00:00 CH`, `12.12.2025, 19:00:00`, `2025/12/12`, `12 déc. 2025`, `2025年12月12日`…
- Số kiểu `1,234.5` và `1.234,5`; file có BOM, dấu `;`; zip có thư mục lồng, zip nằm trong zip, zip > 4 GB (ZIP64).
- Thiếu hoặc hỏng `activities.csv`: đọc thẳng các file `.fit/.gpx/.tcx(.gz)`.
- Có thể chọn riêng file `activities.csv`.

Giờ trong `activities.csv` là UTC; web đổi sang múi giờ của trình duyệt để tính ngày và giờ trong ngày.

## Chạy thử

```
python3 -m http.server 8765
```

Mở http://localhost:8765. Tạo export giả để test: `node tools/make_fake_export.mjs test.zip vi --nested` (ngôn ngữ: `en`, `vi`, `de`; thêm `--nocsv` để test trường hợp thiếu CSV).

## Đăng lên mạng

Đây là web tĩnh, không cần build. Kéo cả thư mục lên Vercel, Netlify, Cloudflare Pages hoặc GitHub Pages là chạy. Đổi tên web và đường dẫn in trên ảnh trong `config.js`. Sau khi có địa chỉ web, sửa `og:image` và `twitter:image` trong `index.html` thành đường dẫn đầy đủ (ví dụ `https://runrecap2026.vercel.app/img/og.jpg`) để ảnh xem trước hiện khi chia sẻ link lên Facebook, Zalo, Messenger. Ảnh QR ủng hộ nằm ở `img/donate.png`, bật/tắt trong `config.js`.

## Giấy phép

Code: MIT (xem `LICENSE`). Thư viện trong `vendor/` và font trong `fonts/` giữ giấy phép riêng. Code được viết mới, không lấy từ dự án nào khác.

Không liên kết với Strava. Strava là thương hiệu của Strava, Inc.
