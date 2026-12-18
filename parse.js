// Reads a Strava bulk export (zip, or a bare activities.csv) into a list of activities.
// Built to survive localised exports: translated headers, localised dates and numbers,
// a BOM, semicolons, nested folders, and exports where activities.csv is missing or empty.
// The unzip library (~90 KB) loads only when a file is opened, so the landing page stays light.
let ff = null, openZip = null;
async function libs() {
  if (!ff) [ff, { openZip }] = await Promise.all([import("./vendor/fflate.js"), import("./zip.js")]);
}
const gunzipSync = (...a) => ff.gunzipSync(...a), strFromU8 = (...a) => ff.strFromU8(...a);

/* ---------- CSV ---------- */

export function detectDelimiter(text) {
  const end = text.search(/\r?\n/);
  const line = text.slice(0, end < 0 ? 4000 : end);
  let q = false; const n = { ",": 0, ";": 0, "\t": 0 };
  for (const c of line) { if (c === '"') q = !q; else if (!q && c in n) n[c]++; }
  const [best, count] = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  return count ? best : ",";
}

export function parseCSV(text, delim = ",") {
  const rows = []; let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
      else f += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(f); rows.push(row); row = []; f = "";
    } else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim() !== ""));
}

/* ---------- numbers & durations ---------- */

