// Week and month recaps, the lock screen wallpaper, record cards and the city heatmap.
import { CARD } from "../../i18n.js";
import { PHO_KCAL, KCAL_PER_H, KCAL_PER_KM } from "../../stats.js";
import { duration, fmtUnits } from "../lib/format";
import { fmt, type Lang } from "../i18n";
import type { ActivityRecord, Pt } from "../lib/types";
import type { LL } from "./geo";
import type { Goal, Period, PR, Totals } from "./progress";
import { RECAP } from "./recap-text";
import { frameOf, statRow } from "./photos";
import { alpha, backdrop, drawPhoto, drawRoute, mark, measure, numUnit, rr, scrim, text, tracePath, VIEW0, type Ctx, type Palette, type Photo } from "./draw";

export interface RecapOpts { pal: Palette; lang: Lang; mi: boolean; watermark: boolean }
export const WALL = [1170, 2532] as const;
const accent = (p: Palette) => (p.id === "white" || p.id === "black" ? "#FC4C02" : p.ac);
const signed = (v: number, loc: string) => `${v > 0 ? "+" : v < 0 ? "−" : "±"}${Math.abs(Math.round(v * 100)).toLocaleString(loc)}%`;
const size = (c: HTMLCanvasElement, W: number, H: number): Ctx => { if (c.width !== W) c.width = W; if (c.height !== H) c.height = H; const x = c.getContext("2d")!; x.clearRect(0, 0, W, H); return x; };

const hm = (sec: number) => { const m = Math.round(sec / 60); return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}` : `${m}'`; };
function headline(t: Totals, o: RecapOpts, k = 1): { value: string; unit: string } {
  const u = fmtUnits(o.mi, o.lang);
  return t.dist > 0 ? { value: u.d(t.dist * k, 1), unit: u.short } : { value: hm(t.moving * k), unit: "" };
}
const kcalOf = (list: ActivityRecord[]) => list.reduce((s, r) => s + (r.cal || (r.dist > 0 ? ((KCAL_PER_KM as Record<string, number>)[r.group] ?? 30) * (r.dist / 1000) : ((KCAL_PER_H as Record<string, number>)[r.group] ?? 300) * (r.moving / 3600))), 0);

