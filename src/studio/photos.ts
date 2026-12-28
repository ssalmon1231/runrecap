// Six photo cards in three frames (9:16, 4:5, 1:1). Without a photo they use a plain studio backdrop.
import { pick, type Model, type Show, type Stat } from "./model";
import { alpha, backdrop, drawPhoto, drawRoute, inkOn, mark, measure, numUnit, rr, scrim, text, wrap, SITE, type Ctx, type Palette, type Photo, type View } from "./draw";

import { drawMotif } from "./motifs";
import type { Theme } from "./templates";

export const PHOTOS = ["receipt", "magazine", "finisher", "minimal", "splits", "polaroid"] as const;
export type PhotoKind = (typeof PHOTOS)[number];
export const RATIOS = { "9:16": [1080, 1920], "4:5": [1080, 1350], "1:1": [1080, 1080] } as const;
export type Ratio = keyof typeof RATIOS;
export interface PhotoOpts { theme?: Theme | null; pal: Palette; show: Show; watermark: boolean; photo: Photo | null; view: View; race: string; bib: string; pr: boolean; note: string }

export interface Frame { W: number; H: number; top: number; bottom: number; L: number; R: number }
type Draw = (ctx: Ctx, m: Model, o: PhotoOpts, f: Frame) => void;

// Stories cover the top and bottom with their own buttons, so text stays inside these margins.
export const frameOf = (W: number, H: number): Frame => { const story = H / W > 1.6; return { W, H, top: story ? 210 : 72, bottom: H - (story ? 250 : 64), L: 72, R: W - 72 }; };

// The area a photo fills, used for dragging too. The polaroid shows it inside its frame.
export function photoBox(kind: PhotoKind, W: number, H: number): [number, number, number, number] {
  if (kind !== "polaroid") return [0, 0, W, H];
  const c = polaroidCard(W, H);
  return [c.x + 44, c.y + 44, c.w - 88, c.ph];
}

