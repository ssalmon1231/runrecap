// Strava API v3 client for the server. Tokens never leave the server; access tokens are refreshed here.
// Rules we follow (Strava API Agreement): only show an athlete their own data, delete data on deauthorize / delete events.
import { db, must } from "./supabase.js";
import { decrypt, encrypt } from "./crypto.js";
import { env, HttpError } from "./http.js";

const API = "https://www.strava.com/api/v3";
const TOKEN_URL = "https://www.strava.com/oauth/token";
export const SCOPE = "read,activity:read_all";

export class StravaAuthError extends HttpError {
  constructor() { super(401, "strava_auth_revoked"); }
}

export interface StravaAthlete { id: number; firstname?: string; lastname?: string; profile?: string; profile_medium?: string }
export interface StravaTokens { access_token: string; refresh_token: string; expires_at: number; athlete?: StravaAthlete }
export interface Connection { user_id: string; athlete_id: number; access_token_enc: string; refresh_token_enc: string; expires_at: string; scope: string; last_synced_at: string | null }

async function tokenRequest(params: Record<string, string>): Promise<StravaTokens> {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ client_id: env("STRAVA_CLIENT_ID"), client_secret: env("STRAVA_CLIENT_SECRET"), ...params }),
  });
  if (res.status === 400 || res.status === 401) throw new StravaAuthError();
  if (res.status === 429) throw new HttpError(429, "strava_rate_limited");
  if (!res.ok) throw new HttpError(502, "strava_token_failed");
  return res.json() as Promise<StravaTokens>;
}

export const exchangeCode = (code: string) => tokenRequest({ code, grant_type: "authorization_code" });
export const refreshTokens = (refresh_token: string) => tokenRequest({ refresh_token, grant_type: "refresh_token" });

export async function loadConnection(by: { userId?: string; athleteId?: number }): Promise<Connection | null> {
  let q = db().from("strava_connections").select("*");
  q = by.userId ? q.eq("user_id", by.userId) : q.eq("athlete_id", by.athleteId!);
  return must(await q.maybeSingle()) as Connection | null;
}

export async function saveTokens(userId: string, athleteId: number, t: StravaTokens, scope?: string) {
  const row: Record<string, unknown> = {
    user_id: userId, athlete_id: athleteId,
    access_token_enc: encrypt(t.access_token), refresh_token_enc: encrypt(t.refresh_token),
    expires_at: new Date(t.expires_at * 1000).toISOString(), updated_at: new Date().toISOString(),
  };
  if (scope != null) row.scope = scope;
  must(await db().from("strava_connections").upsert(row, { onConflict: "user_id" }));
}

// A valid access token, refreshed when it expires within 2 minutes.
export async function accessToken(c: Connection): Promise<string> {
  if (new Date(c.expires_at).getTime() - Date.now() > 120_000) return decrypt(c.access_token_enc);
  const t = await refreshTokens(decrypt(c.refresh_token_enc));
  await saveTokens(c.user_id, c.athlete_id, t);
  return t.access_token;
}

// GET from the Strava API. null on 404 (deleted, or not visible with our scope).
export async function stravaGet<T>(path: string, token: string): Promise<T | null> {
  const res = await fetch(API + path, { headers: { authorization: `Bearer ${token}` } });
  if (res.status === 404) return null;
  if (res.status === 401) throw new StravaAuthError();
  if (res.status === 429) throw new HttpError(429, "strava_rate_limited");
  if (!res.ok) throw new HttpError(502, `strava_${res.status}`);
  return res.json() as Promise<T>;
}

export async function deauthorize(token: string) {
  await fetch("https://www.strava.com/oauth/deauthorize", { method: "POST", headers: { authorization: `Bearer ${token}` } }).catch(() => {});
}

// Remove everything we hold from Strava for this user (deauthorize, disconnect, account deletion).
export async function purgeStrava(userId: string, deleteActivities = true) {
  if (deleteActivities) must(await db().from("activities").delete().eq("user_id", userId).eq("source", "strava"));
  must(await db().from("strava_connections").delete().eq("user_id", userId));
  must(await db().from("profiles").update({ strava_connected: false, updated_at: new Date().toISOString() }).eq("id", userId));
}

/* ---------- activities ---------- */

const GROUP: Record<string, string> = {
  Run: "Run", TrailRun: "Run", VirtualRun: "Run",
  Ride: "Ride", MountainBikeRide: "Ride", GravelRide: "Ride", EBikeRide: "Ride", EMountainBikeRide: "Ride", VirtualRide: "Ride", Velomobile: "Ride", Handcycle: "Ride",
  Swim: "Swim", Walk: "Walk", Hike: "Hike",
  WeightTraining: "Workout", Workout: "Workout", Yoga: "Workout", Crossfit: "Workout", HighIntensityIntervalTraining: "Workout", Pilates: "Workout",
  Elliptical: "Workout", StairStepper: "Workout", Rowing: "Workout", VirtualRow: "Workout", RockClimbing: "Workout",
};
export const sportGroup = (t: string) => GROUP[t] || "Other";

export interface StravaActivity {
  id: number; name: string; sport_type?: string; type?: string; start_date: string;
  distance: number; moving_time: number; elapsed_time: number; total_elevation_gain: number;
  average_heartrate?: number; calories?: number; map?: { summary_polyline?: string | null; polyline?: string | null };
}

export function toRow(a: StravaActivity, userId: string) {
  const type = a.sport_type || a.type || "Other";
  return {
    user_id: userId, source: "strava", external_id: String(a.id),
    start_date: a.start_date, type, sport_group: sportGroup(type), name: a.name || "",
    distance_m: a.distance || 0, moving_sec: Math.round(a.moving_time || 0), elapsed_sec: Math.round(a.elapsed_time || 0),
    elev_gain_m: a.total_elevation_gain || 0, avg_hr: a.average_heartrate || 0, calories: a.calories || 0,
    summary_polyline: a.map?.summary_polyline || null, updated_at: new Date().toISOString(),
  };
}

export async function upsertActivities(rows: ReturnType<typeof toRow>[]) {
  if (!rows.length) return;
  // calories only come with the detailed activity: don't wipe them with a list (summary) sync.
  // Two uniform batches, because a bulk upsert fills missing columns with null.
  const withCal = rows.filter(r => r.calories), noCal = rows.filter(r => !r.calories).map(({ calories: _c, ...rest }) => rest);
  for (const batch of [withCal, noCal]) if (batch.length) must(await db().from("activities").upsert(batch, { onConflict: "user_id,source,external_id" }));
}