export function num(s) {
  let t = String(s ?? "").trim().replace(/[\s  ']/g, "");
  if (!t) return 0;
  const hasDot = t.includes("."), hasComma = t.includes(",");
  if (hasDot && hasComma) {
    t = t.lastIndexOf(",") > t.lastIndexOf(".") ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  } else if (hasComma) {
    t = /^-?\d{1,3}(,\d{3})+$/.test(t) && !/^-?0,/.test(t) ? t.replace(/,/g, "") : t.replace(",", ".");
  }
  const v = parseFloat(t);
  return Number.isFinite(v) ? v : 0;
}

export function duration(s) {
  const t = String(s ?? "").trim();
  if (/^\d+:\d{1,2}(:\d{1,2})?$/.test(t)) return t.split(":").reduce((a, b) => a * 60 + +b, 0);
  return num(t);
}

/* ---------- dates ---------- */

const strip = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\u0111/g, "d");

// Month name prefixes in the languages Strava exports in (plus a few more). Longest match wins.
const MONTH_PREFIX = [
  ["jan", "janv", "ene", "gen", "styc", "sty", "янв", "jaan", "tammi", "led", "ian", "oca"],
  ["feb", "fev", "fevr", "febr", "lut", "фев", "helmi", "uno", "şub", "sub"],
  ["mar", "maart", "marz", "mär", "maerz", "март", "мар", "maalis", "bre", "mart"],
  ["apr", "avr", "abr", "kwi", "апр", "huhti", "dub", "nis"],
  ["may", "mai", "mei", "mag", "maj", "mayo", "maio", "мая", "май", "touko", "kve", "mayis"],
  ["jun", "juin", "giu", "cze", "июн", "kesa", "cer", "haz"],
  ["jul", "juil", "lug", "lip", "июл", "heina", "cvc", "tem"],
  ["aug", "aout", "ago", "sie", "авг", "elo", "srp", "agu"],
  ["sep", "set", "wrz", "сен", "syys", "zar", "eyl"],
  ["oct", "okt", "out", "ott", "paz", "окт", "loka", "rij", "eki"],
  ["nov", "lis", "ноя", "marras", "kas"],
  ["dec", "dez", "dic", "dek", "gru", "дек", "joulu", "pro", "ara"],
].flatMap((ps, m) => ps.map(p => [p, m])).sort((a, b) => b[0].length - a[0].length);

function monthWord(tok) {
  const t = strip(tok).replace(/\.$/, "");
  if (t.length < 3) return -1;
  for (const [p, m] of MONTH_PREFIX) if (t.startsWith(p)) return m;
  return -1;
}

// Returns {y, mo, d, h, mi, s, pair} where pair is set when day/month order was ambiguous numbers.
export function dateParts(raw) {
  let s = String(raw ?? "").normalize("NFC").replace(/[  ]/g, " ").trim();
  if (!s) return null;

  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
  if (m) return { y: +m[1], mo: +m[2] - 1, d: +m[3], h: +(m[4] || 0), mi: +(m[5] || 0), s: +(m[6] || 0), iso: s };

  let h = 0, mi = 0, sec = 0;
  const tm = /(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(s);
  if (tm) {
    h = +tm[1]; mi = +tm[2]; sec = +(tm[3] || 0);
    const before = s.slice(0, tm.index), after = s.slice(tm.index + tm[0].length);
    const pm = /^\s*(p\.?\s?m\.?|ch\b|chieu|nachm)/i.test(strip(after)) || /(午後|下午|오후)\s*$/.test(before);
    const am = /^\s*(a\.?\s?m\.?|sa\b|sang|vorm)/i.test(strip(after)) || /(午前|上午|오전)\s*$/.test(before);
    if (pm && h < 12) h += 12;
    if (am && h === 12) h = 0;
    s = before + " " + after.replace(/^\s*[\p{L}.]+/u, " ");
  }

  const ym = /(\d{4})/.exec(s);
  if (!ym) return null;
  const y = +ym[1], yearFirst = !/\d/.test(s.slice(0, ym.index));
  s = s.slice(0, ym.index) + " " + s.slice(ym.index + 4);

  // Vietnamese "thg 12" / "tháng 12", CJK "12月"
  let mo = -1;
  const vt = /(?:thg|tháng|thang)\.?\s*(\d{1,2})/i.exec(s) || /(\d{1,2})\s*[月월]/.exec(s);
  if (vt) { mo = +vt[1] - 1; s = s.slice(0, vt.index) + " " + s.slice(vt.index + vt[0].length); }
  if (mo < 0) for (const w of s.match(/[\p{L}][\p{L}.]*/gu) || []) { const k = monthWord(w); if (k >= 0) { mo = k; break; } }

  const nums = (s.match(/\d{1,2}/g) || []).map(Number);
  if (mo >= 0) {
    if (!nums.length) return null;
    return { y, mo, d: nums[0], h, mi, s: sec };
  }
  if (nums.length < 2) return null;
  if (yearFirst) return { y, mo: nums[0] - 1, d: nums[1], h, mi, s: sec };
  return { y, a: nums[0], b: nums[1], h, mi, s: sec, pair: true };
}

function toDate(p, order) {
  if (!p) return null;
  if (p.iso && /(Z|[+-]\d{2}:?\d{2})$/.test(p.iso)) { const t = Date.parse(p.iso); return isNaN(t) ? null : new Date(t); }
  let { mo, d } = p;
  if (p.pair) { [d, mo] = order === "MD" ? [p.b, p.a - 1] : [p.a, p.b - 1]; }
  if (!(mo >= 0 && mo < 12 && d >= 1 && d <= 31 && p.y > 1990 && p.y < 2100)) return null;
  // Strava writes activities.csv in UTC.
  return new Date(Date.UTC(p.y, mo, d, p.h, p.mi, p.s));
}

export function parseDates(values, englishHeader = false) {
  const parts = values.map(dateParts);
  let order = englishHeader ? "MD" : "DM";
  for (const p of parts) if (p?.pair) { if (p.a > 12) { order = "DM"; break; } if (p.b > 12) { order = "MD"; break; } }
  return parts.map(p => toDate(p, order));
}

/* ---------- activity types ---------- */

const GROUPS = [
  ["Swim", /swim|\bboi\b|bơi|nata|schwimm|nuot|zwem|плав|水泳|游泳|수영/],
  ["Ride", /ride|bike|biking|cycl|dap xe|xe dap|velo|\brad|cicl|bici|fiets|вело|サイクリング|ライド|骑行|자전거|라이드/],
  ["Hike", /hike|leo nui(?! da)|di bo duong dai|randonn|wander|sender|escursion|trekk|поход|ハイキング|徒步|하이킹/],
  ["Walk", /walk|di bo|marche|spazier|gehen|caminat|caminhad|camminat|wandel|ходьб|ウォーキング|步行|걷기/],
  ["Run", /run|chay|course|lauf|carrera|corrida|corsa|hardloop|бег|ラン|跑|달리기|러닝/],
  ["Workout", /workout|weight|yoga|gym|crossfit|hiit|pilates|training|tap luyen|tap ta|\bta\b|elliptical|stair|cau thang|rowing|cheo thuyen|rudern|elip|crosstrainer|climb|kletter|escalad|leo nui da/],
];
export function groupOf(type) {
  const t = strip(String(type || ""));
  for (const [g, re] of GROUPS) if (re.test(t)) return g;
  return "Other";
}

/* ---------- activities.csv ---------- */

// Positions in Strava's activities.csv, which have been stable for years. Used when headers are translated.
const POS = { id: 0, date: 1, name: 2, type: 3, elapsed: 5, distLocal: 6, maxHr: 7, file: 12, elapsed2: 15, moving: 16, distM: 17, avgSpeed: 19, elev: 20, avgHr: 31, calories: 34 };
const EN = {
  id: ["activity id"], date: ["activity date"], name: ["activity name"], type: ["activity type"],
  elapsed: ["elapsed time"], distLocal: ["distance"], file: ["filename"], moving: ["moving time"],
  avgSpeed: ["average speed"], elev: ["elevation gain"], avgHr: ["average heart rate"], calories: ["calories"], maxHr: ["max heart rate"],
};

export function activitiesFromCSV(text) {
  text = text.replace(/^﻿/, "");
  const rows = parseCSV(text, detectDelimiter(text));
  if (rows.length < 2) return { activities: [], skipped: 0, rows: 0, reason: "EMPTY_CSV" };
  const head = rows[0].map(h => h.trim().toLowerCase());
  const body = rows.slice(1).filter(r => r.length >= 4);

  const byName = {};
  head.forEach((h, i) => (byName[h] ??= []).push(i));
  const english = !!byName["activity date"];
  const col = {};
  for (const k in EN) { const ix = EN[k].map(n => byName[n]).find(Boolean); if (ix) col[k] = ix; }
  if (english) {
    // Strava repeats some headers: Distance (km, or metres for swims) then Distance (metres); Elapsed Time twice.
    if (col.distLocal?.length > 1) col.distM = [col.distLocal[1]];
    if (col.elapsed?.length > 1) col.elapsed2 = [col.elapsed[1]];
    for (const k in col) col[k] = col[k][0];
  } else {
    for (const k in POS) if (POS[k] < head.length) col[k] = POS[k];
  }

  // Sanity-check the date column by content; if it doesn't parse, look for the column that does.
  const sample = body.slice(0, 60);
  const rate = c => sample.length ? parseDates(sample.map(r => r[c] || "")).filter(Boolean).length / sample.length : 0;
  if (col.date == null || rate(col.date) < .6) {
    let best = -1, bestRate = 0;
    for (let c = 0; c < head.length; c++) { const r = rate(c); if (r > bestRate) { bestRate = r; best = c; } }
    if (bestRate >= .6) col.date = best;
    // no date column at all, and none of Strava's headers: this is some other CSV (profile.csv, a spreadsheet…)
    else if (!english && head.length < 20 && !byName["activity id"] && !byName["activity type"]) return { activities: [], skipped: body.length, rows: body.length, reason: "NOT_ACTIVITIES" };
  }
  // Find the filename column by content too.
  const fileLike = v => /\.(fit|gpx|tcx)(\.gz)?$/i.test(v || "");
  if (col.file == null || !sample.some(r => fileLike(r[col.file]))) {
    for (let c = 0; c < head.length; c++) if (sample.some(r => fileLike(r[c]))) { col.file = c; break; }
  }

  const get = (r, k) => (col[k] != null ? r[col[k]] ?? "" : "");
  const dates = parseDates(body.map(r => get(r, "date")), english);
  const out = []; let skipped = 0;
  body.forEach((r, i) => {
    const date = dates[i];
    if (!date) { skipped++; return; }
    const type = get(r, "type").trim() || "Other";
    const moving = duration(get(r, "moving")) || duration(get(r, "elapsed2")) || duration(get(r, "elapsed"));
    const elapsed = duration(get(r, "elapsed2")) || duration(get(r, "elapsed")) || moving;
    let dist = num(get(r, "distM"));
    if (!dist && num(get(r, "avgSpeed")) && moving) dist = num(get(r, "avgSpeed")) * moving;
    if (!dist) { const dl = num(get(r, "distLocal")); dist = groupOf(type) === "Swim" ? dl : dl * 1000; }
    let hr = num(get(r, "avgHr")); if (hr < 30 || hr > 230) hr = 0;
    let cal = num(get(r, "calories")); if (cal < 0 || cal > 20000) cal = 0;
    let elev = num(get(r, "elev")); if (elev < 0 || elev > 15000) elev = 0;
    out.push({
      id: get(r, "id").trim() || "row" + i, date, type, group: groupOf(type), name: get(r, "name").trim(),
      dist: Math.max(0, dist), moving, elapsed, elev, hr, cal, file: get(r, "file").trim(),
    });
  });
  return { activities: out, skipped, rows: body.length };
}

/* ---------- activity files (fallback + routes) ---------- */

const hav = (p, q) => {
  const r = Math.PI / 180, dl = (q[0] - p[0]) * r, dn = (q[1] - p[1]) * r;
  const x = Math.sin(dl / 2) ** 2 + Math.cos(p[0] * r) * Math.cos(q[0] * r) * Math.sin(dn / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(x));
};

export function gpxPoints(x) {
  const pts = [];
  for (const m of x.matchAll(/<trkpt\b([^>]*?)(?:\/>|>([\s\S]*?)<\/trkpt>)/g)) {
    const la = /lat="([-\d.]+)"/.exec(m[1]), lo = /lon="([-\d.]+)"/.exec(m[1]);
    const el = m[2] && /<ele>([-\d.]+)<\/ele>/.exec(m[2]);
    const t = m[2] && /<time>([^<]+)<\/time>/.exec(m[2]);
    if (la && lo) pts.push([+la[1], +lo[1], el ? +el[1] : null, t ? Date.parse(t[1]) : null]);
  }
  return pts;
}
export function tcxPoints(x) {
  const pts = [];
  for (const m of x.matchAll(/<Trackpoint>([\s\S]*?)<\/Trackpoint>/g)) {
    const la = /<LatitudeDegrees>([-\d.]+)</.exec(m[1]), lo = /<LongitudeDegrees>([-\d.]+)</.exec(m[1]);
    const el = /<AltitudeMeters>([-\d.]+)</.exec(m[1]), t = /<Time>([^<]+)</.exec(m[1]);
    if (la && lo) pts.push([+la[1], +lo[1], el ? +el[1] : null, t ? Date.parse(t[1]) : null]);
  }
  return pts;
}

let fitMod = null;
async function fitMessages(bytes) {
  fitMod ??= await import("./vendor/src/index.js");
  const { Decoder, Stream } = fitMod;
  return new Decoder(Stream.fromByteArray(bytes)).read({ applyScaleAndOffset: true, convertDateTimesToDates: true }).messages;
}
const SEMI = 180 / 2 ** 31;
const fitPts = msgs => (msgs.recordMesgs || []).filter(r => r.positionLat != null && r.positionLong != null)
  .map(r => [r.positionLat * SEMI, r.positionLong * SEMI, r.enhancedAltitude ?? r.altitude ?? null, r.timestamp ? +r.timestamp : null]);

async function readActivityFile(zip, path) {
  const raw = await zip.read(path);
  if (!raw) return null;
  const bytes = /\.gz$/i.test(path) ? gunzipSync(raw) : raw;
  const n = path.replace(/\.gz$/i, "").toLowerCase();
  if (n.endsWith(".gpx")) { const x = strFromU8(bytes); return { kind: "gpx", x, pts: gpxPoints(x) }; }
  if (n.endsWith(".tcx")) { const x = strFromU8(bytes).trimStart(); return { kind: "tcx", x, pts: tcxPoints(x) }; }
  if (n.endsWith(".fit")) { const msgs = await fitMessages(bytes); return { kind: "fit", msgs, pts: fitPts(msgs) }; }
  return null;
}

const thin = (p, max) => p.length <= max ? p : Array.from({ length: max }, (_, i) => p[Math.round(i * (p.length - 1) / (max - 1))]);

// Summary of one activity file, used when activities.csv is missing or unreadable.
function summarise(f, path) {
  let date = null, type = "", dist = 0, moving = 0, elev = 0, hr = 0, cal = 0;
  const pts = f.pts;
  if (f.kind === "fit") {
    const s = (f.msgs.sessionMesgs || [])[0];
    if (s) { date = s.startTime || null; dist = s.totalDistance || 0; moving = s.totalTimerTime || s.totalElapsedTime || 0; elev = s.totalAscent || 0; hr = s.avgHeartRate || 0; cal = s.totalCalories || 0; type = String(s.sport || ""); }
  } else if (f.kind === "tcx") {
    type = /<Activity Sport="([^"]+)"/.exec(f.x)?.[1] || "";
    const id = /<Id>([^<]+)<\/Id>/.exec(f.x)?.[1]; if (id) date = new Date(Date.parse(id));
    for (const m of f.x.matchAll(/<Lap\b[\s\S]*?<TotalTimeSeconds>([\d.]+)<\/TotalTimeSeconds>\s*<DistanceMeters>([\d.]+)</g)) { moving += +m[1]; dist += +m[2]; }
  } else {
    type = /<type>([^<]+)<\/type>/.exec(f.x)?.[1] || "";
  }
  if (!date && pts.length && pts[0][3]) date = new Date(pts[0][3]);
  if (!dist && pts.length > 1) for (let i = 1; i < pts.length; i++) dist += hav(pts[i - 1], pts[i]);
  if (!moving && pts.length > 1 && pts[0][3] && pts[pts.length - 1][3]) moving = (pts[pts.length - 1][3] - pts[0][3]) / 1000;
  if (!elev && pts.length > 1) for (let i = 1; i < pts.length; i++) { const d = (pts[i][2] ?? 0) - (pts[i - 1][2] ?? 0); if (d > 0) elev += d; }
  if (!date || isNaN(date)) return null;
  if (!type) { const kmh = moving ? dist / moving * 3.6 : 0; type = kmh > 16 ? "Ride" : kmh > 6.5 ? "Run" : "Walk"; }
  const name = path.split("/").pop().replace(/\..*$/, "");
  return { id: name, date, type, group: groupOf(type), name: "", dist, moving, elapsed: moving, elev, hr, cal, file: path };
}

