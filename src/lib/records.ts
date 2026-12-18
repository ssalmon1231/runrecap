// Turning the different inputs (Strava export rows, watch files, manual entries, cloud rows) into vault records.
import type { ActivityRecord, Pt, Source } from "./types";
import { groupOf } from "../../parse.js";

export interface LegacyActivity { id: string; date: Date; type: string; group: string; name: string; dist: number; moving: number; elapsed: number; elev: number; hr: number; cal: number }

export const fileUid = (a: { date: Date; dist: number }) => `file:${a.date.getTime()}:${Math.round(a.dist)}`;

export function fromLegacy(a: LegacyActivity, source: Source = "file"): ActivityRecord {
  return {
    uid: fileUid(a), source, externalId: String(a.id || ""), dateMs: a.date.getTime(), type: a.type, group: a.group || String(groupOf(a.type)),
    name: a.name || "", dist: a.dist || 0, moving: a.moving || 0, elapsed: a.elapsed || a.moving || 0, elev: a.elev || 0, hr: a.hr || 0, cal: a.cal || 0,
  };
}

export function manualRecord(input: { type: string; dist: number; moving: number; elev: number; name: string; dateMs: number }): ActivityRecord {
  const uid = `manual:${input.dateMs}:${Math.random().toString(36).slice(2, 8)}`;
  return { uid, source: "manual", externalId: uid, dateMs: input.dateMs, type: input.type, group: String(groupOf(input.type)), name: input.name, dist: input.dist, moving: input.moving, elapsed: input.moving, elev: input.elev, hr: 0, cal: 0 };
}

export interface CloudRow {
  id: string; source: Source; external_id: string; start_date: string; type: string; sport_group: string; name: string;
  distance_m: number; moving_sec: number; elapsed_sec: number; elev_gain_m: number; avg_hr: number; calories: number; summary_polyline: string | null;
}

export const cloudUid = (source: string, externalId: string) => (source === "strava" ? `strava:${externalId}` : externalId);

export function fromCloud(r: CloudRow): ActivityRecord {
  return {
    uid: cloudUid(r.source, r.external_id), source: r.source, externalId: r.external_id, dateMs: Date.parse(r.start_date),
    type: r.type, group: r.sport_group, name: r.name || "", dist: r.distance_m || 0, moving: r.moving_sec || 0, elapsed: r.elapsed_sec || 0,
    elev: r.elev_gain_m || 0, hr: r.avg_hr || 0, cal: r.calories || 0, polyline: r.summary_polyline || undefined, hasRoute: !!r.summary_polyline,
    cloud: true, cloudId: r.id,
  };
}

// Re-key a route map from legacy ids to record uids.
export function routesByUid(acts: LegacyActivity[], routes: Map<string, Pt[]>): Map<string, Pt[]> {
  const out = new Map<string, Pt[]>();
  for (const a of acts) { const p = routes.get(a.id); if (p) out.set(fileUid(a), p); }
  return out;
}
