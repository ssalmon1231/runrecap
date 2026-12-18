<p align="center">
  <img src="img/icon.svg" width="96" height="96" alt="RunRecap logo">
</p>

<h1 align="center">RunRecap</h1>

<p align="center">
  <b>Tổng kết năm thể thao miễn phí, chạy ngay trong trình duyệt.</b><br>
  Thả file export tài khoản Strava vào, nhận 10 thẻ story và video 9:16 để đăng TikTok, Reels, Story.
</p>

<p align="center">
  <a href="https://runrecap.site/"><b>👉 Dùng thử: runrecap.site</b></a>
  &nbsp;·&nbsp;
  <a href="#english">English</a>
</p>

<p align="center">
  <img src="docs/landing.jpg" alt="Trang chủ RunRecap" width="900">
</p>

## Tính năng

- **10 thẻ story 1080 × 1920**: Mở đầu, Quãng đường, Thời gian, Môn số 1 (top 5), Tháng bùng cháy nhất, Lịch tập (chuỗi dài nhất, kỳ nghỉ dài nhất, % tuần có tập), Hành trình dài nhất (có bản đồ đường đi), Nhịp sinh hoạt (chim sớm hay cú đêm), Quy đổi vui (Hà Nội → TP.HCM, tô phở, lần leo Everest…), Tổng kết.
- **Story có hiệu ứng**: số chạy, biểu đồ mọc, vẽ đường đi, chuyển cảnh. Chạm trái/phải, giữ để dừng, hoặc dùng phím mũi tên.
- **Xuất video MP4 9:16** cho cả bộ thẻ hoặc từng thẻ. Có thể bật nhạc nền (bài "Tech House" của aurec trên Pixabay), nghe thử ngay khi chỉnh và kéo thanh để chọn đoạn nhạc.
- **Tải ảnh PNG** từng thẻ hoặc cả bộ.
- **5 theme màu**, chữ trên thẻ tiếng Việt hoặc tiếng Anh, đơn vị km hoặc dặm, lọc theo năm và theo môn.
- **Ảnh riêng của bạn** trên thẻ cuối, chỉ xử lý trên máy.
- **Giao diện song ngữ** Việt / Anh, dùng tốt trên điện thoại.

<p align="center">
  <img src="docs/cards.jpg" alt="10 thẻ story mẫu" width="900">
</p>

<p align="center">
  <img src="docs/studio.jpg" alt="Màn hình chỉnh thẻ trên máy tính" width="900">
</p>

<p align="center">
  <img src="docs/mobile.jpg" alt="Giao diện trên điện thoại" width="700">
</p>

## Quyền riêng tư

Toàn bộ việc đọc file và dựng thẻ diễn ra **trong trình duyệt của bạn**. File zip, ảnh và dữ liệu hoạt động không được tải lên máy chủ nào, và web không lưu lại gì sau khi bạn đóng tab. Web chỉ dùng Vercel Web Analytics, Speed Insights và Umami để đếm ẩn danh lượt xem và số lần các nút chính được bấm (chỉ tên hành động và vài thông tin chung như bộ màu), không dùng cookie. Chi tiết ở [privacy.html](privacy.html).

## Lấy file export

