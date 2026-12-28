// Text for the studio: the controls and the words drawn on stickers, photo cards and videos.
import type { Lang } from "../i18n";

const vi = {
  mode: { sticker: "Sticker", photo: "Ảnh", video: "Video" },
  sticker: { stack: "Tối giản", bar: "Thanh kính", neon: "Neon GPS", heart: "Nhịp & split", fun: "Quy đổi vui" },
  photo: { receipt: "Hóa đơn", magazine: "Tạp chí", finisher: "Finisher", minimal: "Tối giản", splits: "Split & độ cao", polaroid: "Polaroid" },
  theme: "Chủ đề", noTheme: "Không",
  template: "Kiểu", ratio: "Khung hình", color: "Màu", show: "Hiển thị", workout: "Buổi tập",
  addPhoto: "Chọn ảnh nền", changePhoto: "Đổi ảnh", removePhoto: "Bỏ ảnh", zoom: "Phóng to", dragHint: "Kéo ảnh để căn chỉnh, chụm hai ngón để phóng to. Ảnh không rời khỏi máy bạn.",
  race: "Tên giải", racePh: "VD: Giải chạy của bạn", bib: "Số BIB", headline: "Tiêu đề", note: "Ghi chú", notePh: "Một câu cho buổi tập này",
  music: "Nhạc nền", musicStart: "Đoạn nhạc bắt đầu từ", listen: "Nghe thử", stop: "Dừng",
  share: "Chia sẻ", save: "Tải về", copy: "Sao chép", copied: "Đã sao chép sticker, dán vào Story là xong", saved: "Đã lưu ảnh", savedVideo: "Đã lưu video",
  makeVideo: "Tạo video {s} giây", making: "Đang tạo video… {p}%", cancel: "Hủy", videoReady: "Video đã sẵn sàng", noMusic: "Trình duyệt này không ghép được nhạc, video không có tiếng.",
  videoFail: "Trình duyệt này không tạo được video. Hãy thử Chrome, Edge hoặc Safari mới nhất.", photoFail: "Không mở được ảnh này. Hãy thử ảnh JPG hoặc PNG.", exportFail: "Không xuất được ảnh, thử lại nhé.",
  noSplits: "Buổi tập này không có dữ liệu từng km, nên mẫu này hiện các chỉ số tổng.", noRoute: "Buổi tập này không có đường chạy GPS.",
  toggles: { route: "Đường chạy", pace: "Pace", elev: "Độ cao", hr: "Nhịp tim", cal: "Calo", date: "Ngày giờ" },
  colors: { white: "Trắng", black: "Đen", orange: "Cam", lime: "Neon", gold: "Vàng" },
  // drawn on the images
  d: {
    dist: "Quãng đường", time: "Thời gian", pace: "Pace", speed: "Tốc độ", elev: "Độ cao", hr: "Nhịp tim", cal: "Calo", bpm: "bpm", kcal: "kcal",
    fastest: "Split nhanh nhất", splits: "Split", profile: "Độ cao", pho: "tô phở", tea: "ly trà sữa", banhmi: "ổ bánh mì",
    receipt: "HÓA ĐƠN TẬP LUYỆN", no: "Số", date: "Ngày", sport: "Môn", total: "TỔNG CỘNG", equals: "QUY ĐỔI", thanks: "CẢM ƠN ĐÔI CHÂN!", paid: "Đã thanh toán bằng mồ hôi",
    finisher: "FINISHER", pr: "KỶ LỤC MỚI", issue: "SỐ ĐẶC BIỆT", km: "KI LÔ MÉT", mi: "DẶM",
  },
};
type Dict = typeof vi;
const en: Dict = {
  mode: { sticker: "Sticker", photo: "Photo", video: "Video" },
  sticker: { stack: "Minimal", bar: "Glass bar", neon: "Neon GPS", heart: "Heart & splits", fun: "Fun facts" },
  photo: { receipt: "Receipt", magazine: "Magazine", finisher: "Finisher", minimal: "Minimal", splits: "Splits & climb", polaroid: "Polaroid" },
  theme: "Theme", noTheme: "None",
  template: "Style", ratio: "Frame", color: "Colour", show: "Show", workout: "Workout",
  addPhoto: "Add a photo", changePhoto: "Change photo", removePhoto: "Remove photo", zoom: "Zoom", dragHint: "Drag to position, pinch to zoom. Your photo never leaves this device.",
  race: "Race name", racePh: "e.g. Your race", bib: "Bib number", headline: "Headline", note: "Note", notePh: "One line about this workout",
  music: "Music", musicStart: "Music starts at", listen: "Listen", stop: "Stop",
  share: "Share", save: "Download", copy: "Copy", copied: "Sticker copied, paste it into your Story", saved: "Image saved", savedVideo: "Video saved",
  makeVideo: "Make {s}-second video", making: "Making your video… {p}%", cancel: "Cancel", videoReady: "Your video is ready", noMusic: "This browser can't add music, so the video is silent.",
  videoFail: "This browser can't make videos. Try the latest Chrome, Edge or Safari.", photoFail: "Couldn't open this photo. Try a JPG or PNG.", exportFail: "Couldn't export the image, please try again.",
  noSplits: "This workout has no per-km data, so this style shows the totals.", noRoute: "This workout has no GPS route.",
  toggles: { route: "Route", pace: "Pace", elev: "Elevation", hr: "Heart rate", cal: "Calories", date: "Date & time" },
  colors: { white: "White", black: "Black", orange: "Orange", lime: "Neon", gold: "Gold" },
  d: {
    dist: "Distance", time: "Time", pace: "Pace", speed: "Speed", elev: "Elevation", hr: "Heart rate", cal: "Calories", bpm: "bpm", kcal: "kcal",
    fastest: "Fastest splits", splits: "Splits", profile: "Elevation", pho: "bowls of phở", tea: "milk teas", banhmi: "bánh mì",
    receipt: "WORKOUT RECEIPT", no: "No.", date: "Date", sport: "Sport", total: "TOTAL", equals: "EQUALS", thanks: "THANK YOU, LEGS!", paid: "Paid in sweat",
    finisher: "FINISHER", pr: "NEW PR", issue: "SPECIAL ISSUE", km: "KILOMETRES", mi: "MILES",
  },
};
export const STUDIO: Record<Lang, Dict> = { vi, en };