/* ---------- entry points ---------- */

const isActFile = n => /\.(fit|gpx|tcx)(\.gz)?$/i.test(n) && !/__MACOSX/.test(n);

// Why a file could not be used. `code` picks the message shown; `diag` holds only coarse, anonymous
// facts (file extension, size range, counts in ranges) that help understand failures. Never names or data.
export class ExportError extends Error {
  constructor(code, diag = {}) { super(code); this.code = code; this.diag = diag; }
}
const extOf = n => (/\.([a-z0-9]{1,12})$/i.exec(n || "")?.[1] || "none").toLowerCase();
const range = n => (n === 0 ? "0" : n < 10 ? "1-9" : n < 100 ? "10-99" : n < 1000 ? "100-999" : "1000+");
const sizeRange = b => { const m = b / 1048576; return m < 1 ? "<1MB" : m < 10 ? "1-10MB" : m < 100 ? "10-100MB" : m < 1000 ? "100MB-1GB" : "1GB+"; };

// An unzipped export folder (picked or dropped) behaves like a zip: a list of names and a reader.
function folderZip(list) {
  const map = new Map(list.map(({ file, path }) => [path.replace(/^\.?\/+/, ""), file]));
  return { names: [...map.keys()], read: async p => { const f = map.get(p); return f ? new Uint8Array(await f.arrayBuffer()) : null; } };
}