export function weekLabel(p: Period, lang: Lang): string {
  const a = p.start, b = p.days[6].date, mon = (d: Date) => d.toLocaleDateString(lang === "vi" ? "vi-VN" : "en-US", { month: "long" });
  if (lang === "vi") return a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${mon(b).toLowerCase()}` : `${a.getDate()}/${a.getMonth() + 1} – ${b.getDate()}/${b.getMonth() + 1}`;
  return a.getMonth() === b.getMonth() ? `${mon(a)} ${a.getDate()}–${b.getDate()}` : `${mon(a).slice(0, 3)} ${a.getDate()} – ${mon(b).slice(0, 3)} ${b.getDate()}`;
}

function changePill(ctx: Ctx, label: string, up: boolean, x: number, y: number, o: RecapOpts, max: number) {
  const s = { size: 32, weight: 700 as const }, w = Math.min(max, measure(ctx, label, s) + 92);
  rr(ctx, x, y, w, 62, 31); ctx.fillStyle = alpha(up ? accent(o.pal) : o.pal.fg, up ? 0.24 : 0.12); ctx.fill();
  ctx.beginPath(); const cx = x + 36, cy = y + 31; // arrow, so the direction does not depend on colour
  if (up) { ctx.moveTo(cx - 11, cy + 8); ctx.lineTo(cx, cy - 10); ctx.lineTo(cx + 11, cy + 8); } else { ctx.moveTo(cx - 11, cy - 8); ctx.lineTo(cx, cy + 10); ctx.lineTo(cx + 11, cy - 8); }
  ctx.closePath(); ctx.fillStyle = up ? accent(o.pal) : o.pal.fg; ctx.fill();
  text(ctx, label, x + 60, y + 42, { ...s, color: o.pal.fg, max: w - 84 });
}

/* ---------- week ---------- */

// `k` (0..1) is how far the animation has come; 1 is the finished card.
export function drawWeek(ctx: Ctx, W: number, H: number, p: Period, routes: Pt[][], o: RecapOpts, k = 1) {
  const t = RECAP[o.lang].d, c = CARD[o.lang], u = fmtUnits(o.mi, o.lang), f = frameOf(W, H), w = f.R - f.L, fg = o.pal.fg, ac = accent(o.pal), small = H < 1200;
  const part = (a: number, b: number) => { const v = Math.min(1, Math.max(0, (k - a) / (b - a))); return 1 - (1 - v) ** 3; };
  backdrop(ctx, W, H, o.pal, null);
  text(ctx, t.weekHead, f.L, f.top + 34, { size: 32, weight: 700, color: ac, track: 0.06 });
  text(ctx, weekLabel(p, o.lang), f.L, f.top + 106, { size: 72, weight: 800, fam: "head", color: fg, max: w });
  const main = headline(p.total, o, part(0, 0.6)), ms = small ? 210 : 290;
  let y = f.top + 120 + ms * 0.86;
  numUnit(ctx, main.value, main.unit, f.L - 6, y, { size: ms, weight: 900, fam: "head", color: o.pal.id === "white" ? fg : ac, unitColor: fg, max: w, unitScale: 0.32 });
  y += small ? 44 : 56; // clear of the decimal comma
  if (p.change !== null) { changePill(ctx, fmt(p.toDate ? t.vsWeekNow : t.vsWeek, { p: signed(p.change, u.loc) }), p.change >= 0, f.L, y, o, w); y += 62; }

  if (o.watermark) mark(ctx, f.L, f.bottom, fg, "left", 27);
  const stats = [{ label: t.acts, value: String(p.total.n), unit: "" }, { label: t.time, value: hm(p.total.moving), unit: "" }, ...(p.total.elev >= 1 ? [{ label: t.elev, value: u.e(p.total.elev), unit: u.eu }] : [])];
  let b = f.bottom - 160; statRow(ctx, stats, f.L, b, w, o, small ? 80 : 92); b -= 62;
  // seven days, the longest one highlighted
  const val = (d: Totals) => (p.total.dist > 0 ? d.dist : d.moving), max = Math.max(...p.days.map(val), 1), room = b - y - 20, shapes = routes.length > 0 && room > 420;
  const bh = Math.min(shapes ? room * 0.36 : room - 60, 420) - 44, cw = w / 7, base = b - 44;
  p.days.forEach((d, i) => {
    const x = f.L + cw * i + cw * 0.14, bw = cw * 0.72, v = val(d), h = v ? Math.max(14, (bh - 40) * (v / max) * part(0.1 + i * 0.05, 0.55 + i * 0.05)) : 8;
    rr(ctx, x, base - h, bw, h, 12); ctx.fillStyle = i === p.best ? ac : alpha(fg, v ? 0.45 : 0.14); ctx.fill();
    if (v && k > 0.75) text(ctx, p.total.dist > 0 ? u.d(v, 1) : hm(v), x + bw / 2, base - h - 14, { size: 32, weight: 800, fam: "head", color: fg, align: "center", max: cw });
    text(ctx, c.weekdays[i], x + bw / 2, base + 40, { size: 27, weight: 700, color: fg, align: "center", alpha: i === p.best ? 1 : 0.7 });
  });
  // every route of the week, laid over each other
  if (shapes) {
    const top = y + 36, h = base - bh - 46 - top;
    routes.forEach((r, i) => { const last = i === routes.length - 1; drawRoute(ctx, r, [f.L + 20, top, w - 40, h], { color: alpha(last ? ac : fg, (last ? 1 : Math.max(0.2, 0.55 - routes.length * 0.04)) * part(0.2 + (i / routes.length) * 0.3, 0.7)), width: last ? 10 : 7 }); });
  }
}
export const renderWeek = (c: HTMLCanvasElement, W: number, H: number, p: Period, routes: Pt[][], o: RecapOpts) => drawWeek(size(c, W, H), W, H, p, routes, o);

/* ---------- month ---------- */

function calendar(ctx: Ctx, p: Period, x: number, y: number, w: number, h: number, o: RecapOpts) {
  const first = (p.days[0].date.getDay() + 6) % 7, rows = Math.ceil((first + p.days.length) / 7), head = 46, cw = w / 7, rh = (h - head) / rows, r = Math.min(cw, rh) * 0.43;
  const max = Math.max(...p.days.map(d => d.moving), 1), ac = accent(o.pal);
  CARD[o.lang].weekdays.forEach((d: string, i: number) => text(ctx, d, x + cw * (i + 0.5), y + 28, { size: Math.min(28, r), weight: 700, color: o.pal.fg, align: "center", alpha: 0.65 }));
  p.days.forEach((d, i) => {
    const n = first + i, cx = x + cw * ((n % 7) + 0.5), cy = y + head + rh * (Math.floor(n / 7) + 0.5);
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fillStyle = d.n ? alpha(ac, 0.45 + 0.55 * (d.moving / max)) : alpha(o.pal.fg, 0.07); ctx.fill();
    text(ctx, String(i + 1), cx, cy + r * 0.32, { size: r * 0.9, weight: 800, fam: "head", color: d.n ? (["lime", "gold"].includes(o.pal.id) ? "#111111" : "#FFFFFF") : o.pal.fg, align: "center", alpha: d.n ? 1 : 0.45 });
  });
}
const ROWS: Record<number, number[]> = { 1: [1], 2: [2], 3: [1, 2], 4: [2, 2], 5: [2, 3], 6: [3, 3] };
function collage(ctx: Ctx, photos: Photo[], x: number, y: number, w: number, h: number) {
  const rows = ROWS[Math.min(6, photos.length)], gap = 14, rh = (h - gap * (rows.length - 1)) / rows.length; let i = 0;
  rows.forEach((n, r) => {
    const cw = (w - gap * (n - 1)) / n;
    for (let c = 0; c < n; c++) { const px = x + c * (cw + gap), py = y + r * (rh + gap); ctx.save(); rr(ctx, px, py, cw, rh, 22); ctx.clip(); drawPhoto(ctx, photos[i++], px, py, cw, rh, VIEW0); ctx.restore(); }
  });
}
// Without photos: the month's routes as a page of small drawings.
function routeGrid(ctx: Ctx, routes: Pt[][], x: number, y: number, w: number, h: number, o: RecapOpts) {
  const list = routes.slice(-20), cols = Math.max(1, Math.min(list.length, Math.ceil(Math.sqrt((list.length * w) / h)))), rows = Math.ceil(list.length / cols), cw = w / cols, ch = h / rows;
  list.forEach((r, i) => drawRoute(ctx, r, [x + cw * (i % cols) + cw * 0.14, y + ch * Math.floor(i / cols) + ch * 0.12, cw * 0.72, ch * 0.76], { color: i === list.length - 1 ? accent(o.pal) : o.pal.fg, width: Math.max(4, Math.min(cw, ch) * 0.028) }));
}
export function renderMonth(canvas: HTMLCanvasElement, W: number, H: number, p: Period, routes: Pt[][], photos: Photo[], o: RecapOpts) {
  const ctx = size(canvas, W, H), t = RECAP[o.lang].d, u = fmtUnits(o.mi, o.lang), f = frameOf(W, H), w = f.R - f.L, fg = o.pal.fg, m = p.start.getMonth(), small = H < 1200;
  backdrop(ctx, W, H, o.pal, null);
  const title = o.lang === "vi" ? fmt(t.monthHead, { m: m + 1 }) : CARD.en.months[m].toUpperCase();
  const tw = text(ctx, title, f.L - 4, f.top + 100, { size: 140, weight: 900, fam: "head", color: fg, max: w * 0.6 }).w;
  text(ctx, String(p.start.getFullYear()), f.L + tw + 22, f.top + 100, { size: 60, weight: 700, fam: "head", color: fg, alpha: 0.6 });
  const main = headline(p.total, o);
  numUnit(ctx, main.value, main.unit, f.R, f.top + 100, { size: 140, weight: 900, fam: "head", color: accent(o.pal), unitColor: fg, align: "right", max: w * 0.46 - 10, unitScale: 0.36 });
  let y = f.top + 134;
  if (p.change !== null && !small) { changePill(ctx, fmt(p.toDate ? t.vsMonthNow : t.vsMonth, { p: signed(p.change, u.loc) }), p.change >= 0, f.L, y, o, w); y += 84; }
  if (o.watermark) mark(ctx, f.L, f.bottom, fg, "left", 27);
  const kcal = kcalOf(p.records), stats = [{ label: t.acts, value: String(p.total.n), unit: "" }, { label: t.active, value: String(p.days.filter(d => d.n).length), unit: "" }, { label: t.time, value: hm(p.total.moving), unit: "" }, { label: t.pho, value: "~" + u.n(kcal / PHO_KCAL, kcal / PHO_KCAL < 10 ? 1 : 0), unit: "" }];
  const b = f.bottom - 160; statRow(ctx, stats, f.L, b, w, o, 84);
  const top = y + 16, h = b - 62 - top, media = photos.length || routes.length;
  if (!media) return calendar(ctx, p, f.L, top, w, Math.min(h, w), o);
  const put = (x: number, yy: number, ww: number, hh: number) => (photos.length ? collage(ctx, photos, x, yy, ww, hh) : routeGrid(ctx, routes, x, yy, ww, hh, o));
  if (h > 820) { const ch = Math.min(h * 0.5, 620); calendar(ctx, p, f.L, top, w, ch, o); put(f.L, top + ch + 28, w, h - ch - 28); }
  else { const cw = w * 0.5; calendar(ctx, p, f.L, top, cw - 18, Math.min(h, cw * 1.1), o); put(f.L + cw + 12, top, cw - 12, h); }
}

/* ---------- lock screen wallpaper ---------- */

// The clock covers the top third and the buttons the bottom, so both stay empty.
export function renderWallpaper(canvas: HTMLCanvasElement, month: Period, year: Map<string, number> | null, goal: Goal | null, o: RecapOpts) {
  const [W, H] = WALL, ctx = size(canvas, W, H), u = fmtUnits(o.mi, o.lang), t = RECAP[o.lang].d, fg = o.pal.fg, ac = accent(o.pal), L = 110, w = W - L * 2, y0 = 960, Y = month.start.getFullYear();
  backdrop(ctx, W, H, o.pal, null);
  const title = year ? String(Y) : o.lang === "vi" ? `${fmt(t.monthHead, { m: month.start.getMonth() + 1 })}` : CARD.en.months[month.start.getMonth()].toUpperCase();
  text(ctx, title, L, y0, { size: 92, weight: 900, fam: "head", color: fg });
  const top = y0 + 50, bottom = goal ? 1930 : 2080;
  if (year) {
    const max = Math.max(...year.values(), 1), left = 78, cw = (w - left) / 31, rh = (bottom - top) / 12, r = Math.min(cw, rh) * 0.4;
    for (let m = 0; m < 12; m++) {
      const cy = top + rh * (m + 0.5), len = new Date(Y, m + 1, 0).getDate();
      text(ctx, CARD[o.lang].monthsShort[m], L, cy + 10, { size: 30, weight: 700, color: fg, alpha: 0.65 });
      for (let d = 1; d <= len; d++) {
        const v = year.get(`${m}-${d}`) || 0;
        ctx.beginPath(); ctx.arc(L + left + cw * (d - 0.5), cy, r, 0, 7); ctx.fillStyle = v ? alpha(ac, 0.45 + 0.55 * Math.min(1, v / max)) : alpha(fg, 0.12); ctx.fill();
      }
    }
  } else {
    const main = headline(month.total, o);
    numUnit(ctx, main.value, main.unit, W - L, y0, { size: 92, weight: 900, fam: "head", color: ac, unitColor: fg, align: "right" });
    calendar(ctx, month, L, top, w, bottom - top, o);
  }
  if (goal) {
    const y = bottom + 84, share = Math.min(1, goal.share);
    text(ctx, fmt(t.goal, { y: Y }), L, y, { size: 36, weight: 700, color: fg });
    text(ctx, `${u.d(goal.done, 0)} / ${u.d(goal.target, 0)} ${u.short}`, W - L, y, { size: 44, weight: 800, fam: "head", color: fg, align: "right" });
    rr(ctx, L, y + 28, w, 26, 13); ctx.fillStyle = alpha(fg, 0.14); ctx.fill();
    if (share > 0) { rr(ctx, L, y + 28, Math.max(26, w * share), 26, 13); ctx.fillStyle = ac; ctx.fill(); }
  }
  if (o.watermark) mark(ctx, W / 2, 2190, fg, "center", 28);
}

/* ---------- personal record ---------- */

export function prValue(p: PR, mi: boolean, lang: Lang, v = p.value): string {
  const u = fmtUnits(mi, lang);
  return p.key === "longest" ? `${u.d(v, 2)} ${u.short}` : p.key === "climb" ? `${u.e(v)} ${u.eu}` : duration(v);
}
function trophy(ctx: Ctx, x: number, y: number, s: number, color: string) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 100, s / 100); ctx.fillStyle = ctx.strokeStyle = color; ctx.lineJoin = "round";
  ctx.beginPath(); ctx.moveTo(24, 6); ctx.lineTo(76, 6); ctx.bezierCurveTo(76, 40, 70, 58, 50, 62); ctx.bezierCurveTo(30, 58, 24, 40, 24, 6); ctx.fill();
  ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(24, 16); ctx.lineTo(8, 16); ctx.bezierCurveTo(8, 34, 16, 42, 30, 44); ctx.moveTo(76, 16); ctx.lineTo(92, 16); ctx.bezierCurveTo(92, 34, 84, 42, 70, 44); ctx.stroke();
  ctx.fillRect(45, 58, 10, 18); rr(ctx, 28, 76, 44, 16, 4); ctx.fill(); ctx.restore();
}
export function renderPR(canvas: HTMLCanvasElement, W: number, H: number, p: PR, r: ActivityRecord, isNew: boolean, route: Pt[] | null, photo: Photo | null, o: RecapOpts) {
  const ctx = size(canvas, W, H), all = RECAP[o.lang], t = all.d, f = frameOf(W, H), w = f.R - f.L, fg = o.pal.fg, ac = accent(o.pal), u = fmtUnits(o.mi, o.lang), race = p.key !== "longest" && p.key !== "climb";
  if (photo) { drawPhoto(ctx, photo, 0, 0, W, H, VIEW0); scrim(ctx, W, H, H * 0.2, o.pal.dark); scrim(ctx, W, 0, H * 0.25, o.pal.dark); } else backdrop(ctx, W, H, o.pal, null);
  let y = f.bottom;
  if (o.watermark) mark(ctx, f.L, y, fg, "left", 27);
  text(ctx, new Date(r.dateMs).toLocaleDateString(u.loc, { day: "numeric", month: "long", year: "numeric" }), f.R, y, { size: 29, weight: 600, color: fg, align: "right", alpha: 0.85 });
  y -= 70;
  text(ctx, p.effort ? all.estimate : r.name, f.L, y, { size: 40, weight: 700, color: fg, max: w }); y -= 78;
  if (p.prev !== null) {
    const d = race ? duration(p.prev - p.value) : p.key === "longest" ? `${u.d(p.value - p.prev, 2)} ${u.short}` : `${u.e(p.value - p.prev)} ${u.eu}`;
    changePill(ctx, fmt(race ? t.faster : t.more, { d }), true, f.L, y - 46, o, w); y -= p.key === "longest" ? 112 : 86;
  }
  const [v, unit = ""] = prValue(p, o.mi, o.lang).split(" "), vs = H < 1200 ? 250 : 330;
  numUnit(ctx, v, unit, f.L - 6, y, { size: vs, weight: 900, fam: "head", color: o.pal.id === "white" ? fg : ac, unitColor: fg, max: w, unitScale: 0.3 }); y -= vs * 0.76 + 34;
  text(ctx, race ? all.pr[p.key] : p.key === "longest" ? t.longest : t.climb, f.L, y, { size: race ? 150 : 96, weight: 900, fam: "head", color: fg, max: w }); y -= race ? 150 : 110;
  // trophy and title along the top
  const tag = isNew ? t.prNew : t.prBest;
  trophy(ctx, f.L - 4, f.top - 10, 118, ac);
  text(ctx, tag, f.L + 136, f.top + 76, { size: 76, weight: 900, fam: "head", color: fg, max: w - 136 });
  const top = f.top + 150; if (route && !photo && y - top > 160) drawRoute(ctx, route, [f.L + 30, top, w - 60, y - top], { color: alpha(fg, 0.9), width: 12 });
}

/* ---------- city heatmap ---------- */

export function renderHeatmap(canvas: HTMLCanvasElement, W: number, H: number, segs: LL[][], title: string, sub: string, o: RecapOpts) {
  const ctx = size(canvas, W, H), f = frameOf(W, H), dark = !o.pal.dark, ac = accent(o.pal);
  ctx.fillStyle = dark ? "#0B0B0D" : "#F5F1EA"; ctx.fillRect(0, 0, W, H);
  const pts = segs.flat(), foot = f.bottom - 190;
  if (pts.length) {
    // frame the busiest part: one far-off ride must not shrink the whole city
    const k = Math.cos((pts[0][0] * Math.PI) / 180), q = (a: number[], x: number) => a[Math.round((a.length - 1) * x)];
    const xs = pts.map(p => p[1] * k).sort((a, b) => a - b), ys = pts.map(p => -p[0]).sort((a, b) => a - b);
    const x1 = q(xs, 0.015), x2 = q(xs, 0.985), y1 = q(ys, 0.015), y2 = q(ys, 0.985), top = f.top - 20, bw = W - 120, bh = foot - top - 40;
    const s = Math.min(bw / Math.max(x2 - x1, 0.004), bh / Math.max(y2 - y1, 0.004)), ox = W / 2 - ((x1 + x2) / 2) * s, oy = top + bh / 2 - ((y1 + y2) / 2) * s;
    const lines = segs.map(g => g.map((p): [number, number] => [ox + p[1] * k * s, oy - p[0] * s]));
    const a = Math.min(0.6, Math.max(0.09, 2 / Math.sqrt(segs.length)));
    ctx.save(); ctx.globalCompositeOperation = dark ? "lighter" : "multiply"; // streets run often add up and glow
    for (const [lw, al] of [[14, a * 0.16], [6, a * 0.4], [2.4, a]]) { ctx.lineWidth = lw; ctx.strokeStyle = alpha(ac, al); for (const l of lines) { tracePath(ctx, l); ctx.stroke(); } }
    ctx.restore();
  }
  const g = ctx.createLinearGradient(0, foot - 130, 0, foot + 60), bg = dark ? "#0B0B0D" : "#F5F1EA";
  g.addColorStop(0, alpha(bg, 0)); g.addColorStop(1, alpha(bg, 0.94)); ctx.fillStyle = g; ctx.fillRect(0, foot - 130, W, H - foot + 130);
  text(ctx, title.toUpperCase(), f.L - 3, f.bottom - 84, { size: 128, weight: 900, fam: "head", color: o.pal.fg, max: f.R - f.L });
  text(ctx, sub, f.L, f.bottom, { size: 32, weight: 600, color: o.pal.fg, max: f.R - f.L - (o.watermark ? 260 : 0) });
  if (o.watermark) mark(ctx, f.R, f.bottom, o.pal.fg, "right", 28);
}

/* ---------- challenge ---------- */

export function renderChallenge(canvas: HTMLCanvasElement, W: number, H: number, km: number, sport: string, month: string, o: RecapOpts) {
  const ctx = size(canvas, W, H), t = RECAP[o.lang].d, f = frameOf(W, H), w = f.R - f.L, fg = o.pal.fg, ac = accent(o.pal), small = H < 1200, mid = (f.top + f.bottom) / 2;
  backdrop(ctx, W, H, o.pal, null);
  ctx.save(); ctx.globalAlpha = 0.1; ctx.fillStyle = fg; // a bolt behind the number
  const k = H * 0.00078; ctx.translate(W * 0.6, mid); ctx.rotate(0.1); ctx.scale(k, k);
  ctx.beginPath(); for (const [x, y] of [[90, -620], [-330, 90], [-40, 90], [-120, 620], [330, -130], [40, -130]]) ctx.lineTo(x, y); ctx.closePath(); ctx.fill(); ctx.restore();
  text(ctx, t.chHead, f.L - 3, f.top + 96, { size: small ? 110 : 128, weight: 900, fam: "head", color: fg, max: w });
  const s = small ? 400 : 480, y = mid + s * 0.36;
  numUnit(ctx, String(km), "km", f.L - 8, y, { size: s, weight: 900, fam: "head", color: ac, unitColor: fg, max: w, unitScale: 0.3 });
  text(ctx, `${sport} ${fmt(t.chIn, { month })}`, f.L, y + 92, { size: 56, weight: 700, color: fg, max: w });
  text(ctx, t.chAsk, f.L - 2, f.bottom - 66, { size: 84, weight: 900, fam: "head", color: fg, max: w });
  if (o.watermark) mark(ctx, f.L, f.bottom, fg, "left", 27);
}
