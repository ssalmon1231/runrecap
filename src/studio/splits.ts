// Distance, time and elevation along a route: per-km splits, elevation profile, position at a moment.
// Points are [lat, lon, ele?, timeMs?]. Routes in the vault are thinned, so the track is scaled
// to the workout's own distance and moving time: splits always add up to the numbers on the card.
export type TrackPt = readonly (number | null | undefined)[];

export interface Track {
  d: number[]; // metres from the start, per point
  t: number[] | null; // moving seconds from the start, per point (null without timestamps)
  ele: number[] | null;
  dist: number;
}
export interface Split { from: number; to: number; sec: number; partial: boolean }

const PAUSE_SPEED = 0.3, PAUSE_MIN = 8; // slower than 0.3 m/s for 8 s or more = standing still

export function haversine(a: TrackPt, b: TrackPt): number {
  const r = Math.PI / 180, la = a[0] as number, lb = b[0] as number;
  const x = Math.sin(((lb - la) * r) / 2) ** 2 + Math.cos(la * r) * Math.cos(lb * r) * Math.sin((((b[1] as number) - (a[1] as number)) * r) / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(x)));
}

export function buildTrack(pts: readonly TrackPt[] | null | undefined, dist = 0, moving = 0): Track | null {
  if (!pts || pts.length < 2) return null;
  const raw = [0];
  for (let i = 1; i < pts.length; i++) raw.push(raw[i - 1] + haversine(pts[i - 1], pts[i]));
  const total = raw[raw.length - 1];
  if (!(total > 0)) return null;
  const k = dist > 0 ? dist / total : 1, d = raw.map(v => v * k);

  let t: number[] | null = null;
  if (pts.every((p, i) => Number.isFinite(p[3]) && (!i || (p[3] as number) >= (pts[i - 1][3] as number))) && (pts[pts.length - 1][3] as number) > (pts[0][3] as number)) {
    t = [0];
    for (let i = 1; i < pts.length; i++) {
      const dt = ((pts[i][3] as number) - (pts[i - 1][3] as number)) / 1000;
      t.push(t[i - 1] + (dt >= PAUSE_MIN && (d[i] - d[i - 1]) / dt < PAUSE_SPEED ? 0 : dt));
    }
    const sum = t[t.length - 1], f = sum > 0 && moving > 0 ? moving / sum : 1;
    // timestamps that disagree badly with the workout's moving time would give made-up splits
    if (!(sum > 0) || f < 0.75 || f > 1.2) t = null;
    else t = t.map(v => v * f);
  }

  let ele: number[] | null = null;
  const known = pts.filter(p => Number.isFinite(p[2])).length;
  if (known > pts.length * 0.8) {
    let last = pts.find(p => Number.isFinite(p[2]))![2] as number;
    ele = pts.map(p => (last = Number.isFinite(p[2]) ? (p[2] as number) : last));
  }
  return { d, t, ele, dist: d[d.length - 1] };
}

// Value of `ys` where `xs` (ascending) reaches x.
export function interp(xs: number[], ys: number[], x: number): number {
  if (x <= xs[0]) return ys[0];
  const n = xs.length - 1;
  if (x >= xs[n]) return ys[n];
  let lo = 0, hi = n;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (xs[m] <= x) lo = m; else hi = m; }
  const w = xs[hi] - xs[lo];
  return w > 0 ? ys[lo] + ((ys[hi] - ys[lo]) * (x - xs[lo])) / w : ys[hi];
}

// Time per `step` metres. A remainder under 5 % of a step is dropped, a longer one is marked partial.
export function splitsOf(track: Track | null, step: number): Split[] {
  if (!track?.t || !(step > 0)) return [];
  const out: Split[] = [], at = (x: number) => interp(track.d, track.t!, x);
  for (let from = 0; track.dist - from > step * 0.05; from += step) {
    const full = track.dist - from >= step * 0.995, to = full ? Math.min(from + step, track.dist) : track.dist;
    out.push({ from, to, sec: at(to) - at(from), partial: !full });
  }
  return out;
}

// The finest step (in whole units) that needs at most `max` rows.
export function niceStep(dist: number, unit: number, max: number): number {
  for (const n of [1, 2, 5, 10, 20, 50, 100]) if (dist / (n * unit) <= max) return n;
  return Math.ceil(dist / unit / max);
}

export const fastestSplits = (s: Split[], n: number) => s.filter(x => !x.partial && x.sec > 0).sort((a, b) => a.sec / (a.to - a.from) - b.sec / (b.to - b.from)).slice(0, n);

// Elevation at n evenly spaced distances.
export function profile(track: Track | null, n: number): number[] {
  if (!track?.ele) return [];
  return Array.from({ length: n }, (_, i) => interp(track.d, track.ele!, (track.dist * i) / (n - 1)));
}

// Share of the total climb (0..1) already done at each point.
export function climbShare(track: Track): number[] | null {
  if (!track.ele) return null;
  const c = [0];
  for (let i = 1; i < track.ele.length; i++) c.push(c[i - 1] + Math.max(0, track.ele[i] - track.ele[i - 1]));
  const sum = c[c.length - 1];
  return sum > 0 ? c.map(v => v / sum) : null;
}
