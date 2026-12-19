// Weekly and monthly totals, week streak, personal records and the yearly goal. Pure functions, local time.
import { buildTrack } from "./splits.ts";
import type { ActivityRecord, Pt } from "../lib/types";

export interface Totals { n: number; dist: number; moving: number; elev: number }
export interface DayTotal extends Totals { date: Date }
export interface Period { start: Date; end: Date; days: DayTotal[]; total: Totals; prev: Totals; change: number | null; toDate: boolean; best: number; records: ActivityRecord[] }

const zero = (): Totals => ({ n: 0, dist: 0, moving: 0, elev: 0 });
const add = (t: Totals, r: ActivityRecord) => { t.n++; t.dist += r.dist; t.moving += r.moving; t.elev += r.elev; return t; };
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const weekStartOf = (d: Date) => addDays(d, -((d.getDay() + 6) % 7)); // Monday
const inSport = (sport: string) => (r: ActivityRecord) => sport === "All" || r.group === sport;

// Totals from `start` (inclusive) to `end` (exclusive), next to the period before it. A period that is still
// running is compared with the same part of the previous one: Wednesday against Monday to Wednesday.
function period(all: ActivityRecord[], start: Date, end: Date, prevStart: Date, sport: string, now: Date): Period {
  const days: DayTotal[] = [];
  for (let d = start; d < end; d = addDays(d, 1)) days.push({ date: d, ...zero() });
  const toDate = now >= start && now < end, total = zero(), prev = zero(), records: ActivityRecord[] = [];
  const passed = Math.round((addDays(now, 0).getTime() - start.getTime()) / 864e5);
  const prevEnd = toDate ? new Date(Math.min(start.getTime(), addDays(prevStart, passed).getTime() + (now.getTime() - addDays(now, 0).getTime()))) : start;
  for (const r of all) {
    if (!inSport(sport)(r)) continue;
    if (r.dateMs >= start.getTime() && r.dateMs < end.getTime()) {
      add(total, r); records.push(r);
      const at = new Date(r.dateMs), i = Math.round((addDays(at, 0).getTime() - start.getTime()) / 864e5);
      if (days[i]) add(days[i], r);
    } else if (r.dateMs >= prevStart.getTime() && r.dateMs < prevEnd.getTime()) add(prev, r);
  }
  const key = total.dist > 0 && prev.dist > 0 ? "dist" : "moving";
  let best = -1;
  days.forEach((d, i) => { if (d.n && (best < 0 || (d.dist || d.moving / 1e6) > (days[best].dist || days[best].moving / 1e6))) best = i; });
  return { start, end, days, total, prev, change: prev[key] > 0 && total.n ? total[key] / prev[key] - 1 : null, toDate, best, records };
}

export function weekStats(all: ActivityRecord[], anyDay: Date, sport = "All", now = new Date()): Period {
  const s = weekStartOf(anyDay);
  return period(all, s, addDays(s, 7), addDays(s, -7), sport, now);
}
export function monthStats(all: ActivityRecord[], year: number, month: number, sport = "All", now = new Date()): Period {
  return period(all, new Date(year, month, 1), new Date(year, month + 1, 1), new Date(year, month - 1, 1), sport, now);
}

// Consecutive weeks with at least one workout. A week that has only just started does not break the streak.
export function weekStreak(all: ActivityRecord[], now = new Date()): { weeks: number; thisWeek: boolean } {
  const seen = new Set(all.map(r => weekStartOf(new Date(r.dateMs)).getTime()));
  let w = weekStartOf(now), n = 0;
  const thisWeek = seen.has(w.getTime());
  if (!thisWeek) w = addDays(w, -7);
  while (seen.has(w.getTime())) { n++; w = addDays(w, -7); }
  return { weeks: n, thisWeek };
}

/* ---------- yearly goal ---------- */

export interface Goal { done: number; target: number; share: number; ahead: number; perWeek: number; finish: Date | null } // metres
export function goalProgress(all: ActivityRecord[], targetM: number, year: number, sport = "All", now = new Date()): Goal {
  const start = new Date(year, 0, 1).getTime(), end = new Date(year + 1, 0, 1).getTime(), t = Math.min(end, Math.max(start, now.getTime()));
  const done = all.filter(r => r.dateMs >= start && r.dateMs < end && inSport(sport)(r)).reduce((s, r) => s + r.dist, 0);
  const part = (t - start) / (end - start), left = Math.max(0, targetM - done), weeksLeft = (end - t) / (7 * 864e5);
  // the forecast needs two weeks of the year to mean anything
  const speed = part > 14 / 365 ? done / (t - start) : 0, finish = left && speed > 0 ? new Date(t + left / speed) : null;
  return { done, target: targetM, share: targetM > 0 ? done / targetM : 0, ahead: done - targetM * part, perWeek: left && weeksLeft > 0 ? left / Math.max(1, weeksLeft) : 0, finish };
}

