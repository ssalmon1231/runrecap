// Five stickers on a transparent background, to drop onto a Story, TikTok or CapCut project.
import { pick, type Model, type Show } from "./model";
import { alpha, drawRoute, mark, measure, numUnit, rr, text, type Ctx, type Palette } from "./draw";

export const STICKERS = ["stack", "bar", "neon", "heart", "fun"] as const;
export type StickerKind = (typeof STICKERS)[number];
export interface StickerOpts { pal: Palette; show: Show; watermark: boolean }
type Draw = (ctx: Ctx, m: Model, o: StickerOpts) => [number, number]; // draws at 0,0 and returns the size used

const P = 36; // clear margin, so shadows and glow are never cut off

const stack: Draw = (ctx, m, o) => {
  const W = 680, cx = W / 2; let y = P;
  if (o.show.route && m.route) { drawRoute(ctx, m.route, [cx - 150, y + 14, 300, 230], { color: o.pal.ac, width: 12 }); y += 268; }
  for (const s of pick(m, o.show)) {
    const big = s.key === "dist" || (!m.stats.dist && s.key === "time");
    y += 40; text(ctx, s.label, cx, y, { size: 30, weight: 700, color: o.pal.fg, align: "center", alpha: 0.9 });
    y += big ? 138 : 84;
    numUnit(ctx, s.value, s.unit, cx, y, { size: big ? 168 : 96, weight: 900, fam: "head", color: big ? o.pal.ac : o.pal.fg, align: "center", max: W - P * 2 });
    y += 22;
  }
  if (o.show.date) { y += 34; text(ctx, `${m.date} · ${m.clock}`, cx, y, { size: 27, weight: 600, color: o.pal.fg, align: "center", max: W - P * 2 }); y += 8; }
  if (o.watermark) { y += 42; mark(ctx, cx, y, o.pal.fg); }
  return [W, y + P];
};

const bar: Draw = (ctx, m, o) => {
  const items = pick(m, o.show).slice(0, 5), hasRoute = o.show.route && !!m.route;
  const W = 1080, h = 210, x = P, w = W - P * 2, dark = o.pal.dark;
  ctx.save(); ctx.shadowColor = "transparent";
  rr(ctx, x, P, w, h, 48); ctx.fillStyle = dark ? "rgba(255,255,255,.62)" : "rgba(16,16,16,.56)"; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = dark ? "rgba(255,255,255,.9)" : "rgba(255,255,255,.28)"; ctx.stroke();
  ctx.restore();
  let left = x + 34;
  if (hasRoute) { drawRoute(ctx, m.route!, [left + 6, P + 40, 126, h - 80], { color: o.pal.ac, width: 8 }); left += 160; }
  const cw = (x + w - 26 - left) / Math.max(1, items.length);
  items.forEach((s, i) => {
    const cx = left + cw * (i + 0.5);
    text(ctx, s.label, cx, P + 72, { size: 25, weight: 600, color: o.pal.fg, align: "center", max: cw - 14, alpha: 0.85 });
    numUnit(ctx, s.value, s.unit, cx, P + 150, { size: 82, weight: 800, fam: "head", color: i ? o.pal.fg : o.pal.ac, unitColor: o.pal.fg, align: "center", max: cw - 18, unitScale: 0.4 });
  });
  let y = P + h;
  if (o.watermark) { y += 44; mark(ctx, W / 2, y, o.pal.fg, "center", 27); }
  return [W, y + P];
};

const neon: Draw = (ctx, m, o) => {
  const W = 900, cx = W / 2; let y = P;
  const tube = o.pal.id === "white" ? "#34E5FF" : o.pal.id === "black" ? "#FC4C02" : o.pal.ac;
  if (o.show.route && m.route) { drawRoute(ctx, m.route, [130, y + 60, W - 260, 560], { color: tube, width: 15, glow: true, ends: "#FFFFFF" }); y += 690; }
  const keys = pick(m, o.show).slice(0, 6), rows = keys.length > 3 ? [keys.slice(0, 3), keys.slice(3)] : [keys];
  for (const row of rows) {
    const cw = (W - P * 2) / row.length;
    row.forEach((s, i) => {
      const x = P + cw * (i + 0.5);
      numUnit(ctx, s.value, s.unit, x, y + 100, { size: 112, weight: 900, fam: "head", color: o.pal.fg, align: "center", max: cw - 24, unitScale: 0.36 });
      text(ctx, s.label, x, y + 142, { size: 27, weight: 700, color: o.pal.dark ? o.pal.fg : tube, align: "center", max: cw - 20 });
    });
    y += 176;
  }
  if (o.show.date) { y += 22; text(ctx, `${m.title} · ${m.dateShort}`, cx, y, { size: 28, weight: 600, color: o.pal.fg, align: "center", max: W - P * 2 }); y += 8; }
  if (o.watermark) { y += 40; mark(ctx, cx, y, o.pal.fg); }
  return [W, y + P];
};

function heartIcon(ctx: Ctx, x: number, y: number, s: number, color: string) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 24, s / 24); ctx.beginPath();
  ctx.moveTo(12, 21); ctx.bezierCurveTo(4, 14.5, 1.5, 11, 1.5, 7.5); ctx.bezierCurveTo(1.5, 4.4, 4, 2.2, 6.8, 2.2); ctx.bezierCurveTo(9, 2.2, 11, 3.4, 12, 5.4);
  ctx.bezierCurveTo(13, 3.4, 15, 2.2, 17.2, 2.2); ctx.bezierCurveTo(20, 2.2, 22.5, 4.4, 22.5, 7.5); ctx.bezierCurveTo(22.5, 11, 20, 14.5, 12, 21);
  ctx.fillStyle = color; ctx.fill(); ctx.restore();
}

