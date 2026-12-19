// Canvas 2D building blocks shared by the stickers, photo cards and the route video.
import type { Pt } from "../lib/types";

export type Ctx = CanvasRenderingContext2D;
export interface Palette { id: string; fg: string; ac: string; dark: boolean } // dark = dark text, needs a light backdrop
export const PALETTES: Palette[] = [
  { id: "white", fg: "#FFFFFF", ac: "#FFFFFF", dark: false },
  { id: "black", fg: "#111111", ac: "#111111", dark: true },
  { id: "orange", fg: "#FFFFFF", ac: "#FC4C02", dark: false },
  { id: "lime", fg: "#FFFFFF", ac: "#C6F432", dark: false },
  { id: "gold", fg: "#FFFFFF", ac: "#FFC83D", dark: false },
];
export const SITE = "runrecap.site";

const FAMILY = {
  head: '"Barlow Condensed", "Arial Narrow", sans-serif',
  body: '"Be Vietnam Pro", system-ui, sans-serif',
  mono: 'ui-monospace, "Roboto Mono", Menlo, Consolas, "Courier New", monospace',
};
export interface TextOpts { size: number; weight?: number; fam?: keyof typeof FAMILY; color?: string; align?: CanvasTextAlign; max?: number; track?: number; alpha?: number }

// Canvas text does not trigger font loading, so load every weight (Latin and Vietnamese files) first.
let fonts: Promise<unknown> | null = null;
export const loadFonts = () => (fonts ??= Promise.all(
  [...[600, 700, 800, 900].map(w => `${w} 40px "Barlow Condensed"`), ...[400, 600, 700, 800].map(w => `${w} 40px "Be Vietnam Pro"`)].map(f => document.fonts.load(f, "Aaáếđ0").catch(() => [])),
));

