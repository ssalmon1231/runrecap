// Decoration for the seasonal themes. Original shapes, placed with a fixed seed so a card always looks the same.
import { alpha, type Ctx } from "./draw";
import type { Theme } from "./templates";

const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function star(ctx: Ctx, x: number, y: number, r: number, turn = 0) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + turn + (i * Math.PI) / 5, q = i % 2 ? r * 0.382 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  ctx.closePath();
}
function flower(ctx: Ctx, x: number, y: number, r: number, turn: number, color: string) {
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i++) { const a = turn + (i * Math.PI * 2) / 5; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r * 0.56, y + Math.sin(a) * r * 0.56, r * 0.5, r * 0.4, a, 0, 7); ctx.fill(); }
  ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.arc(x, y, r * 0.17, 0, 7); ctx.fill();
}

export function drawMotif(ctx: Ctx, W: number, H: number, t: Theme) {
  const R = random(20261 + t.id.length * 97), c = t.motifColor;
  ctx.save(); ctx.lineCap = ctx.lineJoin = "round";
  if (t.motif === "blossom") { // a branch in the top right corner and another at the bottom left
    for (const [ox, oy, sx, sy] of H / W > 1.6 ? [[W, 0, -1, 1], [0, H, 1, -1]] : [[W, 0, -1, 1]]) {
      const low = oy > 0; // the bottom branch stays flat, under the text
      ctx.save(); ctx.translate(ox, oy); ctx.scale(sx, sy);
      ctx.strokeStyle = "#3A1410"; ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(-10, 40); ctx.quadraticCurveTo(W * 0.2, 70, W * 0.42, 34); if (!low) { ctx.moveTo(W * 0.1, 56); ctx.quadraticCurveTo(W * 0.14, 130, W * 0.09, 235); } ctx.stroke();
      for (const [x, y, r] of [[0.05, 60, 52], [0.15, 46, 40], [0.24, 78, 56], [0.34, 40, 42], [0.42, 38, 30], [0.13, 150, 46], [0.09, 235, 34]]) if (!low || y < 100) flower(ctx, W * x, y, r, R() * 6, c);
      ctx.restore();
    }
    for (let i = 0; i < 14; i++) { ctx.save(); ctx.translate(R() * W, R() * H); ctx.rotate(R() * 6); ctx.fillStyle = alpha(c, 0.35 + R() * 0.3); ctx.beginPath(); ctx.ellipse(0, 0, 13, 8, 0, 0, 7); ctx.fill(); ctx.restore(); }
  } else if (t.motif === "star") {
    ctx.fillStyle = alpha(c, 0.16); star(ctx, W * 0.74, H * 0.34, W * 0.5, 0.12); ctx.fill();
    for (let i = 0; i < 16; i++) { ctx.fillStyle = alpha(c, 0.3 + R() * 0.45); star(ctx, R() * W, R() * H, 9 + R() * 17, R()); ctx.fill(); }
  } else if (t.motif === "moon") {
    const x = W * 0.76, y = Math.min(H * 0.2, 300), r = W * 0.17;
    for (const [k, a] of [[1.7, 0.07], [1.35, 0.12], [1, 1]]) { ctx.fillStyle = alpha(c, a); ctx.beginPath(); ctx.arc(x, y, r * k, 0, 7); ctx.fill(); }
    ctx.fillStyle = alpha("#B98A3E", 0.22); for (const [dx, dy, q] of [[-0.35, -0.2, 0.22], [0.25, 0.3, 0.28], [0.35, -0.38, 0.13]]) { ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, q * r, 0, 7); ctx.fill(); }
    for (let i = 0; i < 60; i++) { ctx.fillStyle = alpha("#FFFFFF", 0.25 + R() * 0.6); ctx.beginPath(); ctx.arc(R() * W, R() * H * 0.75, 1.5 + R() * 3, 0, 7); ctx.fill(); }
  } else if (t.motif === "snow") {
    for (let i = 0; i < 110; i++) { ctx.fillStyle = alpha(c, 0.2 + R() * 0.55); ctx.beginPath(); ctx.arc(R() * W, R() * H, 2.5 + R() * R() * 14, 0, 7); ctx.fill(); }
    for (let i = 0; i < 7; i++) { // a few six-armed flakes
      const r = 26 + R() * 34; ctx.save(); ctx.translate(R() * W, R() * H); ctx.rotate(R()); ctx.strokeStyle = alpha(c, 0.6); ctx.lineWidth = 4;
      for (let a = 0; a < 6; a++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r); ctx.moveTo(-r * 0.22, -r * 0.82); ctx.lineTo(0, -r * 0.6); ctx.lineTo(r * 0.22, -r * 0.82); ctx.stroke(); }
      ctx.restore();
    }
  } else if (t.motif === "contour") { // height lines of two hills
    ctx.lineWidth = 3.5;
    for (const [cx, cy, n] of [[0.82, 0.16, 11], [0.1, 0.72, 10]]) for (let i = 1; i <= n; i++) {
      ctx.strokeStyle = alpha(c, 0.34 - i * 0.02); ctx.beginPath();
      for (let a = 0; a <= 90; a++) { const q = (a / 90) * Math.PI * 2, r = i * 62 * (1 + 0.16 * Math.sin(q * 3 + cx * 9) + 0.09 * Math.sin(q * 5 + i * 0.25)); ctx.lineTo(W * cx + Math.cos(q) * r * 1.2, H * cy + Math.sin(q) * r); }
      ctx.closePath(); ctx.stroke();
    }
  } else if (t.motif === "confetti") {
    const colors = [c, t.ac, "#FFD24A", "#FFFFFF"];
    for (let i = 0; i < 90; i++) { // thicker towards the top
      ctx.save(); ctx.translate(R() * W, R() * R() * H); ctx.rotate(R() * 6); ctx.fillStyle = alpha(colors[i % 4], 0.5 + R() * 0.45);
      if (i % 3) ctx.fillRect(-13, -5, 26, 10); else { ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7); ctx.fill(); }
      ctx.restore();
    }
  }
  ctx.restore();
}
