// Number formatting for the app shell, reusing the unit helpers of the recap cards.
import { units } from "../../cards.js";
import { CARD } from "../../i18n.js";
import type { ActivityRecord } from "./types";
import type { Lang } from "../i18n";

export const fmtUnits = (mi: boolean, lang: Lang) => units(mi, lang);
export const groupName = (g: string, lang: Lang) => (CARD[lang].groups as Record<string, string>)[g] || g;

export function pace(r: ActivityRecord, mi: boolean): string {
  if (!r.dist || !r.moving) return "";
  if (r.group === "Ride") return `${((r.dist / (mi ? 1609.344 : 1000)) / (r.moving / 3600)).toFixed(1)} ${mi ? "mph" : "km/h"}`;
  if (r.group === "Swim") { const s = r.moving / (r.dist / (mi ? 91.44 : 100)); return `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")} /${mi ? "100yd" : "100m"}`; }
  const s = Math.round(r.moving / (r.dist / (mi ? 1609.344 : 1000)));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} /${mi ? "mi" : "km"}`;
}

export function duration(sec: number): string {
  const s = Math.round(sec), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(ss).padStart(2, "0")}` : `${m}:${String(ss).padStart(2, "0")}`;
}

export function when(ms: number, lang: Lang): string {
  const d = new Date(ms), loc = lang === "vi" ? "vi-VN" : "en-US";
  return d.toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "short", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" })
    + " · " + d.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" });
}

// Monday-based week start, local time.
export function weekStart(now = new Date()): number {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

export function totals(list: ActivityRecord[]) {
  return list.reduce((s, r) => ({ n: s.n + 1, dist: s.dist + r.dist, moving: s.moving + r.moving }), { n: 0, dist: 0, moving: 0 });
}