// input: a File (zip or activities.csv), or a list of { file, path } from an unzipped folder.
export async function readExport(input, onProgress = () => {}) {
  await libs();
  if (Array.isArray(input)) {
    if (input.length === 1) return readExport(input[0].file, onProgress);
    const diag = { input: "folder", files: range(input.length) };
    return fromZip(folderZip(input), onProgress, diag);
  }
  const file = input, ext = extOf(file.name);
  const diag = { input: "file", ext, size: sizeRange(file.size) };
  // A bare activities.csv works too.
  if (ext === "csv") {
    const r = activitiesFromCSV(await file.text());
    if (!r.activities.length) throw new ExportError(r.reason === "NOT_ACTIVITIES" ? "WRONG_CSV" : r.rows ? "CSV_UNREADABLE" : "EMPTY", { ...diag, rows: range(r.rows || 0) });
    return { ...r, firstName: "", base: "", zip: null, source: "csv" };
  }
  if (/^(fit|gpx|tcx|gz)$/.test(ext)) throw new ExportError("ONE_ACTIVITY", diag);
  if (/^(crdownload|part|partial|download|opdownload|tmp)$/.test(ext)) throw new ExportError("INCOMPLETE", diag);
  let zip;
  try { zip = await openZip(file); } catch { throw new ExportError(ext === "zip" ? "BROKEN_ZIP" : "WRONG_FILE", diag); }
  return fromZip(zip, onProgress, diag);
}

