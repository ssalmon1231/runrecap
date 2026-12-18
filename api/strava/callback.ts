// GET /api/strava/callback?code=…&scope=…&state=…   (Strava redirects here after the athlete approves)
// 1. verify state  2. exchange the code  3. find or create the RunRecap account  4. store encrypted tokens
// 5. send the athlete back to the app: web -> /app/?strava=…, native -> runrecap://auth/callback?strava=…
//    For "Sign in with Strava" a one-time Supabase magic-link token (th) is included; the app exchanges it for a session.
import { cookie, HttpError, redirect } from "../_lib/http.js";
import { verifyState, type OAuthState } from "../_lib/crypto.js";
import { db, must } from "../_lib/supabase.js";
import { exchangeCode, saveTokens, type StravaAthlete } from "../_lib/strava.js";

const CLEAR = "rr_sn=; Path=/api/strava; HttpOnly; Secure; SameSite=Lax; Max-Age=0";

function back(req: Request, platform: OAuthState["p"], params: URLSearchParams) {
  const to = platform === "native" ? `runrecap://auth/callback?${params}` : new URL(`/app/?${params}`, req.url).toString();
  return redirect(to, { "set-cookie": CLEAR });
}

async function findOrCreateUser(a: StravaAthlete): Promise<string> {
  const sb = db();
  const conn = must(await sb.from("strava_connections").select("user_id").eq("athlete_id", a.id).maybeSingle());
  if (conn) return conn.user_id;
  const prof = must(await sb.from("profiles").select("id").eq("strava_athlete_id", a.id).maybeSingle());
  if (prof) return prof.id;
  const name = [a.firstname, a.lastname].filter(Boolean).join(" ").trim();
  const avatar = a.profile && /^https?:/.test(a.profile) ? a.profile : undefined;
  // Strava does not share the athlete's email: the account gets a private placeholder address.
  const { data, error } = await sb.auth.admin.createUser({
    email: `strava-${a.id}@users.runrecap.site`, email_confirm: true,
    user_metadata: { full_name: name, avatar_url: avatar, strava_athlete_id: a.id, provider: "strava" },
  });
  if (error || !data.user) { console.error(error); throw new HttpError(500, "create_user_failed"); }
  return data.user.id;
}

export async function GET(req: Request): Promise<Response> {
  const u = new URL(req.url);
  let platform: OAuthState["p"] = "web";
  try {
    const st = verifyState(u.searchParams.get("state"));
    platform = st.p;
    if (st.p === "web" && cookie(req, "rr_sn") !== st.n) throw new HttpError(400, "state_mismatch");
    if (u.searchParams.get("error")) throw new HttpError(400, "access_denied");
    const scope = u.searchParams.get("scope") || "";
    if (!/activity:read/.test(scope)) throw new HttpError(400, "scope_missing");
    const code = u.searchParams.get("code");
    if (!code) throw new HttpError(400, "no_code");

    const tok = await exchangeCode(code);
    const athlete = tok.athlete;
    if (!athlete?.id) throw new HttpError(502, "no_athlete");
    const sb = db();

    let userId: string;
    if (st.u) {
      // linking: this Strava account must not already belong to someone else
      userId = st.u;
      const other = must(await sb.from("strava_connections").select("user_id").eq("athlete_id", athlete.id).maybeSingle());
      const otherProf = must(await sb.from("profiles").select("id").eq("strava_athlete_id", athlete.id).maybeSingle());
      if ((other && other.user_id !== userId) || (otherProf && otherProf.id !== userId)) throw new HttpError(409, "strava_in_use");
    } else userId = await findOrCreateUser(athlete);

    await saveTokens(userId, athlete.id, tok, scope);
    const prof = must(await sb.from("profiles").select("display_name, avatar_url").eq("id", userId).maybeSingle());
    const patch: Record<string, unknown> = { strava_athlete_id: athlete.id, strava_connected: true, updated_at: new Date().toISOString() };
    const name = [athlete.firstname, athlete.lastname].filter(Boolean).join(" ").trim();
    if (!prof?.display_name && name) patch.display_name = name;
    if (!prof?.avatar_url && athlete.profile && /^https?:/.test(athlete.profile)) patch.avatar_url = athlete.profile;
    must(await sb.from("profiles").update(patch).eq("id", userId));

    const params = new URLSearchParams({ strava: st.u ? "linked" : "connected" });
    if (!st.u) {
      const { data: got } = await sb.auth.admin.getUserById(userId);
      const email = got.user?.email;
      if (!email) throw new HttpError(500, "no_email_for_session");
      const { data, error } = await sb.auth.admin.generateLink({ type: "magiclink", email });
      if (error || !data.properties?.hashed_token) { console.error(error); throw new HttpError(500, "session_failed"); }
      params.set("th", data.properties.hashed_token);
    }
    return back(req, platform, params);
  } catch (e) {
    const code = e instanceof HttpError ? e.code : "server_error";
    if (!(e instanceof HttpError)) console.error(e);
    return back(req, platform, new URLSearchParams({ strava_error: code }));
  }
}
