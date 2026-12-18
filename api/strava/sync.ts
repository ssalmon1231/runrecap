// POST /api/strava/sync  { before?: number (unix seconds) }  -> { fetched, more }
// Without "before": new activities since the last sync (first time: the latest 200, one request, with map polylines).
// With "before": one page of older history, for the "load older activities" button.
import { body, HttpError, json, preflight, route } from "../_lib/http.js";
import { db, must, requireUser } from "../_lib/supabase.js";
import { accessToken, loadConnection, purgeStrava, StravaAuthError, stravaGet, toRow, upsertActivities, type StravaActivity } from "../_lib/strava.js";

export const OPTIONS = preflight;

export const POST = route(async req => {
  const user = await requireUser(req);
  const { before } = await body<{ before?: number }>(req);
  const conn = await loadConnection({ userId: user.id });
  if (!conn) throw new HttpError(404, "not_connected");

  // the app quota is shared by every athlete: one incremental sync per user per 30 s is plenty
  if (!before && conn.last_synced_at && Date.now() - new Date(conn.last_synced_at).getTime() < 30_000) return json({ fetched: 0, more: false, throttled: true });

  let token: string;
  try { token = await accessToken(conn); }
  catch (e) { if (e instanceof StravaAuthError) await purgeStrava(user.id, false); throw e; }

  let fetched = 0, more = false;
  if (before) {
    const list = (await stravaGet<StravaActivity[]>(`/athlete/activities?per_page=200&before=${Math.floor(before)}`, token)) || [];
    await upsertActivities(list.map(a => toRow(a, user.id)));
    fetched = list.length; more = list.length === 200;
  } else {
    // overlap 3 days so edits made shortly after an upload are picked up too
    const after = conn.last_synced_at ? Math.floor(new Date(conn.last_synced_at).getTime() / 1000) - 3 * 86400 : 0;
    for (let page = 1; page <= (after ? 3 : 1); page++) {
      const q = `per_page=200&page=${page}` + (after ? `&after=${after}` : "");
      const list = (await stravaGet<StravaActivity[]>(`/athlete/activities?${q}`, token)) || [];
      await upsertActivities(list.map(a => toRow(a, user.id)));
      fetched += list.length; more = list.length === 200;
      if (!more) break;
    }
    if (!after) more = fetched === 200;
    const now = new Date().toISOString();
    must(await db().from("strava_connections").update({ last_synced_at: now }).eq("user_id", user.id));
    must(await db().from("profiles").update({ strava_last_synced_at: now, strava_connected: true }).eq("id", user.id));
  }
  return json({ fetched, more });
});
