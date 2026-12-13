// Builds fake Strava exports for testing.
//   node tools/make_fake_export.mjs out.zip [en|vi|de] [flags]
// Flags:
//   --nested          wrap the export in a folder, then zip that zip again (zip inside a zip)
//   --folder          put everything under export_12345678/ (no second zip)
//   --nocsv           leave out activities.csv (app must read the GPX/FIT/TCX files)
//   --nogps           no activity files at all (indoor-only athlete)
//   --years=2019-2026 years to fill (default 2025-2026)
//   --per=N           activities per year (default ~190)
//   --skip=2026       leave a year empty
//   --single          exactly one activity
//   --types=many      lots of sport types, including rare ones
//   --cols=N          keep only the first N columns (older exports)
//   --tcx             some activity files as .tcx
//   --mac             add __MACOSX junk entries
//   --noprofile       no profile.csv
//   --pad=MB          add a stored media file this big (to mimic photo-heavy exports)
//   --gpsfrac=0..1    share of outdoor activities that get a file (default 1)
import { writeFileSync } from "node:fs";
import { zipSync, gzipSync, strToU8 } from "../vendor/fflate.js";
import { Encoder, Profile } from "../vendor/src/index.js";

const [out = "fake-export.zip", locale = "en", ...flags] = process.argv.slice(2);
const has = f => flags.includes(f);
const val = (k, d) => { const f = flags.find(x => x.startsWith(k + "=")); return f ? f.slice(k.length + 1) : d; };
const nested = has("--nested"), folder = has("--folder") || nested, noCsv = has("--nocsv"), noGps = has("--nogps");
const [y0, y1] = val("--years", "2025-2026").split("-").map(Number);
const per = +val("--per", 0), skip = +val("--skip", 0), cols = +val("--cols", 0), pad = +val("--pad", 0), gpsFrac = +val("--gpsfrac", 1);
const single = has("--single"), many = val("--types", "") === "many";
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const HEAD = {
  en: "Activity ID,Activity Date,Activity Name,Activity Type,Activity Description,Elapsed Time,Distance,Max Heart Rate,Relative Effort,Commute,Activity Private Note,Activity Gear,Filename,Athlete Weight,Bike Weight,Elapsed Time,Moving Time,Distance,Max Speed,Average Speed,Elevation Gain,Elevation Loss,Elevation Low,Elevation High,Max Grade,Average Grade,Average Positive Grade,Average Negative Grade,Max Cadence,Average Cadence,Max Heart Rate,Average Heart Rate,Max Watts,Average Watts,Calories",
  vi: "ID hoạt động,Ngày hoạt động,Tên hoạt động,Loại hoạt động,Mô tả hoạt động,Thời gian đã trôi qua,Quãng đường,Nhịp tim tối đa,Nỗ lực tương đối,Đi lại,Ghi chú riêng,Thiết bị,Tên tệp,Cân nặng vận động viên,Cân nặng xe,Thời gian đã trôi qua,Thời gian di chuyển,Quãng đường,Tốc độ tối đa,Tốc độ trung bình,Độ cao đạt được,Độ cao giảm,Độ cao thấp nhất,Độ cao cao nhất,Độ dốc tối đa,Độ dốc trung bình,a,b,c,d,Nhịp tim tối đa,Nhịp tim trung bình,e,f,Calo",
  de: "Aktivitäts-ID,Aktivitätsdatum,Name der Aktivität,Aktivitätsart,Beschreibung,Verstrichene Zeit,Distanz,Max. Herzfrequenz,Relative Effort,Pendeln,Notiz,Ausrüstung,Dateiname,Gewicht,Radgewicht,Verstrichene Zeit,Bewegungszeit,Distanz,Max. Geschw.,Durchschn. Geschw.,Höhenmeter,Abstieg,Min,Max,Max Steigung,Steigung,a,b,c,d,Max HF,Durchschn. HF,e,f,Kalorien",
};
const TYPES = {
  en: { Run: "Run", Ride: "Ride", Walk: "Walk", Swim: "Swim", Workout: "Weight Training", Hike: "Hike", TrailRun: "Trail Run", VirtualRide: "Virtual Ride", Yoga: "Yoga", Rowing: "Rowing", Elliptical: "Elliptical", Kayak: "Kayaking", Ski: "Alpine Ski", Golf: "Golf", Climb: "Rock Climbing", Badminton: "Badminton", Pickleball: "Pickleball" },
  vi: { Run: "Chạy bộ", Ride: "Đạp xe", Walk: "Đi bộ", Swim: "Bơi", Workout: "Tập tạ", Hike: "Leo núi", TrailRun: "Chạy địa hình", VirtualRide: "Đạp xe ảo", Yoga: "Yoga", Rowing: "Chèo thuyền", Elliptical: "Máy tập elip", Kayak: "Chèo kayak", Ski: "Trượt tuyết", Golf: "Golf", Climb: "Leo núi đá", Badminton: "Cầu lông", Pickleball: "Pickleball" },
  de: { Run: "Lauf", Ride: "Radfahrt", Walk: "Spaziergang", Swim: "Schwimmen", Workout: "Krafttraining", Hike: "Wanderung", TrailRun: "Traillauf", VirtualRide: "Virtuelle Radfahrt", Yoga: "Yoga", Rowing: "Rudern", Elliptical: "Crosstrainer", Kayak: "Kajakfahren", Ski: "Ski alpin", Golf: "Golf", Climb: "Klettern", Badminton: "Badminton", Pickleball: "Pickleball" },
};
const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const p2 = n => String(n).padStart(2, "0");
const fmtDate = d => {
  const H = d.getUTCHours(), time = `${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`;
  if (locale === "vi") return `${d.getUTCDate()} thg ${d.getUTCMonth() + 1}, ${d.getUTCFullYear()}, ${H % 12 || 12}:${time} ${H >= 12 ? "CH" : "SA"}`;
  if (locale === "de") return `${p2(d.getUTCDate())}.${p2(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}, ${p2(H)}:${time}`;
  return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}, ${H % 12 || 12}:${time} ${H >= 12 ? "PM" : "AM"}`;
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
const tcx = (pts, t0, km, moving, type) => `<?xml version="1.0"?><TrainingCenterDatabase><Activities><Activity Sport="${type === "Ride" ? "Biking" : "Running"}"><Id>${new Date(t0).toISOString()}</Id><Lap StartTime="${new Date(t0).toISOString()}"><TotalTimeSeconds>${moving.toFixed(0)}</TotalTimeSeconds><DistanceMeters>${(km * 1000).toFixed(1)}</DistanceMeters><Track>${pts.map((p, i) => `<Trackpoint><Time>${new Date(t0 + i * 10000).toISOString()}</Time><Position><LatitudeDegrees>${p[0].toFixed(6)}</LatitudeDegrees><LongitudeDegrees>${p[1].toFixed(6)}</LongitudeDegrees></Position><AltitudeMeters>${p[2].toFixed(1)}</AltitudeMeters></Trackpoint>`).join("")}</Track></Lap></Activity></Activities></TrainingCenterDatabase>`;
function fit(pts, t0, km, moving, sport) {
  const e = new Encoder(), ts = t => new Date(t);
  e.onMesg(Profile.MesgNum.FILE_ID, { type: "activity", manufacturer: "development", product: 0, timeCreated: ts(t0), serialNumber: 1234 });
  pts.forEach((p, i) => e.onMesg(Profile.MesgNum.RECORD, { timestamp: ts(t0 + i * 10000), positionLat: Math.round(p[0] * 2 ** 31 / 180), positionLong: Math.round(p[1] * 2 ** 31 / 180), altitude: p[2] }));
  e.onMesg(Profile.MesgNum.SESSION, { timestamp: ts(t0 + moving * 1000), startTime: ts(t0), totalDistance: km * 1000, totalTimerTime: moving, totalElapsedTime: moving, sport: sport === "Ride" ? "cycling" : sport === "Walk" || sport === "Hike" ? "walking" : "running", totalAscent: 50 });
  return e.close();
}

const pre = folder ? "export_12345678/" : "";
const files = {}; const rows = [HEAD[locale]];
let id = 1000000000;
// [kind, weight, minKm, maxKm, km/h, outdoor]
const BASE = [["Run", .5, 4, 21, 10.5, 1], ["Ride", .3, 15, 90, 24, 1], ["Walk", .12, 2, 8, 5, 1], ["Swim", .04, .8, 2.5, 2.4, 0], ["Workout", .04, 0, 0, 0, 0]];
const MANY = [["Run", .3, 4, 21, 10.5, 1], ["TrailRun", .06, 6, 30, 8, 1], ["Ride", .15, 15, 90, 24, 1], ["VirtualRide", .06, 15, 50, 28, 0], ["Walk", .08, 2, 8, 5, 1], ["Hike", .05, 6, 20, 4, 1],
  ["Swim", .05, .8, 2.5, 2.4, 0], ["Workout", .05, 0, 0, 0, 0], ["Yoga", .04, 0, 0, 0, 0], ["Rowing", .03, 3, 10, 8, 1], ["Elliptical", .02, 0, 0, 0, 0], ["Kayak", .02, 4, 12, 6, 1],
  ["Ski", .02, 10, 40, 20, 1], ["Golf", .02, 5, 9, 3, 1], ["Climb", .02, 0, 0, 0, 0], ["Badminton", .02, 0, 0, 0, 0], ["Pickleball", .01, 0, 0, 0, 0]];
const types = many ? MANY : BASE;
const NOTES = ["", "", "", "Chạy cùng hội, trời mưa 🌧️", 'Felt great, "easy" pace, legs ok', "Line one\nline two, with comma", "🔥🔥🔥", "Zone 2; HR < 140"];
for (let year = y0; year <= y1; year++) {
  if (year === skip) continue;
  const n = single ? 1 : per || (year === y1 ? 214 : 160);
  for (let k = 0; k < n; k++) {
    const day = Math.floor(rnd() * (year === 2026 ? 340 : 365));
    const d = single ? new Date(Date.UTC(year, 2, 8, 23, 30, 0)) : new Date(Date.UTC(year, 0, 1 + day, 0, Math.floor(rnd() * 1440), Math.floor(rnd() * 60)));
    let r = rnd(), t = types[0]; for (const ty of types) { if ((r -= ty[1]) <= 0) { t = ty; break; } }
    const [kind, , lo, hi, speed, outdoor] = t;
    const km = hi ? lo + rnd() * (hi - lo) : 0;
    const moving = speed ? km / speed * 3600 : 1800 + rnd() * 2400;
    const elev = outdoor ? km * (5 + rnd() * 25) : 0;
    const aid = id++;
    let fname = "";
    if (!noGps && outdoor && km > 0 && rnd() < gpsFrac) {
      const pts = track(120 + Math.floor(rnd() * 200), km);
      const pick = rnd(), base = kind === "TrailRun" ? "Run" : kind;
      if (has("--tcx") && pick < .25) { fname = `activities/${aid}.tcx.gz`; files[pre + fname] = gzipSync(strToU8(tcx(pts, d.getTime(), km, moving, base))); }
      else if (pick < .6) { fname = `activities/${aid}.gpx`; files[pre + fname] = strToU8(gpx(pts, d.getTime(), base)); }
      else { fname = `activities/${aid}.fit.gz`; files[pre + fname] = gzipSync(fit(pts, d.getTime(), km, moving, base)); }
    }
    const name = `${["Morning", "Lunch", "Afternoon", "Evening"][Math.floor(rnd() * 4)]} ${kind}`;
    const hr = kind === "Walk" ? "" : dec((130 + rnd() * 30).toFixed(1));
    const distLocal = kind === "Swim" ? (km * 1000).toFixed(0) : km.toFixed(2);
    let row = [aid, q(fmtDate(d)), q(name), q(TYPES[locale][kind]), q(NOTES[Math.floor(rnd() * NOTES.length)]), Math.round(moving * 1.1), q(dec(distLocal)), "", "", "false", q(""), q(""), fname, "", "", Math.round(moving * 1.1), Math.round(moving), q(dec((km * 1000).toFixed(1))), "", q(dec(moving ? (km * 1000 / moving).toFixed(3) : "0")), q(dec(elev.toFixed(1))), "", "", "", "", "", "", "", "", "", "", q(hr), "", "", q(dec(Math.round(km * 60 || moving / 10)))];
    if (cols) row = row.slice(0, cols);
    rows.push(row.join(","));
  }
}
if (cols) rows[0] = rows[0].split(",").slice(0, cols).join(",");
if (!noCsv) files[pre + "activities.csv"] = strToU8("﻿" + rows.join("\r\n"));
if (!has("--noprofile")) files[pre + "profile.csv"] = strToU8("Athlete ID,Email Address,First Name,Last Name\n42,a@b.c,Tuấn,N");
if (has("--mac")) { files["__MACOSX/" + pre + "._activities.csv"] = strToU8("junk"); files["__MACOSX/" + pre + "activities/._x.gpx"] = strToU8("junk"); }
if (pad) { const big = new Uint8Array(pad * 1048576); for (let i = 0; i < big.length; i += 4096) big[i] = i & 255; files[pre + "media/big.jpg"] = [big, { level: 0 }]; }
let zipped = zipSync(files);
if (nested) zipped = zipSync({ "export_12345678.zip": [zipped, { level: 0 }] });
writeFileSync(out, zipped);
console.log("wrote", out, Object.keys(files).length, "files", (zipped.length / 1048576).toFixed(1), "MB");