const heart: Draw = (ctx, m, o) => {
  const W = 760, L = P + 8, R = W - P - 8; let y = P;
  const red = "#FF3B4E";
  if (m.stats.hr && o.show.hr) {
    heartIcon(ctx, L, y + 34, 108, red);
    numUnit(ctx, m.stats.hr.value, m.stats.hr.unit, L + 136, y + 140, { size: 168, weight: 900, fam: "head", color: o.pal.fg, max: R - L - 140, unitScale: 0.36 });
    y += 180;
  } else if (m.stats.dist || m.stats.time) {
    const s = (m.stats.dist || m.stats.time)!;
    numUnit(ctx, s.value, s.unit, L, y + 140, { size: 168, weight: 900, fam: "head", color: o.pal.ac, max: R - L, unitScale: 0.36 });
    y += 180;
  }
  const fast = m.fastest.slice(0, 4);
  if (fast.length) {
    y += 34; text(ctx, `${m.d.fastest} (${m.splitUnit.replace("/", "")})`, L, y, { size: 29, weight: 700, color: o.pal.fg, alpha: 0.9 }); y += 18;
    const best = fast[0].speed, worst = fast[fast.length - 1].speed;
    for (const r of fast) {
      const full = R - L - 250, w = full * (best > worst ? 0.55 + 0.45 * ((r.speed - worst) / (best - worst)) : 1);
      text(ctx, `${m.unit.toUpperCase()} ${r.label}`, L, y + 46, { size: 40, weight: 700, fam: "head", color: o.pal.fg, max: 116 });
      rr(ctx, L + 124, y + 14, w, 38, 19); ctx.fillStyle = o.pal.ac; ctx.fill();
      text(ctx, r.value, R, y + 48, { size: 50, weight: 800, fam: "head", color: o.pal.fg, align: "right" });
      y += 62;
    }
  } else {
    const items = pick(m, o.show).filter(s => s.key !== "hr").slice(0, 3), cw = (R - L) / Math.max(1, items.length);
    items.forEach((s, i) => {
      text(ctx, s.label, L + cw * i, y + 40, { size: 27, weight: 700, color: o.pal.fg, max: cw - 16 });
      numUnit(ctx, s.value, s.unit, L + cw * i, y + 116, { size: 82, weight: 800, fam: "head", color: o.pal.fg, max: cw - 20 });
    });
    y += 128;
  }
  if (o.show.date) { y += 46; text(ctx, `${m.title} · ${m.dateShort}`, L, y, { size: 27, weight: 600, color: o.pal.fg, max: R - L }); }
  if (o.watermark) { y += 44; mark(ctx, L, y, o.pal.fg, "left"); }
  return [W, y + P];
};

const fun: Draw = (ctx, m, o) => {
  const W = 860, cx = W / 2; let y = P;
  const main = m.stats.dist || m.stats.time;
  if (main) { y += 92; numUnit(ctx, main.value, main.unit, cx, y, { size: 110, weight: 800, fam: "head", color: o.pal.fg, align: "center", max: W - P * 2 }); }
  const line = (n: string, what: string, emoji: string, size: number, color: string) => {
    y += size * 1.12;
    const word = { size: size * 0.36, weight: 800 as const }, head = { size, weight: 900, fam: "head" as const };
    const parts = [measure(ctx, `= ${n}`, head), measure(ctx, what, word), size * 0.72], gap = size * 0.14, k = Math.min(1, (W - P * 2) / (parts[0] + parts[1] + parts[2] + gap * 2));
    let x = cx - ((parts[0] + parts[1] + parts[2] + gap * 2) * k) / 2;
    text(ctx, `= ${n}`, x, y, { ...head, size: size * k, color }); x += (parts[0] + gap) * k;
    text(ctx, what, x, y, { ...word, size: word.size * k, color: o.pal.fg }); x += (parts[1] + gap) * k;
    text(ctx, emoji, x, y, { size: size * 0.6 * k, weight: 400 });
  };
  if (m.kcal >= 1) {
    line(m.pho, m.d.pho, "🍜", 170, o.pal.ac);
    line(m.tea, m.d.tea, "🧋", 110, o.pal.fg);
    y += 56; text(ctx, `${m.stats.cal?.value ?? ""} ${m.d.kcal}`, cx, y, { size: 28, weight: 600, color: o.pal.fg, align: "center" });
  }
  if (o.watermark) { y += 46; mark(ctx, cx, y, o.pal.fg); }
  return [W, y + P];
};

const DRAW: Record<StickerKind, Draw> = { stack, bar, neon, heart, fun };

// Draws a sticker into a canvas cut to its own size. The background stays fully transparent.
export function renderSticker(canvas: HTMLCanvasElement, kind: StickerKind, m: Model, o: StickerOpts) {
  const ctx = canvas.getContext("2d")!;
  canvas.width = canvas.height = 1; // a first pass only measures
  const [w, h] = DRAW[kind](ctx, m, o);
  canvas.width = Math.ceil(w); canvas.height = Math.ceil(h);
  if (!o.pal.dark) { ctx.shadowColor = alpha("#000000", 0.38); ctx.shadowBlur = 14; ctx.shadowOffsetY = 2; }
  DRAW[kind](ctx, m, o);
  ctx.shadowColor = "transparent";
}