function setFont(ctx: Ctx, o: TextOpts, size = o.size) {
  ctx.font = `${o.weight ?? 600} ${size}px ${FAMILY[o.fam ?? "body"]}`;
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${(o.track ?? 0) * size}px`;
}
export function measure(ctx: Ctx, s: string, o: TextOpts): number { ctx.save(); setFont(ctx, o); const w = ctx.measureText(s).width; ctx.restore(); return w; }

// Draws one line on its baseline, shrinking it to fit `max`. Returns the width and size used.
export function text(ctx: Ctx, s: string, x: number, y: number, o: TextOpts): { w: number; size: number } {
  ctx.save();
  setFont(ctx, o);
  let w = ctx.measureText(s).width, size = o.size;
  if (o.max && w > o.max) {
    size = Math.max(o.size * 0.45, (o.size * o.max) / w);
    setFont(ctx, o, size);
    w = ctx.measureText(s).width;
    if (w > o.max) { while (s.length > 1 && ctx.measureText(s + "…").width > o.max) s = s.slice(0, -1).trimEnd(); s += "…"; w = ctx.measureText(s).width; }
  }
  ctx.fillStyle = o.color ?? "#fff"; ctx.textAlign = o.align ?? "left"; ctx.textBaseline = "alphabetic";
  if (o.alpha != null) ctx.globalAlpha *= o.alpha;
  ctx.fillText(s, x, y);
  ctx.restore();
  return { w, size };
}

// A number with its smaller unit on the same baseline.
export function numUnit(ctx: Ctx, value: string, unit: string, x: number, y: number, o: TextOpts & { unitColor?: string; unitScale?: number }) {
  const us = o.unitScale ?? 0.42, gap = unit ? o.size * 0.08 : 0;
  const wv = measure(ctx, value, o), wu = unit ? measure(ctx, unit, { ...o, size: o.size * us, weight: 700 }) : 0;
  const k = o.max && wv + gap + wu > o.max ? o.max / (wv + gap + wu) : 1, total = (wv + gap + wu) * k;
  const x0 = o.align === "center" ? x - total / 2 : o.align === "right" ? x - total : x;
  text(ctx, value, x0, y, { ...o, size: o.size * k, align: "left", max: undefined });
  if (unit) text(ctx, unit, x0 + (wv + gap) * k, y, { ...o, size: o.size * us * k, weight: 700, align: "left", color: o.unitColor ?? o.color, max: undefined });
  return total;
}

// Split into lines no wider than max (at most `lines`).
export function wrap(ctx: Ctx, s: string, o: TextOpts, max: number, lines: number): string[] {
  const out: string[] = []; let cur = "";
  for (const w of s.trim().split(/\s+/)) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && measure(ctx, next, o) > max && out.length < lines - 1) { out.push(cur); cur = w; } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}

export function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// "#RRGGBB" with an alpha.
export const alpha = (hex: string, a: number) => hex + Math.round(Math.min(1, Math.max(0, a)) * 255).toString(16).padStart(2, "0");

// Black or white, whichever reads better on a colour.
export function inkOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? "#111111" : "#FFFFFF";
}

/* ---------- routes ---------- */

// Fits a route into a box (equirectangular, centred).
export function fitRoute(pts: Pt[], x: number, y: number, w: number, h: number): [number, number][] {
  const k = Math.cos((pts[0][0] * Math.PI) / 180);
  let x1 = Infinity, x2 = -Infinity, y1 = Infinity, y2 = -Infinity;
  for (const p of pts) { const px = p[1] * k, py = -p[0]; x1 = Math.min(x1, px); x2 = Math.max(x2, px); y1 = Math.min(y1, py); y2 = Math.max(y2, py); }
  const s = Math.min(w / (x2 - x1 || 1e-9), h / (y2 - y1 || 1e-9));
  const ox = x + (w - (x2 - x1) * s) / 2, oy = y + (h - (y2 - y1) * s) / 2;
  return pts.map(p => [ox + (p[1] * k - x1) * s, oy + (-p[0] - y1) * s]);
}
export function tracePath(ctx: Ctx, p: [number, number][], n = p.length, tip?: [number, number]) {
  ctx.beginPath();
  for (let i = 0; i < n; i++) if (i) ctx.lineTo(p[i][0], p[i][1]); else ctx.moveTo(p[i][0], p[i][1]);
  if (tip) ctx.lineTo(tip[0], tip[1]);
  ctx.lineJoin = ctx.lineCap = "round";
}
export function drawRoute(ctx: Ctx, pts: Pt[], box: [number, number, number, number], o: { color: string; width: number; glow?: boolean; ends?: string }) {
  const p = fitRoute(pts, ...box);
  ctx.save();
  tracePath(ctx, p);
  ctx.strokeStyle = o.color;
  if (o.glow) glowStroke(ctx, o.color, o.width); else { ctx.lineWidth = o.width; ctx.stroke(); }
  if (o.ends) for (const [q, fill] of [[p[0], o.ends], [p[p.length - 1], o.color]] as const) {
    ctx.beginPath(); ctx.arc(q[0], q[1], o.width * 1.15, 0, Math.PI * 2);
    ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = o.width * 0.45; ctx.strokeStyle = o.ends; ctx.stroke();
  }
  ctx.restore();
}
// A neon tube: wide faint strokes, then the line, then a light core. No shadowBlur, which is slow on phones.
export function glowStroke(ctx: Ctx, color: string, w: number) {
  for (const [k, a] of [[5, 0.07], [3.4, 0.11], [2.1, 0.22]]) { ctx.lineWidth = w * k; ctx.strokeStyle = alpha(color, a); ctx.stroke(); }
  ctx.lineWidth = w; ctx.strokeStyle = color; ctx.stroke();
  ctx.lineWidth = w * 0.35; ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.stroke();
}

/* ---------- background photo ---------- */

export interface Photo { img: HTMLCanvasElement; w: number; h: number }
export interface View { cx: number; cy: number; zoom: number } // centre of the crop (0..1 of the photo) and zoom (1 = cover)
export const VIEW0: View = { cx: 0.5, cy: 0.5, zoom: 1 };

export const coverScale = (p: Photo, w: number, h: number, zoom: number) => Math.max(w / p.w, h / p.h) * zoom;
export function clampView(p: Photo, w: number, h: number, v: View): View {
  const zoom = Math.min(5, Math.max(1, v.zoom)), s = coverScale(p, w, h, zoom), hw = w / s / p.w / 2, hh = h / s / p.h / 2;
  return { zoom, cx: Math.min(1 - hw, Math.max(hw, v.cx)), cy: Math.min(1 - hh, Math.max(hh, v.cy)) };
}
export function drawPhoto(ctx: Ctx, p: Photo, x: number, y: number, w: number, h: number, view: View) {
  const v = clampView(p, w, h, view), s = coverScale(p, w, h, v.zoom), sw = w / s, sh = h / s;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(p.img, v.cx * p.w - sw / 2, v.cy * p.h - sh / 2, sw, sh, x, y, w, h);
}

// Decodes a picture and keeps at most 2160 px on the long side, so phones do not run out of memory.
export async function loadPhoto(file: Blob, max = 2160): Promise<Photo> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((ok, bad) => { img.onload = () => ok(); img.onerror = () => bad(new Error("photo")); img.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return { img: c, w: c.width, h: c.height };
  } finally { URL.revokeObjectURL(url); }
}

// Average brightness (0..1) of an area that has already been drawn.
let probe: HTMLCanvasElement | null = null;
export function brightness(ctx: Ctx, x: number, y: number, w: number, h: number): number {
  probe ??= Object.assign(document.createElement("canvas"), { width: 12, height: 12 });
  const p = probe.getContext("2d", { willReadFrequently: true })!;
  p.drawImage(ctx.canvas, x, y, w, h, 0, 0, 12, 12);
  const d = p.getImageData(0, 0, 12, 12).data; let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722;
  return sum / (d.length / 4) / 255;
}

// A gradient behind the text, only as strong as the picture needs. `from` is the solid end.
export function scrim(ctx: Ctx, W: number, from: number, to: number, dark: boolean) {
  const top = Math.min(from, to), h = Math.abs(to - from), b = brightness(ctx, 0, top, W, h), need = dark ? 1 - b : b;
  const a = Math.min(0.9, 0.35 + need * 0.75), c = dark ? "#FFFFFF" : "#000000";
  const g = ctx.createLinearGradient(0, from, 0, to);
  g.addColorStop(0, alpha(c, a)); g.addColorStop(0.45, alpha(c, a * 0.72)); g.addColorStop(1, alpha(c, 0));
  ctx.fillStyle = g; ctx.fillRect(0, top, W, h);
}

// Without a photo: a plain studio backdrop tinted with the accent colour.
export function backdrop(ctx: Ctx, W: number, H: number, pal: Palette, route: Pt[] | null) {
  const tint = pal.id === "white" || pal.id === "black" ? "#FC4C02" : pal.ac;
  ctx.fillStyle = pal.dark ? "#F3EEE6" : "#111111"; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W * 0.85, H * 0.08, 0, W * 0.85, H * 0.08, H * 0.75);
  g.addColorStop(0, alpha(tint, pal.dark ? 0.35 : 0.5)); g.addColorStop(1, alpha(tint, 0));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (route) drawRoute(ctx, route, [-W * 0.15, H * 0.08, W * 1.3, H * 0.84], { color: alpha(pal.dark ? "#000000" : "#FFFFFF", 0.06), width: 46 });
}
export const mark = (ctx: Ctx, x: number, y: number, color: string, align: CanvasTextAlign = "center", size = 30) =>
  text(ctx, SITE, x, y, { size, weight: 700, color, align, alpha: 0.8, track: 0.02 });
