// Strava webhook (push subscription).
// GET  — subscription validation: echo hub.challenge when hub.verify_token matches STRAVA_WEBHOOK_VERIFY_TOKEN.
// POST — events. Strava wants a 200 within 2 s, so the work runs after the response (waitUntil).
//   activity create/update -> fetch the activity with the owner's token and upsert it
//   activity delete        -> confirm it is gone on Strava (404), then delete our copy
//   athlete deauthorize    -> confirm the token no longer works, then delete everything from Strava
// Events are confirmed against Strava before deleting anything, so a forged POST cannot remove data.
import { waitUntil } from "@vercel/functions";
import { env, json } from "../_lib/http.js";
import { db, must } from "../_lib/supabase.js";
import { decrypt } from "../_lib/crypto.js";
import { accessToken, loadConnection, purgeStrava, refreshTokens, saveTokens, StravaAuthError, stravaGet, toRow, upsertActivities, type StravaActivity } from "../_lib/strava.js";

interface StravaEvent { object_type: "activity" | "athlete"; object_id: number; aspect_type: "create" | "update" | "delete"; owner_id: number; updates?: Record<string, string> }

export async function GET(req: Request): Promise<Response> {
  const u = new URL(req.url);
  if (u.searchParams.get("hub.mode") === "subscribe" && u.searchParams.get("hub.verify_token") === env("STRAVA_WEBHOOK_VERIFY_TOKEN"))
    return json({ "hub.challenge": u.searchParams.get("hub.challenge") });
  return json({ error: "forbidden" }, 403);
}

export async function POST(req: Request): Promise<Response> {
  let ev: StravaEvent;
  try { ev = await req.json(); } catch { return json({ ok: false }, 400); }
  waitUntil(handle(ev).catch(e => console.error("webhook", ev?.object_type, ev?.aspect_type, e)));
  return json({ ok: true });
}

async function handle(ev: StravaEvent) {
  const conn = await loadConnection({ athleteId: ev.owner_id });
  if (!conn) return;

  if (ev.object_type === "athlete") {
    if (ev.updates?.authorized !== "false") return;
    try { const t = await refreshTokens(decrypt(conn.refresh_token_enc)); await saveTokens(conn.user_id, conn.athlete_id, t); }
    catch (e) { if (e instanceof StravaAuthError) await purgeStrava(conn.user_id, true); else throw e; }
    return;
  }

  let token: string;
  try { token = await accessToken(conn); }
  catch (e) { if (e instanceof StravaAuthError) { await purgeStrava(conn.user_id, true); return; } throw e; }

  const a = await stravaGet<StravaActivity>(`/activities/${ev.object_id}`, token);
  if (!a) {
    // gone, or no longer visible to us (made private without read_all): remove our copy
    must(await db().from("activities").delete().eq("user_id", conn.user_id).eq("source", "strava").eq("external_id", String(ev.object_id)));
    return;
  }
  if (ev.aspect_type === "delete") return; // still exists on Strava: ignore
  await upsertActivities([toRow(a, conn.user_id)]);
}