/* ---------- personal records ---------- */

export type RaceKey = "1K" | "5K" | "10K" | "HM" | "FM";
export type PRKey = RaceKey | "longest" | "climb";
export interface PR { key: PRKey; value: number; uid: string; dateMs: number; prev: number | null; effort: boolean } // seconds, or metres for longest / climb
// distance, and a floor just under the world record: anything faster is a GPS error
const RACES: [RaceKey, number, number][] = [["1K", 1000, 130], ["5K", 5000, 750], ["10K", 10000, 1560], ["HM", 21097.5, 3390], ["FM", 42195, 7100]];

// Fastest `want` metres inside a run, by the clock (stops included), from the recorded points.
export function bestEffort(d: number[], sec: number[], want: number): number | null {
  if (d[d.length - 1] < want) return null;
  let best = Infinity, j = 0;
  for (let i = 1; i < d.length; i++) { // window ends at point i and starts between j and j+1
    if (d[i] < want) continue;
    while (d[j + 1] <= d[i] - want) j++;
    const gap = d[j + 1] - d[j], from = gap > 0 ? sec[j] + ((sec[j + 1] - sec[j]) * (d[i] - want - d[j])) / gap : sec[j];
    best = Math.min(best, sec[i] - from);
  }
  return Number.isFinite(best) && best > 0 ? best : null;
}

// Records in time order, so each one knows the mark it beat. Runs only; longest / climb use the main sport.
export function detectPRs(all: ActivityRecord[], routes: Map<string, Pt[]>): PR[] {
  const list = [...all].sort((a, b) => a.dateMs - b.dateMs), best = new Map<PRKey, PR>();
  const put = (key: PRKey, value: number, r: ActivityRecord, better: boolean, effort = false) => {
    if (better) best.set(key, { key, value, uid: r.uid, dateMs: r.dateMs, prev: best.get(key)?.value ?? null, effort });
  };
  const byGroup = new Map<string, number>();
  for (const r of list) byGroup.set(r.group, (byGroup.get(r.group) || 0) + r.dist);
  const main = byGroup.get("Run") ? "Run" : [...byGroup].sort((a, b) => b[1] - a[1])[0]?.[0];
  for (const r of list) {
    if (r.group === main) {
      if (r.dist > 0) put("longest", r.dist, r, r.dist > (best.get("longest")?.value ?? 0));
      if (r.elev >= 10) put("climb", r.elev, r, r.elev > (best.get("climb")?.value ?? 0));
    }
    if (r.group !== "Run" || !(r.dist > 0) || !(r.moving > 0)) continue;
    const pts = routes.get(r.uid), timed = !!pts && pts.length > 20 && pts.every((p, i) => Number.isFinite(p[3]) && (!i || (p[3] as number) >= (pts[i - 1][3] as number)));
    const d = timed ? buildTrack(pts, r.dist)?.d : undefined, sec = d ? pts!.map(p => ((p[3] as number) - (pts![0][3] as number)) / 1000) : null;
    for (const [key, want, floor] of RACES) {
      let v: number | null = null, effort = false;
      if (d && sec && r.dist >= want) {
        v = bestEffort(d, sec, want); effort = r.dist > want * 1.06;
        if (v && v < ((r.moving * want) / r.dist) * 0.5) v = null; // twice the run's own pace: the GPS jumped
      }
      else if (r.dist >= want * 0.995 && r.dist <= want * 1.06) v = (r.moving * Math.min(want, r.dist)) / r.dist; // no timeline: the whole run, if it is that distance
      if (v && v >= floor) { v = Math.round(v); put(key, v, r, v < (best.get(key)?.value ?? Infinity), effort); }
    }
  }
  const order: PRKey[] = ["1K", "5K", "10K", "HM", "FM", "longest", "climb"];
  return order.map(k => best.get(k)).filter((p): p is PR => !!p);
}
// A record counts as new for two weeks, and only if it beat an earlier mark.
export const isNewPR = (p: PR, now = Date.now()) => p.prev !== null && now - p.dateMs < 14 * 864e5;
