// POST /api/account/delete
// Deletes the account and everything stored for it (required by the App Store and Google Play).
// Strava access is revoked first; all user tables cascade from auth.users.
import { HttpError, json, preflight, route } from "../_lib/http.js";
import { db, requireUser } from "../_lib/supabase.js";
import { accessToken, deauthorize, loadConnection } from "../_lib/strava.js";

export const OPTIONS = preflight;

export const POST = route(async req => {
  const user = await requireUser(req);
  const conn = await loadConnection({ userId: user.id });
  if (conn) { try { await deauthorize(await accessToken(conn)); } catch { /* already revoked */ } }
  const { error } = await db().auth.admin.deleteUser(user.id);
  if (error) { console.error(error); throw new HttpError(500, "delete_failed"); }
  return json({ ok: true });
});
