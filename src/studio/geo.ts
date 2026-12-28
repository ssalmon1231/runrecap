// Heatmap geometry: group routes by area, and hide the places where they start and end.
import { haversine } from "./splits.ts";
import type { Pt } from "../lib/types";

export type LL = [number, number];
export interface Area { id: string; center: LL; uids: string[]; name: string }

// Places used only to name an area; anything further than 25 km stays unnamed.
const PLACES: [string, number, number][] = [
  ["Hà Nội", 21.03, 105.85], ["TP. Hồ Chí Minh", 10.78, 106.7], ["Đà Nẵng", 16.06, 108.22], ["Hải Phòng", 20.86, 106.68], ["Cần Thơ", 10.03, 105.78], ["Huế", 16.46, 107.59],
  ["Nha Trang", 12.24, 109.19], ["Đà Lạt", 11.94, 108.44], ["Vũng Tàu", 10.35, 107.08], ["Hạ Long", 20.95, 107.08], ["Quy Nhơn", 13.77, 109.22], ["Hội An", 15.88, 108.33],
  ["Sa Pa", 22.34, 103.84], ["Ninh Bình", 20.25, 105.97], ["Vinh", 18.68, 105.68], ["Thanh Hóa", 19.81, 105.78], ["Buôn Ma Thuột", 12.67, 108.04], ["Pleiku", 13.98, 108], ["Phan Thiết", 10.93, 108.1],
  ["Phú Quốc", 10.22, 103.96], ["Biên Hòa", 10.95, 106.82], ["Thủ Dầu Một", 10.98, 106.65], ["Bắc Ninh", 21.19, 106.07], ["Thái Nguyên", 21.59, 105.85], ["Hải Dương", 20.94, 106.33], ["Nam Định", 20.43, 106.18],
  ["Đồng Hới", 17.47, 106.62], ["Tuy Hòa", 13.09, 109.3], ["Long Xuyên", 10.39, 105.44], ["Mộc Châu", 20.84, 104.64], ["Hà Giang", 22.82, 104.98],
  ["Singapore", 1.35, 103.82], ["Bangkok", 13.75, 100.52], ["Kuala Lumpur", 3.14, 101.69], ["Tokyo", 35.68, 139.76], ["Osaka", 34.69, 135.5], ["Seoul", 37.57, 126.98], ["Taipei", 25.04, 121.56], ["Hong Kong", 22.32, 114.17],
  ["Sydney", -33.87, 151.21], ["Melbourne", -37.81, 144.96], ["London", 51.51, -0.13], ["Paris", 48.86, 2.35], ["Berlin", 52.52, 13.4], ["New York", 40.71, -74.01], ["Boston", 42.36, -71.06], ["Chicago", 41.88, -87.63], ["San Francisco", 37.77, -122.42],
];

const middle = (pts: readonly Pt[]): LL => { let a = 0, b = 0; for (const p of pts) { a += p[0]; b += p[1]; } return [a / pts.length, b / pts.length]; };

// Greedy clustering on route centres: a route joins the nearest area within `radius` metres.
export function areasOf(routes: Iterable<[string, Pt[]]>, radius = 15000): Area[] {
  const areas: Area[] = [];
  for (const [uid, pts] of routes) {
    if (pts.length < 2) continue;
    const c = middle(pts); let hit: Area | null = null, near = radius;
    for (const a of areas) { const d = haversine(a.center, c); if (d < near) { near = d; hit = a; } }
    if (hit) { const n = hit.uids.push(uid); hit.center = [hit.center[0] + (c[0] - hit.center[0]) / n, hit.center[1] + (c[1] - hit.center[1]) / n]; }
    else areas.push({ id: uid, center: c, uids: [uid], name: "" });
  }
  areas.sort((a, b) => b.uids.length - a.uids.length);
  for (const a of areas) { let near = 25000; for (const [name, la, lo] of PLACES) { const d = haversine(a.center, [la, lo]); if (d < near) { near = d; a.name = name; } } }
  return areas;
}

// The hidden circle is moved off its true centre, so the hole in the map does not point at the front door.
// The shift depends only on the place, and the circle grows to match: everything within `radius` stays hidden.
function zone(p: Pt, radius: number): { c: LL; r: number } {
  const cell = [Math.round(p[0] * 500), Math.round(p[1] * 500)], h = Math.abs(Math.sin(cell[0] * 127.1 + cell[1] * 311.7) * 43758.5453) % 1;
  const a = h * Math.PI * 2, off = radius * (0.2 + 0.15 * ((h * 97) % 1)), k = 111195;
  return { c: [p[0] + (off * Math.cos(a)) / k, p[1] + (off * Math.sin(a)) / (k * Math.cos((p[0] * Math.PI) / 180))], r: radius * 1.36 };
}

// What is left of a route once the areas around its start and finish are removed (it may fall into pieces).
export function trimPrivacy(pts: readonly Pt[], radius: number): LL[][] {
  if (!(radius > 0)) return [pts.map((p): LL => [p[0], p[1]])];
  const zones = [zone(pts[0], radius), zone(pts[pts.length - 1], radius)];
  const kx = 111195 * Math.cos((pts[0][0] * Math.PI) / 180), ky = 111195;
  // does the straight line a-b come inside a zone? (points can be far apart on long routes)
  const crosses = (a: Pt, b: Pt) => zones.some(z => {
    const ax = (a[1] - z.c[1]) * kx, ay = (a[0] - z.c[0]) * ky, dx = (b[1] - a[1]) * kx, dy = (b[0] - a[0]) * ky, l = dx * dx + dy * dy;
    const t = l ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / l)) : 0;
    return Math.hypot(ax + dx * t, ay + dy * t) < z.r;
  });
  const out: LL[][] = []; let cur: LL[] = [];
  const flush = () => { if (cur.length > 1) out.push(cur); cur = []; };
  for (let i = 0; i < pts.length; i++) {
    if (crosses(pts[i], pts[i])) { flush(); continue; }
    if (cur.length && crosses(pts[i - 1], pts[i])) flush();
    cur.push([pts[i][0], pts[i][1]]);
  }
  flush();
  return out;
}