function ground(ctx: Ctx, m: Model, o: PhotoOpts, W: number, H: number, route = true) {
  if (o.photo) { drawPhoto(ctx, o.photo, 0, 0, W, H, o.view); if (o.theme) drawMotif(ctx, W, H, o.theme); } else wall(ctx, W, H, o, route && o.show.route ? m.route : null);
}
function wall(ctx: Ctx, W: number, H: number, o: PhotoOpts, route: Model["route"]) {
  if (!o.theme) return backdrop(ctx, W, H, o.pal, route);
  const g = ctx.createLinearGradient(0, 0, W * 0.4, H); g.addColorStop(0, o.theme.bg[0]); g.addColorStop(1, o.theme.bg[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (route) drawRoute(ctx, route, [-W * 0.15, H * 0.08, W * 1.3, H * 0.84], { color: alpha("#FFFFFF", 0.06), width: 46 });
  drawMotif(ctx, W, H, o.theme);
}

// A row of stats in equal columns, label above number.
export function statRow(ctx: Ctx, items: Omit<Stat, "key">[], x: number, y: number, w: number, o: { pal: Palette }, size = 82) {
  const cw = w / Math.max(1, items.length);
  items.forEach((s, i) => {
    text(ctx, s.label, x + cw * i, y, { size: 27, weight: 600, color: o.pal.fg, max: cw - 16, alpha: 0.85 });
    numUnit(ctx, s.value, s.unit, x + cw * i, y + size * 0.98, { size, weight: 800, fam: "head", color: o.pal.fg, max: cw - 22 });
  });
}

// Fills the middle of a card that has neither a photo nor a route.
function bigNumber(ctx: Ctx, m: Model, color: string, cx: number, cy: number, w: number) {
  const s = m.stats.dist || m.stats.time; if (!s) return;
  const size = Math.min(520, (100 * w) / measure(ctx, s.value, { size: 100, weight: 900, fam: "head" }));
  text(ctx, s.value, cx, cy + size * 0.36, { size, weight: 900, fam: "head", color, align: "center" });
}

/* ---------- receipt ---------- */

const receipt: Draw = (ctx, m, o, f) => {
  ground(ctx, m, o, f.W, f.H);
  if (!o.photo) { ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.fillRect(0, 0, f.W, f.H); }
  const w = 700, pad = 52, L = pad, R = w - pad, ink = "#1B1B1B";
  const rows = m.rows(f.H < 1200 ? 6 : 12);
  const mono = { fam: "mono" as const, color: ink };
  // Runs twice: once to measure the paper's length, once to draw.
  const body = (c: Ctx | null): number => {
    let y = 96;
    const t = (s: string, x: number, size: number, weight: number, align: CanvasTextAlign = "left", max?: number) => c && text(c, s, x, y, { ...mono, size, weight, align, max });
    const pair = (a: string, b: string, size = 29, weight = 500) => { y += size * 1.5; t(a, L, size, weight, "left", (R - L) * 0.62); t(b, R, size, weight, "right", (R - L) * 0.6); };
    const rule = () => { y += 26; if (c) { c.save(); c.strokeStyle = ink; c.lineWidth = 2.5; c.setLineDash([9, 9]); c.beginPath(); c.moveTo(L, y); c.lineTo(R, y); c.stroke(); c.restore(); } y += 8; };
    if (c) text(c, "RUNRECAP", w / 2, y, { size: 78, weight: 900, fam: "head", color: ink, align: "center", track: 0.04 });
    y += 44; t(m.d.receipt, w / 2, 28, 700, "center", R - L);
    rule();
    pair(m.d.no, "#" + m.id);
    if (o.show.date) pair(m.d.date, `${m.dateShort} ${m.clock}`);
    pair(m.d.sport, m.sport);
    rule();
    if (rows.length) { for (const r of rows) pair(`${m.unit.toUpperCase()} ${r.label}`, r.value, 28); y += 4; rule(); }
    for (const s of pick(m, o.show).filter(s => s.key !== "dist")) pair(s.label, s.unit ? `${s.value} ${s.unit}`.replace(" /", "/") : s.value);
    rule();
    if (m.stats.dist) pair(m.d.total, `${m.stats.dist.value} ${m.stats.dist.unit}`, 45, 800);
    if (o.show.cal && m.kcal >= 1) { pair(m.d.equals, `${m.pho} ${m.d.pho}`, 29, 700); }
    rule();
    if (o.show.route && m.route && f.H >= 1300) { if (c) drawRoute(c, m.route, [w / 2 - 170, y + 22, 340, 190], { color: ink, width: 7 }); y += 226; }
    y += 46; t(m.d.thanks, w / 2, 31, 800, "center");
    y += 38; t(m.d.paid, w / 2, 24, 500, "center");
    y += 30;
    if (c) { // bars seeded by the workout, for looks only
      let x = L + 60, seed = +m.id || 7; c.fillStyle = ink;
      while (x < R - 60) { seed = (seed * 16807) % 2147483647; const b = 3 + (seed % 4) * 2; c.fillRect(x, y, Math.min(b, R - 60 - x), 78); x += b + 4 + (seed % 3) * 3; }
    }
    y += 112; t(SITE, w / 2, 25, 700, "center");
    return y + 46;
  };
  const h = body(null), room = f.bottom - f.top + (f.H < 1500 ? 40 : 120), k = Math.min(f.H < 1200 ? 1 : 1.18, room / h);
  ctx.save();
  ctx.translate(f.W / 2, (f.top + f.bottom) / 2); ctx.rotate(-0.022); ctx.scale(k, k); ctx.translate(-w / 2, -h / 2);
  const paper = () => { // torn zigzag at both ends
    const n = 28, s = w / n; ctx.beginPath(); ctx.moveTo(0, 0);
    for (let i = 0; i < n; i++) { ctx.lineTo(s * (i + 0.5), -13); ctx.lineTo(s * (i + 1), 0); }
    ctx.lineTo(w, h); for (let i = n; i > 0; i--) { ctx.lineTo(s * (i - 0.5), h + 13); ctx.lineTo(s * (i - 1), h); }
    ctx.closePath();
  };
  ctx.save(); ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 50; ctx.shadowOffsetY = 20; ctx.fillStyle = "#FBF9F3"; paper(); ctx.fill(); ctx.restore();
  const g = ctx.createLinearGradient(0, 0, w, 0); g.addColorStop(0, "rgba(0,0,0,.05)"); g.addColorStop(0.12, "rgba(0,0,0,0)"); g.addColorStop(0.9, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.06)");
  ctx.fillStyle = g; paper(); ctx.fill();
  body(ctx);
  ctx.restore();
};

/* ---------- magazine ---------- */

const magazine: Draw = (ctx, m, o, f) => {
  ground(ctx, m, o, f.W, f.H);
  if (o.photo) { scrim(ctx, f.W, 0, f.H * 0.42, o.pal.dark); scrim(ctx, f.W, f.H, f.H * 0.55, o.pal.dark); }
  const main = m.stats.dist || m.stats.time, w = f.R - f.L;
  let y = f.top + 34;
  text(ctx, "RUNRECAP", f.L, y, { size: 50, weight: 900, fam: "head", color: o.pal.fg, track: 0.05 });
  text(ctx, o.show.date ? m.date : m.d.issue, f.R, y, { size: 27, weight: 600, color: o.pal.fg, align: "right", max: w * 0.55 });
  y += 26; ctx.fillStyle = o.pal.fg; ctx.fillRect(f.L, y, w, 5);
  if (main) { // the number fills the width of the page
    const probe = measure(ctx, main.value, { size: 100, weight: 900, fam: "head" }), size = Math.min(f.H * 0.27, (100 * w) / probe);
    y += size * 0.79; text(ctx, main.value, f.L - size * 0.03, y, { size, weight: 900, fam: "head", color: o.pal.ac });
    y += Math.max(58, size * 0.13 + 46); text(ctx, main.unit === "km" ? m.d.km : main.unit === "mi" ? m.d.mi : main.label.toUpperCase(), f.L, y, { size: 46, weight: 800, fam: "head", color: o.pal.fg, track: 0.16 });
  }
  const items = pick(m, o.show).filter(s => s !== main).slice(0, 4);
  y = f.bottom - 150; statRow(ctx, items, f.L, y, w, o, 86);
  ctx.fillStyle = alpha(o.pal.fg, 0.5); ctx.fillRect(f.L, y - 54, w, 2);
  const head = { size: 88, weight: 900, fam: "head" as const }, lines = wrap(ctx, (o.note || m.title).toUpperCase(), head, w - (m.route && o.show.route && o.photo ? 210 : 0), f.H < 1200 ? 1 : 2);
  lines.forEach((s, i) => text(ctx, s, f.L, y - 84 - (lines.length - 1 - i) * 84, { ...head, color: o.pal.fg, max: w - (m.route && o.show.route && o.photo ? 210 : 0) }));
  if (o.photo && o.show.route && m.route) drawRoute(ctx, m.route, [f.R - 170, y - 250, 170, 170], { color: o.pal.ac, width: 9 });
  if (o.watermark) mark(ctx, f.L, f.bottom, o.pal.fg, "left", 27);
};

/* ---------- finisher ---------- */

const finisher: Draw = (ctx, m, o, f) => {
  ground(ctx, m, o, f.W, f.H);
  const w = f.R - f.L, story = f.H > 1500;
  if (o.photo) { scrim(ctx, f.W, f.H, f.H * (story ? 0.32 : 0.12), o.pal.dark); scrim(ctx, f.W, 0, f.H * 0.24, o.pal.dark); }
  // race name and bib along the top
  if (o.race) text(ctx, o.race.toUpperCase(), f.L, f.top + 44, { size: 56, weight: 800, fam: "head", color: o.pal.fg, max: o.bib ? w - 250 : w, track: 0.03 });
  if (o.bib) {
    const bw = 210, x = f.R - bw, y = f.top - 18;
    ctx.save(); rr(ctx, x, y, bw, 118, 14); ctx.fillStyle = "#FFFFFF"; ctx.fill();
    ctx.fillStyle = o.pal.id === "white" || o.pal.dark ? "#FC4C02" : o.pal.ac; ctx.fillRect(x, y + 14, bw, 24); ctx.restore();
    text(ctx, o.bib, x + bw / 2, y + 102, { size: 70, weight: 900, fam: "head", color: "#111", align: "center", max: bw - 24 });
  }
  let y = f.bottom - (o.watermark ? 62 : 10);
  const rest = pick(m, o.show).filter(s => s.key !== "time" && !(m.raceLabel && s.key === "dist")).slice(0, 4);
  if (rest.length) { statRow(ctx, rest, f.L, y - 82, w, o, 78); y -= 162; }
  if (m.stats.time) { // finish time, as big as it fits
    const size = Math.min(f.H * 0.2, 330), used = text(ctx, m.stats.time.value, f.L - 6, y, { size, weight: 900, fam: "head", color: o.pal.ac, max: w });
    y -= used.size * 0.76 + 26;
  }
  const label = m.raceLabel || (m.stats.dist ? `${m.stats.dist.value} ${m.stats.dist.unit.toUpperCase()}` : m.sport.toUpperCase());
  const head = o.pr ? m.d.pr : m.d.finisher, hs = 76, hw = measure(ctx, head, { size: hs, weight: 900, fam: "head" }) + 44;
  const tag = o.pal.id === "white" ? "#FC4C02" : o.pal.ac;
  rr(ctx, f.L, y - 84, hw, 96, 12); ctx.fillStyle = tag; ctx.fill();
  text(ctx, head, f.L + 22, y - 10, { size: hs, weight: 900, fam: "head", color: inkOn(tag) });
  text(ctx, label, f.L + hw + 26, y - 10, { size: hs, weight: 800, fam: "head", color: o.pal.fg, max: w - hw - 26 });
  if (o.show.route && m.route && o.photo && story) drawRoute(ctx, m.route, [f.R - 230, y - 350, 230, 230], { color: o.pal.fg, width: 10 });
  if (o.watermark) mark(ctx, f.L, f.bottom, o.pal.fg, "left", 27);
  if (o.show.date) text(ctx, m.date, f.R, f.bottom, { size: 27, weight: 600, color: o.pal.fg, align: "right", alpha: 0.85 });
};

/* ---------- minimal ---------- */

const minimal: Draw = (ctx, m, o, f) => {
  ground(ctx, m, o, f.W, f.H, false);
  if (o.photo) scrim(ctx, f.W, f.H, f.H * 0.6, o.pal.dark);
  const w = f.R - f.L, items = pick(m, o.show);
  if (o.show.route && m.route) {
    if (o.photo) drawRoute(ctx, m.route, [f.R - 250, f.top, 250, 250], { color: o.pal.ac, width: 10 });
    else drawRoute(ctx, m.route, [f.L + 40, f.top + 20, w - 80, f.bottom - f.top - 440], { color: o.pal.ac, width: 16 });
  }
  if (!o.photo && !(o.show.route && m.route)) bigNumber(ctx, m, o.pal.ac, f.W / 2, f.top + (f.bottom - f.top) * 0.36, w * 0.94);
  const more = items.slice(3).map(s => `${s.label} ${s.value} ${s.unit}`).join("   ·   "), y = f.bottom - (more ? 208 : 156);
  text(ctx, m.title, f.L, y - 68, { size: 46, weight: 700, color: o.pal.fg, max: w });
  statRow(ctx, items.slice(0, 3), f.L, y, w, o, 100);
  if (more) text(ctx, more, f.L, f.bottom - 54, { size: 30, weight: 600, color: o.pal.fg, max: w });
  if (o.show.date) text(ctx, m.date, f.L, f.bottom, { size: 27, weight: 600, color: o.pal.fg, alpha: 0.85 });
  if (o.watermark) mark(ctx, f.R, f.bottom, o.pal.fg, "right", 27);
};

/* ---------- splits and elevation ---------- */

const splits: Draw = (ctx, m, o, f) => {
  ground(ctx, m, o, f.W, f.H);
  const w = f.R - f.L, small = f.H < 1200;
  if (o.photo) { ctx.fillStyle = o.pal.dark ? "rgba(255,255,255,.18)" : "rgba(0,0,0,.18)"; ctx.fillRect(0, 0, f.W, f.H); scrim(ctx, f.W, f.H, 0, o.pal.dark); }
  let y = f.bottom;
  if (o.watermark) { mark(ctx, f.L, y, o.pal.fg, "left", 27); }
  if (o.show.date) text(ctx, m.date, f.R, y, { size: 27, weight: 600, color: o.pal.fg, align: "right", alpha: 0.85 });
  y -= 56;
  if (o.show.elev && m.profile.length) { // elevation curve
    const h = small ? 110 : 170, lo = Math.min(...m.profile), span = Math.max(10, Math.max(...m.profile) - lo), px = (i: number) => f.L + (w * i) / (m.profile.length - 1), py = (v: number) => y - 8 - ((v - lo) / span) * (h - 16);
    ctx.beginPath(); m.profile.forEach((v, i) => (i ? ctx.lineTo(px(i), py(v)) : ctx.moveTo(px(0), py(v))));
    ctx.lineWidth = 6; ctx.lineJoin = "round"; ctx.strokeStyle = o.pal.ac; ctx.stroke();
    ctx.lineTo(f.R, y); ctx.lineTo(f.L, y); ctx.closePath(); ctx.fillStyle = alpha(o.pal.ac, 0.22); ctx.fill();
    y -= h + 14;
    text(ctx, m.stats.elev ? `${m.d.profile} +${m.stats.elev.value} ${m.stats.elev.unit}` : m.d.profile, f.L, y, { size: 28, weight: 700, color: o.pal.fg }); y -= 54;
  }
  const rows = m.rows(small ? 7 : 14);
  if (rows.length) { // the longer the bar, the faster the split
    const rh = Math.min(small ? 50 : 66, (y - f.top - (small ? 250 : 420)) / rows.length), top = y - rh * rows.length;
    const sp = rows.map(r => r.speed), hi = Math.max(...sp), lo = Math.min(...sp), best = sp.indexOf(Math.max(...rows.filter(r => !r.partial).map(r => r.speed), rows.length === 1 ? sp[0] : 0));
    const lw = Math.max(...rows.map(r => measure(ctx, r.label, { size: rh * 0.6, weight: 700, fam: "head" }))) + 22, vw = Math.max(...rows.map(r => measure(ctx, r.value, { size: rh * 0.68, weight: 800, fam: "head" }))) + 24;
    rows.forEach((r, i) => {
      const ry = top + rh * i, bw = (w - lw - vw) * (hi > lo ? 0.4 + 0.6 * ((r.speed - lo) / (hi - lo)) : 1);
      text(ctx, r.label, f.L, ry + rh * 0.68, { size: rh * 0.6, weight: 700, fam: "head", color: o.pal.fg, alpha: 0.85 });
      rr(ctx, f.L + lw, ry + rh * 0.14, bw, rh * 0.66, rh * 0.2); ctx.fillStyle = i === best ? o.pal.ac : alpha(o.pal.fg, 0.42); ctx.fill();
      text(ctx, r.value, f.R, ry + rh * 0.71, { size: rh * 0.68, weight: 800, fam: "head", color: o.pal.fg, align: "right" });
    });
    y = top - 18; text(ctx, `${m.d.splits} (${m.splitUnit.replace("/", "")})`, f.L, y, { size: 28, weight: 700, color: o.pal.fg }); y -= 60;
  } else if (o.show.route && m.route && o.photo) { drawRoute(ctx, m.route, [f.L, y - 380, w, 360], { color: o.pal.ac, width: 13 }); y -= 430; }
  statRow(ctx, pick(m, o.show).filter(s => !(s.key === "elev" && m.profile.length)).slice(0, 4), f.L, y - 86, w, o, small ? 80 : 96);
  text(ctx, m.title, f.L, y - 150, { size: 46, weight: 700, color: o.pal.fg, max: w });
  if (!o.photo && !rows.length && !(o.show.route && m.route)) bigNumber(ctx, m, o.pal.ac, f.W / 2, (f.top + y - 200) / 2, w * 0.94);
};

/* ---------- polaroid ---------- */

function polaroidCard(W: number, H: number) {
  const f = frameOf(W, H), foot = 270, w = Math.min(W - 150, H < 1200 ? 720 : 930), h = Math.min(f.bottom - f.top + (H < 1500 ? 20 : 60), w * 1.12 + foot + 44);
  return { w, h, ph: h - foot - 44, x: (W - w) / 2, y: (f.top + f.bottom - h) / 2 };
}
const polaroid: Draw = (ctx, m, o, f) => {
  const c = polaroidCard(f.W, f.H), [x, y, w, h] = photoBox("polaroid", f.W, f.H);
  // wall: the photo itself, blurred by scaling it down and up again
  if (o.photo) {
    const t = document.createElement("canvas"); t.width = 18; t.height = Math.round((18 * f.H) / f.W);
    drawPhoto(t.getContext("2d")!, o.photo, 0, 0, t.width, t.height, o.view);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high"; ctx.drawImage(t, 0, 0, f.W, f.H);
    ctx.fillStyle = "rgba(20,16,12,.38)"; ctx.fillRect(0, 0, f.W, f.H);
    if (o.theme) drawMotif(ctx, f.W, f.H, o.theme);
  } else wall(ctx, f.W, f.H, o, null);
  ctx.save(); ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 60; ctx.shadowOffsetY = 24; ctx.fillStyle = "#FAF7F0"; rr(ctx, c.x, c.y, c.w, c.h, 10); ctx.fill(); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  if (o.photo) drawPhoto(ctx, o.photo, x, y, w, h, o.view);
  else {
    ctx.fillStyle = "#1A1A1A"; ctx.fillRect(x, y, w, h);
    if (m.route && o.show.route) drawRoute(ctx, m.route, [x + w * 0.16, y + h * 0.16, w * 0.68, h * 0.68], { color: o.pal.id === "white" || o.pal.dark ? "#FC4C02" : o.pal.ac, width: 14 });
    else bigNumber(ctx, m, o.pal.id === "white" || o.pal.dark ? "#FC4C02" : o.pal.ac, x + w / 2, y + h / 2, w * 0.82);
  }
  // faded film look and light edges
  const g = ctx.createRadialGradient(x + w / 2, y + h / 2, w * 0.3, x + w / 2, y + h / 2, w * 0.85);
  g.addColorStop(0, "rgba(255,214,160,.08)"); g.addColorStop(1, "rgba(60,24,0,.34)"); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  if (o.photo && m.route && o.show.route) drawRoute(ctx, m.route, [x + w - 190, y + 34, 156, 156], { color: "#FFFFFF", width: 8 });
  ctx.restore();
  const ink = "#23201C", base = y + h;
  text(ctx, o.note || m.title, x, base + 76, { size: 50, weight: 700, color: ink, max: w });
  const items = pick(m, o.show).slice(0, 4), cw = w / Math.max(1, items.length);
  items.forEach((s, i) => numUnit(ctx, s.value, s.unit, x + cw * i, base + 164, { size: 74, weight: 800, fam: "head", color: i ? ink : "#D9420B", unitColor: ink, max: cw - 18 }));
  if (o.show.date) text(ctx, `${m.dateShort} · ${m.clock}`, x, base + 224, { size: 26, weight: 600, color: ink, alpha: 0.7 });
  if (o.watermark) mark(ctx, x + w, base + 224, ink, "right", 25);
};

const DRAW: Record<PhotoKind, Draw> = { receipt, magazine, finisher, minimal, splits, polaroid };

export function renderPhoto(canvas: HTMLCanvasElement, kind: PhotoKind, ratio: Ratio, m: Model, o: PhotoOpts) {
  const [W, H] = RATIOS[ratio];
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, W, H);
  DRAW[kind](ctx, m, o, frameOf(W, H));
}