1. Đăng nhập strava.com trên trình duyệt (ứng dụng điện thoại không có chức năng này).
2. Vào **Settings → My Account**, hoặc mở thẳng `https://www.strava.com/account`.
3. Kéo xuống gần cuối trang, ở mục **Download your account** bấm **Get Started**, rồi **Request Your Archive**.
4. Chờ email (thường vài phút đến vài giờ) và tải file zip về.
5. Mở [RunRecap](https://runrecap.site/) và thả file zip vào.

Nếu máy đã giải nén file zip, bạn có thể chọn riêng file `activities.csv`.

## Đọc được những file nào

- Export tiếng Anh, tiếng Việt, tiếng Đức và các ngôn ngữ khác. Nếu tên cột bị dịch, web đọc theo vị trí cột chuẩn rồi kiểm tra lại bằng nội dung.
- Nhiều kiểu ngày: `Dec 12, 2025, 7:00:00 PM`, `12 thg 12, 2025, 7:00:00 CH`, `12.12.2025, 19:00:00`, `2025/12/12`, `12 déc. 2025`, `2025年12月12日`…
- Số kiểu `1,234.5` và `1.234,5`, file có BOM hoặc dấu `;`.
- Zip có thư mục lồng, zip nằm trong zip, zip lớn hơn 4 GB (ZIP64). Web chỉ đọc phần cần dùng nên file vài GB vẫn mở trong vài giây.
- Thiếu `activities.csv` thì web đọc thẳng các file `.fit`, `.gpx`, `.tcx` (kể cả `.gz`).

Giờ trong `activities.csv` là giờ UTC. Web đổi sang múi giờ của trình duyệt để tính ngày và giờ trong ngày.

## Chạy trên máy

Repo có 2 phần:

- **Trang tổng kết năm** (`/`): web tĩnh, ES module thuần, không cần build.
- **RunRecap 2.0 app** (`/app/`): Vite + React + TypeScript, đăng nhập Strava/Google/email, đồng bộ Strava, lưu dữ liệu trên máy, đóng gói Android/iOS bằng Capacitor. Hướng dẫn tạo khóa: [setup-checklist.md](plans/261218-0843-runrecap-full-app-expansion/setup-checklist.md).

```bash
git clone https://github.com/ssalmon1231/yearrecap-strava.git
cd yearrecap-strava
npm install
npm run dev        # http://localhost:5173/ (trang cũ) và http://localhost:5173/app/ (app mới)
npx vercel dev     # thêm /api (đăng nhập, Strava), cần file .env.local (xem .env.example)
npm test
```

Chưa có khóa Supabase thì app chạy chế độ khách (dữ liệu chỉ trên máy). Trang cũ vẫn mở được bằng `python3 -m http.server 8765` như trước.

Để test mà không cần dữ liệu thật, tạo file export giả:

```bash
node tools/make_fake_export.mjs test.zip vi              # export tiếng Việt
node tools/make_fake_export.mjs test.zip en --nested     # zip nằm trong zip
node tools/make_fake_export.mjs test.zip de --years=2014-2026 --per=400 --types=many
```

Xem đầu file `tools/make_fake_export.mjs` để biết các tuỳ chọn khác (`--single`, `--nogps`, `--nocsv`, `--cols=N`, `--skip=YEAR`, `--pad=MB`…).

## Đăng lên mạng

Vercel: `vercel.json` đã cấu hình `npm run build` → `dist/` (trang cũ ở `/`, app ở `/app/`) và các hàm `/api`. Khai báo biến môi trường theo `.env.example`.

1. Sửa `config.js`: `APP_NAME` (tên in trên thẻ), `SITE_URL` (đường dẫn in dưới mỗi thẻ), `DONATE` (ảnh QR ủng hộ, để trống thì ẩn).
2. Trong `index.html`, đổi `og:url`, `canonical`, `og:image` và `twitter:image` sang địa chỉ của bạn để ảnh xem trước hiện đúng khi chia sẻ link.
3. Sửa địa chỉ trong `sitemap.xml` và `robots.txt`.

File `.vercelignore` đã loại `tools/`, `docs/` và `README.md` khỏi bản deploy.

## Cấu trúc

| File | Việc |
| --- | --- |
| `zip.js` | Đọc zip theo kiểu truy cập ngẫu nhiên, hỗ trợ ZIP64 |
| `parse.js` | Đọc `activities.csv` và file `.fit/.gpx/.tcx`, nhận diện ngày, số, môn thể thao |
| `stats.js` | Tính số liệu theo năm |
| `cards.js`, `cards.css` | Dựng 10 thẻ story |
| `story.js` | Trình chiếu story |
| `video.js` | Xuất video bằng WebCodecs + mp4-muxer, dự phòng bằng MediaRecorder |
| `music/` | Nhạc nền cho video xuất ra |
| `track.js` | Đếm ẩn danh các hành động chính bằng Umami |
| `themes.js` | 5 theme màu |
| `i18n.js` | Chữ tiếng Việt và tiếng Anh |
| `app.js` | Giao diện trang tổng kết năm (mở được từ dữ liệu app qua `/?vault=1`) |
| `vault.js`, `polyline.js` | Kho dữ liệu IndexedDB trên máy, giải mã đường đi Strava (dùng chung) |
| `app/`, `src/` | RunRecap 2.0 app (React + TypeScript) |
| `api/` | Hàm Vercel: Strava OAuth, đồng bộ, webhook, xóa tài khoản |
| `supabase/migrations/` | Schema cơ sở dữ liệu + Row Level Security |
| `capacitor.config.ts` | Cấu hình app Android/iOS |

## Giấy phép

Code của RunRecap dùng giấy phép [MIT](LICENSE). Thư viện trong `vendor/` (fflate, html-to-image, mp4-muxer, Garmin FIT SDK) và font trong `fonts/` (Barlow Condensed, Be Vietnam Pro, giấy phép OFL) giữ giấy phép riêng, có kèm file LICENSE bên cạnh.

Nhạc nền trong video xuất ra (`music/tech-house.mp3`) và trong 2 video trên trang (`img/demo.mp4`, `img/guide.mp4`) là bài **"Tech House"** của **aurec**, lấy từ [Pixabay](https://pixabay.com/music/), dùng theo [Pixabay Content License](https://pixabay.com/service/license/). File nhạc không thuộc giấy phép MIT của code; nếu dùng lại, hãy tuân theo giấy phép của Pixabay.

RunRecap là dự án cá nhân, không liên kết và không được Strava, Inc. bảo trợ. Strava là nhãn hiệu của Strava, Inc.

---

## English

**RunRecap** turns your Strava account export into 10 animated year-in-review story cards and a 9:16 MP4 video. It runs entirely in your browser, so your zip file, photos and activities never leave your device.

- **Try it:** https://runrecap.site/
- **Get your export:** on strava.com, go to Settings → My Account → Download your account → Get Started → Request Your Archive, then download the zip from the email.
- **Run locally:** `python3 -m http.server 8765`, then open http://localhost:8765. No build step.
- **Fake test data:** `node tools/make_fake_export.mjs test.zip en`
- **Deploy:** any static host. Set `APP_NAME`, `SITE_URL` and `DONATE` in `config.js`, and update the URLs in `index.html`, `sitemap.xml` and `robots.txt`.

The code is MIT licensed. Bundled libraries and fonts keep their own licenses. The background music ("Tech House" by aurec, from [Pixabay](https://pixabay.com/music/), under the [Pixabay Content License](https://pixabay.com/service/license/)) is not covered by the MIT license. RunRecap is an independent project and is not affiliated with or endorsed by Strava, Inc.