async function fromZip(zip, onProgress, diag) {
  const names = zip.names.filter(n => !/(^|\/)__MACOSX\//.test(n));

  // Strava export zipped inside another zip (some phones / download managers do this).
  if (!names.some(n => /(^|\/)activities\.csv$/i.test(n)) && !names.some(isActFile)) {
    const inner = names.find(n => /\.zip$/i.test(n));
    if (inner) {
      const bytes = await zip.read(inner);
      try { return await readExport(new File([bytes], inner.split("/").pop()), onProgress); } catch (e) { if (e instanceof ExportError) e.diag.nested = true; throw e; }
    }
  }

  const key = names.filter(n => /(^|\/)activities\.csv$/i.test(n)).sort((a, b) => a.length - b.length)[0];
  const base = key ? key.slice(0, key.length - "activities.csv".length) : (names.find(n => /(^|\/)activities\//i.test(n))?.replace(/activities\/.*$/i, "") ?? "");

  let firstName = "";
  const profKey = names.find(n => n.toLowerCase() === (base + "profile.csv").toLowerCase());
  if (profKey) {
    const t = strFromU8(await zip.read(profKey)).replace(/^﻿/, "");
    const [h, r] = parseCSV(t, detectDelimiter(t));
    const i = h ? h.findIndex(x => /first name|^tên$|prénom|vorname|nombre|nome/i.test(x.trim())) : -1;
    firstName = (r && r[i >= 0 ? i : 2]) || "";
    if (/@/.test(firstName)) firstName = "";
  }

  let result = { activities: [], skipped: 0 };
  if (key) result = activitiesFromCSV(strFromU8(await zip.read(key)));
  const csvRows = result.rows || 0;

  // Fallback: build activities straight from the GPX / TCX / FIT files.
  if (!result.activities.length) {
    const files = names.filter(isActFile);
    const acts = [];
    for (let i = 0; i < files.length; i++) {
      try { const f = await readActivityFile(zip, files[i]); const a = f && summarise(f, files[i].slice(base.length)); if (a) acts.push(a); } catch { /* skip */ }
      if (i % 20 === 0) { onProgress(i, files.length); await new Promise(r => setTimeout(r)); }
    }
    result = { activities: acts, skipped: result.skipped, source: "files" };
    if (!acts.length) {
      const d = { ...diag, hasCsv: !!key, rows: range(csvRows), actFiles: range(files.length), entries: range(names.length) };
      if (!key && !files.length) throw new ExportError("NOT_STRAVA", d);
      if (key && !csvRows && !files.length) throw new ExportError("EMPTY", d);
      throw new ExportError(key ? "CSV_UNREADABLE" : "FILES_UNREADABLE", d);
    }
  }

  // Map lowercased paths so a Filename that differs in case or folder still resolves.
  const lower = new Map(names.map(n => [n.toLowerCase(), n]));
  const resolve = f => { if (!f) return null; const c = [base + f, f, base + "activities/" + f.split("/").pop()]; for (const p of c) { const hit = lower.get(p.toLowerCase()); if (hit) return hit; } return null; };

  return { ...result, firstName, base, zip, resolve, source: result.source || "csv" };
}

// Route points for some activities. Returns Map id -> [[lat, lon, ele], ...]
export async function readRoutes(data, acts, onProgress = () => {}) {
  await libs();
  const routes = new Map();
  if (!data.zip) return routes;
  let done = 0;
  for (const a of acts) {
    const path = data.resolve(a.file);
    if (path) {
      try { const f = await readActivityFile(data.zip, path); if (f && f.pts.length > 1) routes.set(a.id, thin(f.pts, 400)); } catch { /* skip */ }
    }
    if (++done % 5 === 0) { onProgress(done, acts.length); await new Promise(r => setTimeout(r)); }
  }
  onProgress(acts.length, acts.length);
  return routes;
}

// Single workout files straight from a watch or app (.fit, .gpx, .tcx, also .gz), several at once.
// Used by the app's "add a workout" flow; readExport above still expects a full Strava export.
// Returns { activities, routes: Map id -> [[lat, lon, ele], ...], failed }
export async function readActivityFiles(files, onProgress = () => {}) {
  await libs();
  const list = [...files].filter(f => isActFile(f.name)).map(f => ({ file: f, path: f.name }));
  const zip = folderZip(list), activities = [], routes = new Map();
  let failed = 0;
  for (let i = 0; i < list.length; i++) {
    const path = list[i].path.replace(/^\.?\/+/, "");
    try {
      const f = await readActivityFile(zip, path);
      const a = f && summarise(f, path);
      if (a) { activities.push(a); if (f.pts.length > 1) routes.set(a.id, thin(f.pts, 400)); } else failed++;
    } catch { failed++; }
    onProgress(i + 1, list.length);
    if (i % 5 === 4) await new Promise(r => setTimeout(r));
  }
  return { activities, routes, failed: failed + (files.length - list.length) };
}
