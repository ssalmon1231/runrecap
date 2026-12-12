// Builds fake Strava exports for testing.
//   node tools/make_fake_export.mjs out.zip [en|vi|de] [--nested] [--nocsv]
import { writeFileSync } from "node:fs";
import { zipSync, gzipSync, strToU8 } from "../vendor/fflate.js";
import { Encoder, Profile } from "../vendor/src/index.js";

const [out = "fake-export.zip", locale = "en", ...flags] = process.argv.slice(2);
const nested = flags.includes("--nested"), noCsv = flags.includes("--nocsv");
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const HEAD = {
  en: "Activity ID,Activity Date,Activity Name,Activity Type,Activity Description,Elapsed Time,Distance,Max Heart Rate,Relative Effort,Commute,Activity Private Note,Activity Gear,Filename,Athlete Weight,Bike Weight,Elapsed Time,Moving Time,Distance,Max Speed,Average Speed,Elevation Gain,Elevation Loss,Elevation Low,Elevation High,Max Grade,Average Grade,Average Positive Grade,Average Negative Grade,Max Cadence,Average Cadence,Max Heart Rate,Average Heart Rate,Max Watts,Average Watts,Calories",
  vi: "ID hoạt động,Ngày hoạt động,Tên hoạt động,Loại hoạt động,Mô tả hoạt động,Thời gian đã trôi qua,Quãng đường,Nhịp tim tối đa,Nỗ lực tương đối,Đi lại,Ghi chú riêng,Thiết bị,Tên tệp,Cân nặng vận động viên,Cân nặng xe,Thời gian đã trôi qua,Thời gian di chuyển,Quãng đường,Tốc độ tối đa,Tốc độ trung bình,Độ cao đạt được,Độ cao giảm,Độ cao thấp nhất,Độ cao cao nhất,Độ dốc tối đa,Độ dốc trung bình,a,b,c,d,Nhịp tim tối đa,Nhịp tim trung bình,e,f,Calo",
  de: "Aktivitäts-ID,Aktivitätsdatum,Name der Aktivität,Aktivitätsart,Beschreibung,Verstrichene Zeit,Distanz,Max. Herzfrequenz,Relative Effort,Pendeln,Notiz,Ausrüstung,Dateiname,Gewicht,Radgewicht,Verstrichene Zeit,Bewegungszeit,Distanz,Max. Geschw.,Durchschn. Geschw.,Höhenmeter,Abstieg,Min,Max,Max Steigung,Steigung,a,b,c,d,Max HF,Durchschn. HF,e,f,Kalorien",
};
const TYPES = { en: { Run: "Run", Ride: "Ride", Walk: "Walk", Swim: "Swim", Workout: "Weight Training" }, vi: { Run: "Chạy bộ", Ride: "Đạp xe", Walk: "Đi bộ", Swim: "Bơi", Workout: "Tập tạ" }, de: { Run: "Lauf", Ride: "Radfahrt", Walk: "Spaziergang", Swim: "Schwimmen", Workout: "Krafttraining" } };
const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const p2 = n => String(n).padStart(2, "0");
const fmtDate = d => {
  const H = d.getUTCHours(), time = `${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`;
  if (locale === "vi") return `${d.getUTCDate()} thg ${d.getUTCMonth() + 1}, ${d.getUTCFullYear()}, ${H % 12 || 12}:${time} ${H >= 12 ? "CH" : "SA"}`;
  if (locale === "de") return `${p2(d.getUTCDate())}.${p2(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}, ${p2(H)}:${time}`;
  return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}, ${H % 12 || 12}:${time} ${H >= 12 ? "PM" : "AM"}`;
};
const dec = v => locale === "en" ? String(v) : String(v).replace(".", ",");
const q = s => `"${String(s).replace(/"/g, '""')}"`;

