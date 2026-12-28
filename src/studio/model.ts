// One workout, turned into the numbers and words the studio draws.
import { KCAL_PER_H, KCAL_PER_KM, PHO_KCAL } from "../../stats.js";
import { duration, fmtUnits, groupName } from "../lib/format";
import type { ActivityRecord, Pt } from "../lib/types";
import type { Lang } from "../i18n";
import { STUDIO } from "./text";
import { buildTrack, niceStep, profile, splitsOf, type Split, type Track } from "./splits";

export type StatKey = "dist" | "time" | "pace" | "elev" | "hr" | "cal";
export type ToggleKey = "route" | "pace" | "elev" | "hr" | "cal" | "date";
export type Show = Record<ToggleKey, boolean>;
export interface Stat { key: StatKey; label: string; value: string; unit: string }
export interface Row { label: string; value: string; speed: number; partial: boolean } // one split; speed in m/s

const TEA_KCAL = 350;

export interface Model {
  lang: Lang; d: (typeof STUDIO)["vi"]["d"]; group: string; sport: string; title: string; date: string; dateShort: string; clock: string;
  unit: string; unitM: number; stats: Partial<Record<StatKey, Stat>>;
  route: Pt[] | null; track: Track | null; rows: (max: number) => Row[]; splitUnit: string; fastest: Row[]; profile: number[];
  kcal: number; kcalEstimated: boolean; pho: string; tea: string; raceLabel: string; id: string;
  distAt: (m: number) => string; elevAt: (m: number) => string; paceOf: (dist: number, sec: number) => string; raw: ActivityRecord;
}

// Pace (run, walk), speed (ride) or time per 100 (swim), without its unit.
function rate(group: string, dist: number, sec: number, mi: boolean, n: (v: number, dp?: number) => string): string {
  if (!(dist > 0) || !(sec > 0)) return "";
  if (group === "Ride") return n((dist / (mi ? 1609.344 : 1000)) / (sec / 3600), 1);
  const s = Math.round(sec / (dist / (group === "Swim" ? (mi ? 91.44 : 100) : mi ? 1609.344 : 1000)));
  return s < 6000 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "";
}

const RACES: [string, number, number][] = [["5K", 4900, 5400], ["10K", 9800, 10600], ["HALF MARATHON", 20900, 21900], ["MARATHON", 42000, 43600]];

export function buildModel(r: ActivityRecord, pts: Pt[] | null, lang: Lang, mi: boolean): Model {
  const u = fmtUnits(mi, lang), d = STUDIO[lang].d, ride = r.group === "Ride";
  const when = new Date(r.dateMs), loc = u.loc;
  const track = buildTrack(pts, r.dist, r.moving);
  const rateUnit = ride ? (mi ? "mph" : "km/h") : r.group === "Swim" ? (mi ? "/100yd" : "/100m") : mi ? "/mi" : "/km";
  const kcalEstimated = !(r.cal > 0);
  const kcal = r.cal > 0 ? r.cal
    : r.dist > 0 ? ((KCAL_PER_KM as Record<string, number>)[r.group] ?? 30) * (r.dist / 1000)
    : ((KCAL_PER_H as Record<string, number>)[r.group] ?? 300) * (r.moving / 3600);

  const stats: Model["stats"] = {};
  const add = (key: StatKey, label: string, value: string, unit = "") => { if (value) stats[key] = { key, label, value, unit }; };
  if (r.dist > 0) add("dist", d.dist, r.group === "Swim" && !mi ? u.n(r.dist) : u.d(r.dist, 2), r.group === "Swim" && !mi ? "m" : u.short);
  if (r.moving > 0) add("time", d.time, duration(r.moving));
  add("pace", ride ? d.speed : d.pace, rate(r.group, r.dist, r.moving, mi, u.n), rateUnit);
  if (r.elev >= 1) add("elev", d.elev, u.e(r.elev), u.eu);
  if (r.hr > 0) add("hr", d.hr, u.n(r.hr), d.bpm);
  if (kcal >= 1) add("cal", d.cal, (kcalEstimated ? "~" : "") + u.n(kcal), d.kcal);

  const toRows = (s: Split[]): Row[] => s.map(x => {
    const a = Math.round(x.from / u.k) + 1, b = Math.round(x.to / u.k);
    return {
      label: x.partial ? u.n(x.to / u.k, 1) : b > a ? `${a}–${b}` : String(a),
      value: rate(r.group, x.to - x.from, x.sec, mi, u.n), speed: (x.to - x.from) / x.sec, partial: x.partial,
    };
  });
  const single = splitsOf(track, u.k);
  const race = r.group === "Run" ? RACES.find(([, a, b]) => r.dist >= a && r.dist <= b) : undefined;
  return {
    lang, d, group: r.group, sport: groupName(r.group, lang), title: r.name || groupName(r.group, lang), raw: r,
    date: when.toLocaleDateString(loc, { day: "numeric", month: "long", year: "numeric" }),
    dateShort: when.toLocaleDateString(loc, { day: "2-digit", month: "2-digit", year: "numeric" }),
    clock: when.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" }),
    unit: u.short, unitM: u.k, stats, route: pts && pts.length > 1 && track ? pts : null, track,
    rows: max => toRows(splitsOf(track, niceStep(r.dist || 1, u.k, max) * u.k)), splitUnit: rateUnit,
    fastest: toRows(single.filter(x => !x.partial && x.sec > 0)).sort((a, b) => b.speed - a.speed),
    profile: profile(track, 160), kcal, kcalEstimated, pho: u.n(kcal / PHO_KCAL, 1), tea: u.n(kcal / TEA_KCAL, 1),
    raceLabel: race ? race[0] : "", id: String(Math.floor(r.dateMs / 60000) % 1_000_000).padStart(6, "0"),
    distAt: m => u.d(m, 2), elevAt: u.e, paceOf: (dist, sec) => rate(r.group, dist, sec, mi, u.n),
  };
}

// The stats to draw, in order, honouring the on/off switches. Distance and time always stay.
export const pick = (m: Model, show: Show, keys: StatKey[] = ["dist", "time", "pace", "elev", "hr", "cal"]): Stat[] =>
  keys.filter(k => k === "dist" || k === "time" || show[k as ToggleKey]).map(k => m.stats[k]).filter((s): s is Stat => !!s);
