// The 10-second route video: the run is drawn from start to finish while distance, time and climb count up.
import { climbShare, interp } from "./splits";
import { pick, type Model, type Show } from "./model";
import { backdrop, drawPhoto, fitRoute, glowStroke, mark, numUnit, scrim, text, tracePath, type Ctx, type Palette, type Photo, type View } from "./draw";
import { duration } from "../lib/format";

export const VW = 1080, VH = 1920, SECONDS = 10;
const START = 0.7, END = 7.6; // the line is drawn between these moments, then the final numbers stay
export interface VideoOpts { pal: Palette; show: Show; watermark: boolean; photo: Photo | null; view: View }

const ease = (p: number) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
const clamp = (v: number) => Math.min(1, Math.max(0, v));

// Everything that does not move is drawn once; the returned function draws one moment of the video.
export function prepareVideo(m: Model, o: VideoOpts): (ctx: Ctx, t: number) => void {
  const bg = document.createElement("canvas"); bg.width = VW; bg.height = VH;
  const b = bg.getContext("2d")!, fg = o.pal.fg, line = o.pal.id === "white" || o.pal.id === "black" ? "#FC4C02" : o.pal.ac;
  if (o.photo) {
    drawPhoto(b, o.photo, 0, 0, VW, VH, o.view);
    b.fillStyle = o.pal.dark ? "rgba(255,255,255,.22)" : "rgba(0,0,0,.28)"; b.fillRect(0, 0, VW, VH);
    scrim(b, VW, VH, VH * 0.5, o.pal.dark); scrim(b, VW, 0, VH * 0.3, o.pal.dark);
  } else backdrop(b, VW, VH, o.pal, null);
  text(b, m.title, 72, 262, { size: 58, weight: 800, color: fg, max: VW - 144 });
  if (o.show.date) text(b, `${m.date} · ${m.clock}`, 72, 314, { size: 31, weight: 600, color: fg, alpha: 0.85, max: VW - 144 });
  if (o.watermark) mark(b, VW / 2, VH - 200, fg, "center", 32);

  const box: [number, number, number, number] = [130, 420, VW - 260, 720], track = m.track;
  const path = m.route && track ? fitRoute(m.route, ...box) : null;
  if (path) { tracePath(b, path); b.lineWidth = 12; b.strokeStyle = o.pal.dark ? "rgba(0,0,0,.16)" : "rgba(255,255,255,.2)"; b.stroke(); }
  const climb = track ? climbShare(track) : null, r = m.raw;
  const finals = pick(m, o.show, ["pace", "hr", "elev", "cal"]).slice(0, 4);

  return (ctx, t) => {
    const zoom = 1 + 0.035 * clamp(t / SECONDS); // slow push-in
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
    ctx.drawImage(bg, 0, 0);
    const p = ease(clamp((t - START) / (END - START)));
    if (path && track) {
      const at = p * track.dist; let n = 1; while (n < track.d.length && track.d[n] <= at) n++;
      const i = Math.min(n, path.length - 1), tip: [number, number] = [interp(track.d, path.map(q => q[0]), at), interp(track.d, path.map(q => q[1]), at)];
      ctx.save();
      ctx.beginPath(); ctx.arc(path[0][0], path[0][1], 13, 0, 7); ctx.fillStyle = fg; ctx.fill();
      if (p > 0) { tracePath(ctx, path, i, tip); glowStroke(ctx, line, 14); }
      const pulse = p < 1 ? 1 + 0.18 * Math.sin(t * 9) : 1 + Math.max(0, 0.9 - (t - END) * 1.6);
      for (const [rad, a] of [[46 * pulse, 0.22], [30, 0.4]]) { ctx.beginPath(); ctx.arc(tip[0], tip[1], rad, 0, 7); ctx.globalAlpha = a; ctx.fillStyle = line; ctx.fill(); }
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(tip[0], tip[1], 15, 0, 7); ctx.fillStyle = "#fff"; ctx.fill();
      ctx.restore();
    } else { // no GPS: a ring that closes
      const cx = VW / 2, cy = 780, rad = 290 * zoom;
      ctx.save(); ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 7); ctx.lineWidth = 26; ctx.strokeStyle = o.pal.dark ? "rgba(0,0,0,.12)" : "rgba(255,255,255,.14)"; ctx.stroke();
      if (p > 0) { ctx.beginPath(); ctx.arc(cx, cy, rad, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); glowStroke(ctx, line, 26); }
      ctx.restore();
      text(ctx, m.sport, cx, cy + 28, { size: 92, weight: 900, fam: "head", color: fg, align: "center", max: 470 });
    }
    // counters
    const sec = track?.t ? interp(track.d, track.t, p * track.dist) : p * r.moving, main = m.stats.dist;
    if (main) numUnit(ctx, p >= 1 ? main.value : m.group === "Swim" && main.unit === "m" ? String(Math.round(p * r.dist)) : m.distAt(p * r.dist), main.unit, 72, 1390, { size: 236, weight: 900, fam: "head", color: o.pal.id === "white" ? "#fff" : o.pal.ac, unitColor: fg, unitScale: 0.36, max: VW - 144 });
    else if (m.stats.time) numUnit(ctx, duration(p * r.moving), "", 72, 1390, { size: 236, weight: 900, fam: "head", color: fg, max: VW - 144 });
    const live: [string, string, string][] = [];
    if (main && m.stats.time) live.push([m.d.time, p >= 1 ? m.stats.time.value : duration(sec), ""]);
    if (o.show.pace && m.stats.pace) live.push([m.stats.pace.label, p >= 1 ? m.stats.pace.value : p * r.dist > 60 ? m.paceOf(p * r.dist, sec) || "–" : "–", m.stats.pace.unit]);
    if (o.show.elev && m.stats.elev) live.push([m.d.elev, p >= 1 ? m.stats.elev.value : m.elevAt(r.elev * (climb && track ? interp(track.d, climb, p * track.dist) : p)), m.stats.elev.unit]);
    const cw = (VW - 144) / Math.max(1, live.length);
    live.forEach(([label, value, unit], i) => {
      text(ctx, label, 72 + cw * i, 1464, { size: 30, weight: 600, color: fg, alpha: 0.85, max: cw - 18 });
      numUnit(ctx, value, unit, 72 + cw * i, 1556, { size: 98, weight: 800, fam: "head", color: fg, max: cw - 24, unitScale: 0.38 });
    });
    // heart rate and calories arrive once the line is complete
    const extra = finals.filter(s => s.key === "hr" || s.key === "cal"), a = clamp((t - END - 0.15) / 0.5);
    if (a > 0 && extra.length) { ctx.save(); ctx.globalAlpha = a; text(ctx, extra.map(s => `${s.label} ${s.value} ${s.unit}`).join("   ·   "), 72, 1636 + (1 - a) * 18, { size: 34, weight: 700, color: fg, max: VW - 144 }); ctx.restore(); }
  };
}