function track(n, km) {
  const pts = []; let lat = 21.03 + (rnd() - .5) * .1, lon = 105.85 + (rnd() - .5) * .1, hdg = rnd() * 6.28, ele = 10;
  const step = km / n / 111;
  for (let i = 0; i < n; i++) { hdg += (rnd() - .5) * .5 + (i > n / 2 ? .04 : 0); lat += Math.cos(hdg) * step; lon += Math.sin(hdg) * step; ele = Math.max(2, ele + (rnd() - .5) * 3); pts.push([lat, lon, ele]); }
  return pts;
}
const gpx = (pts, t0, type) => `<?xml version="1.0"?><gpx version="1.1" creator="fake"><trk><type>${type}</type><trkseg>${pts.map((p, i) => `<trkpt lat="${p[0].toFixed(6)}" lon="${p[1].toFixed(6)}"><ele>${p[2].toFixed(1)}</ele><time>${new Date(t0 + i * 10000).toISOString()}</time></trkpt>`).join("")}</trkseg></trk></gpx>`;
function fit(pts, t0, km, moving, sport) {
  const e = new Encoder(), ts = t => new Date(t);
  e.onMesg(Profile.MesgNum.FILE_ID, { type: "activity", manufacturer: "development", product: 0, timeCreated: ts(t0), serialNumber: 1234 });
  pts.forEach((p, i) => e.onMesg(Profile.MesgNum.RECORD, { timestamp: ts(t0 + i * 10000), positionLat: Math.round(p[0] * 2 ** 31 / 180), positionLong: Math.round(p[1] * 2 ** 31 / 180), altitude: p[2] }));
  e.onMesg(Profile.MesgNum.SESSION, { timestamp: ts(t0 + moving * 1000), startTime: ts(t0), totalDistance: km * 1000, totalTimerTime: moving, totalElapsedTime: moving, sport: sport === "Ride" ? "cycling" : sport === "Walk" ? "walking" : "running", totalAscent: 50 });
  return e.close();
}

const pre = nested ? "export_12345678/" : "";
const files = {}; const rows = [HEAD[locale]];
let id = 1000000000;
const types = [["Run", .5, 4, 21], ["Ride", .3, 15, 90], ["Walk", .12, 2, 8], ["Swim", .04, .8, 2.5], ["Workout", .04, 0, 0]];
for (const year of [2025, 2026]) {
  const n = year === 2026 ? 214 : 160;
  for (let k = 0; k < n; k++) {
    const day = Math.floor(rnd() * (year === 2026 ? 340 : 365));
    const d = new Date(Date.UTC(year, 0, 1 + day, 0, Math.floor(rnd() * 1440), Math.floor(rnd() * 60)));
    let r = rnd(), t = types[0]; for (const ty of types) { if ((r -= ty[1]) <= 0) { t = ty; break; } }
    const km = t[2] + rnd() * (t[3] - t[2]);
    const speed = { Run: 10.5, Ride: 24, Walk: 5, Swim: 2.4, Workout: 1 }[t[0]];
    const moving = t[0] === "Workout" ? 1800 + rnd() * 2400 : km / speed * 3600;
    const elev = t[0] === "Swim" || t[0] === "Workout" ? 0 : km * (5 + rnd() * 25);
    const aid = id++;
    let fname = "";
    if (t[0] !== "Workout" && t[0] !== "Swim") {
      const pts = track(120 + Math.floor(rnd() * 200), km);
      if (rnd() < .5) { fname = `activities/${aid}.gpx`; files[pre + fname] = strToU8(gpx(pts, d.getTime(), t[0])); }
      else { fname = `activities/${aid}.fit.gz`; files[pre + fname] = gzipSync(fit(pts, d.getTime(), km, moving, t[0])); }
    }
    const name = `${["Morning", "Lunch", "Afternoon", "Evening"][Math.floor(rnd() * 4)]} ${t[0]}`;
    const hr = t[0] === "Walk" ? "" : dec((130 + rnd() * 30).toFixed(1));
    rows.push([aid, q(fmtDate(d)), q(name), q(TYPES[locale][t[0]]), q(""), Math.round(moving * 1.1), q(dec(km.toFixed(2))), "", "", "false", q(""), q(""), fname, "", "", Math.round(moving * 1.1), Math.round(moving), q(dec((km * 1000).toFixed(1))), "", q(dec((km * 1000 / moving).toFixed(3))), q(dec(elev.toFixed(1))), "", "", "", "", "", "", "", "", "", "", q(hr), "", "", q(dec(Math.round(km * 60)))].join(","));
  }
}
if (!noCsv) files[pre + "activities.csv"] = strToU8("﻿" + rows.join("\r\n"));
files[pre + "profile.csv"] = strToU8("Athlete ID,Email Address,First Name,Last Name\n42,a@b.c,Tuấn,N");
writeFileSync(out, zipSync(files));
console.log("wrote", out, Object.keys(files).length, "files");
