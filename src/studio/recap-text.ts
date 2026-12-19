// Text for the weekly / monthly recaps, wallpaper, heatmap, records and the yearly goal.
import type { Lang } from "../i18n";
import type { PRKey } from "./progress";

const vi = {
  views: { week: "Tuần", month: "Tháng", wallpaper: "Hình nền", pr: "Kỷ lục", heatmap: "Heatmap", year: "Cả năm" },
  week: "Tuần", month: "Tháng", thisWeek: "Tuần này", thisMonth: "Tháng này", area: "Khu vực", areaN: "Khu vực {n}", period: "Thời gian", allTime: "Tất cả", sport: "Môn",
  photos: "Ảnh kỷ niệm", addPhotos: "Chọn 1 đến 6 ảnh", addPhoto: "Chọn ảnh nền", clearPhotos: "Bỏ ảnh", photosHint: "Ảnh được ghép ngay trên máy, không tải lên đâu cả.",
  privacy: "Vùng riêng tư", privacyOff: "Tắt", privacyHint: "Ẩn phần đường chạy quanh điểm xuất phát và kết thúc, để không lộ nhà bạn.", privacyWarn: "Đang tắt: poster có thể để lộ nơi bạn ở.",
  posterTitle: "Tên trên poster", wallMode: "Kiểu lưới", wallMonth: "Tháng này", wallYear: "Cả năm", record: "Kỷ lục",
  noRoutes: "Chưa có buổi tập nào có đường chạy GPS. Nạp file .fit/.gpx hoặc kết nối Strava để vẽ heatmap.", noPR: "Chưa có kỷ lục nào. Thêm buổi chạy từ 1 km trở lên nhé.", emptyPeriod: "Không có buổi tập nào trong khoảng này.",
  goalTitle: "Mục tiêu năm {year}", goalSet: "Đặt mục tiêu", goalEdit: "Sửa", goalLead: "Đặt số km bạn muốn đạt trong năm, RunRecap sẽ theo dõi giúp bạn.", goalKm: "Quãng đường ({u})", goalYear: "Năm", goalRemove: "Bỏ mục tiêu", goalInvalid: "Nhập số km lớn hơn 0",
  goalDone: "Đã hoàn thành mục tiêu!", goalAhead: "Sớm hơn tiến độ {d}", goalBehind: "Chậm hơn tiến độ {d}, cần khoảng {w} mỗi tuần", goalLeft: "Còn {d} để về đích", goalFinish: "Dự kiến về đích {date}",
  streak: "Chuỗi tuần", streakN: "{n} tuần liên tiếp", streakKeep: "Tập một buổi tuần này để giữ chuỗi", streakNone: "Tập một buổi để bắt đầu chuỗi",
  cabinet: "Tủ huy hiệu", newPR: "PR mới", showPR: "Khoe kỷ lục", estimate: "Đoạn nhanh nhất trong một buổi dài hơn",
  pr: { "1K": "1K", "5K": "5K", "10K": "10K", HM: "21.1K", FM: "42.2K", longest: "Dài nhất", climb: "Leo cao nhất" } as Record<PRKey, string>,
  d: {
    weekHead: "TỔNG KẾT TUẦN", monthHead: "THÁNG {m}", days: "ngày tập", acts: "Buổi tập", time: "Thời gian", elev: "Độ cao", active: "Ngày tập", pho: "Tô phở",
    vsWeek: "{p} so với tuần trước", vsWeekNow: "{p} so với cùng kỳ tuần trước", vsMonth: "{p} so với tháng trước", vsMonthNow: "{p} so với cùng kỳ tháng trước",
    goal: "Mục tiêu {y}", prNew: "KỶ LỤC MỚI", prBest: "KỶ LỤC CÁ NHÂN", longest: "BUỔI DÀI NHẤT", climb: "LEO CAO NHẤT", faster: "Nhanh hơn {d}", more: "Hơn {d}", heat: "{n} buổi · {d}",
  },
};
type Dict = typeof vi;
const en: Dict = {
  views: { week: "Week", month: "Month", wallpaper: "Wallpaper", pr: "Records", heatmap: "Heatmap", year: "Year" },
  week: "Week", month: "Month", thisWeek: "This week", thisMonth: "This month", area: "Area", areaN: "Area {n}", period: "Period", allTime: "All time", sport: "Sport",
  photos: "Photos", addPhotos: "Pick 1 to 6 photos", addPhoto: "Add a photo", clearPhotos: "Remove photos", photosHint: "Photos are combined on this device and never uploaded.",
  privacy: "Privacy zone", privacyOff: "Off", privacyHint: "Hides your route around where you start and finish, so it doesn't reveal your home.", privacyWarn: "Off: the poster may show where you live.",
  posterTitle: "Poster title", wallMode: "Grid", wallMonth: "This month", wallYear: "Whole year", record: "Record",
  noRoutes: "No workouts with a GPS route yet. Add .fit/.gpx files or connect Strava to draw a heatmap.", noPR: "No records yet. Add a run of 1 km or more.", emptyPeriod: "No workouts in this period.",
  goalTitle: "{year} goal", goalSet: "Set a goal", goalEdit: "Edit", goalLead: "Choose the distance you want to reach this year and RunRecap keeps track.", goalKm: "Distance ({u})", goalYear: "Year", goalRemove: "Remove goal", goalInvalid: "Enter a distance above 0",
  goalDone: "Goal reached!", goalAhead: "{d} ahead of schedule", goalBehind: "{d} behind schedule, about {w} a week to catch up", goalLeft: "{d} to go", goalFinish: "On track for {date}",
  streak: "Week streak", streakN: "{n} weeks in a row", streakKeep: "Work out this week to keep it going", streakNone: "One workout starts a streak",
  cabinet: "Trophy cabinet", newPR: "New PR", showPR: "Share my PR", estimate: "Fastest stretch inside a longer run",
  pr: { "1K": "1K", "5K": "5K", "10K": "10K", HM: "Half", FM: "Marathon", longest: "Longest", climb: "Most climb" },
  d: {
    weekHead: "WEEKLY RECAP", monthHead: "{m}", days: "active days", acts: "Workouts", time: "Time", elev: "Elevation", active: "Active days", pho: "Bowls of phở",
    vsWeek: "{p} vs last week", vsWeekNow: "{p} vs this point last week", vsMonth: "{p} vs last month", vsMonthNow: "{p} vs this point last month",
    goal: "{y} goal", prNew: "NEW PR", prBest: "PERSONAL BEST", longest: "LONGEST RUN YET", climb: "BIGGEST CLIMB", faster: "{d} faster", more: "{d} more", heat: "{n} workouts · {d}",
  },
};
export const RECAP: Record<Lang, Dict> = { vi, en };
