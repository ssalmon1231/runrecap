import type { Pt } from "../lib/types";

// A route drawn as a single SVG path (equirectangular projection, scaled to fit).
export function RouteThumb({ pts, size = 64, stroke = 3 }: { pts: Pt[] | null | undefined; size?: number; stroke?: number }) {
  if (!pts || pts.length < 2) return <div className="route-thumb empty" style={{ width: size, height: size }} />;
  const k = Math.cos((pts[0][0] * Math.PI) / 180);
  const xs = pts.map(p => p[1] * k), ys = pts.map(p => -p[0]);
  const x1 = Math.min(...xs), x2 = Math.max(...xs), y1 = Math.min(...ys), y2 = Math.max(...ys);
  const pad = stroke * 2, box = size - pad * 2;
  const sc = Math.min(box / (x2 - x1 || 1e-9), box / (y2 - y1 || 1e-9));
  const ox = pad + (box - (x2 - x1) * sc) / 2, oy = pad + (box - (y2 - y1) * sc) / 2;
  const d = "M" + xs.map((x, i) => `${(ox + (x - x1) * sc).toFixed(1)} ${(oy + (ys[i] - y1) * sc).toFixed(1)}`).join("L");
  return (
    <svg className="route-thumb" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
