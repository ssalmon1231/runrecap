// POST /api/strava/disconnect  { purge?: boolean }
// Revokes our access on Strava and deletes the stored tokens. purge: also delete the activities synced from Strava.
import { body, json, preflight, route } from "../_lib/http.js";
import { requireUser } from "../_lib/supabase.js";
import { accessToken, deauthorize, loadConnection, purgeStrava } from "../_lib/strava.js";

export const OPTIONS = preflight;

export const POST = route(async req => {
  const user = await requireUser(req);
  const { purge } = await body<{ purge?: boolean }>(req);
  const conn = await loadConnection({ userId: user.id });
  if (conn) { try { await deauthorize(await accessToken(conn)); } catch { /* already revoked */ } }
  await purgeStrava(user.id, !!purge);
  return json({ ok: true });
});
