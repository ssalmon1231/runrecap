// GET /api/strava/streams/:id   (id = our activities.id)  -> { latlng, altitude, time, distance, heartrate }
// Detailed streams are only fetched when an athlete opens that workout in the studio, then cached,
// which keeps API use to roughly one request per workout ever shown.
import { HttpError, json, preflight, route } from "../../_lib/http.js";
import { db, must, requireUser } from "../../_lib/supabase.js";
import { accessToken, loadConnection, stravaGet } from "../../_lib/strava.js";

export const OPTIONS = preflight;

type Stream = { data: unknown[] };
const MAX = 1000;
const thinIdx = (n: number) => n <= MAX ? null : Array.from({ length: MAX }, (_, i) => Math.round(i * (n - 1) / (MAX - 1)));

export const GET = route(async req => {
  const user = await requireUser(req);
  const id = new URL(req.url).pathname.split("/").filter(Boolean).pop() || "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(400, "bad_id");

  const act = must(await db().from("activities").select("id, source, external_id").eq("id", id).eq("user_id", user.id).maybeSingle());
  if (!act) throw new HttpError(404, "not_found");
  if (act.source !== "strava") throw new HttpError(400, "not_strava");

  const cached = must(await db().from("activity_streams_cache").select("*").eq("activity_id", id).maybeSingle());
  if (cached) return json({ latlng: cached.latlng_json, altitude: cached.altitude_json, time: cached.time_json, distance: cached.distance_json, heartrate: cached.heartrate_json, cached: true });

  const conn = await loadConnection({ userId: user.id });
  if (!conn) throw new HttpError(404, "not_connected");
  const s = await stravaGet<Record<string, Stream>>(`/activities/${act.external_id}/streams?keys=latlng,altitude,time,distance,heartrate&key_by_type=true`, await accessToken(conn));
  if (!s) throw new HttpError(404, "no_streams");

  const n = Math.max(0, ...Object.values(s).map(x => x?.data?.length || 0)), idx = thinIdx(n);
  const pick = (k: string) => { const d = s[k]?.data; if (!d) return null; return idx ? idx.map(i => d[i]) : d; };
  const out = { latlng: pick("latlng"), altitude: pick("altitude"), time: pick("time"), distance: pick("distance"), heartrate: pick("heartrate") };

  must(await db().from("activity_streams_cache").upsert({
    activity_id: id, user_id: user.id, latlng_json: out.latlng, altitude_json: out.altitude, time_json: out.time,
    distance_json: out.distance, heartrate_json: out.heartrate, fetched_at: new Date().toISOString(),
  }));
  must(await db().from("activities").update({ has_streams: true }).eq("id", id));
  return json({ ...out, cached: false });
});
