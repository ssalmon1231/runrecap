// POST /api/strava/auth  { platform: "web" | "native", mode: "login" | "link" }  -> { url }
// Builds the Strava authorize URL with a signed, short-lived state. "link" (attach Strava to the signed-in account) needs a Bearer token.
import { body, env, json, preflight, route } from "../_lib/http.js";
import { nonce, signState } from "../_lib/crypto.js";
import { requireUser } from "../_lib/supabase.js";
import { SCOPE } from "../_lib/strava.js";

export const OPTIONS = preflight;

export const POST = route(async req => {
  const b = await body<{ platform?: string; mode?: string }>(req);
  const platform = b.platform === "native" ? "native" : "web";
  const uid = b.mode === "link" ? (await requireUser(req)).id : undefined;
  const n = nonce();
  const state = signState({ n, u: uid, p: platform, e: Date.now() + 10 * 60_000 });

  const url = new URL("https://www.strava.com/oauth/authorize");
  url.searchParams.set("client_id", env("STRAVA_CLIENT_ID"));
  url.searchParams.set("redirect_uri", new URL("/api/strava/callback", req.url).toString());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("approval_prompt", "auto");
  url.searchParams.set("scope", SCOPE);
  url.searchParams.set("state", state);

  // On the web the browser that starts the flow also finishes it: bind the state to it (login CSRF protection).
  const headers: Record<string, string> = platform === "web"
    ? { "set-cookie": `rr_sn=${n}; Path=/api/strava; HttpOnly; Secure; SameSite=Lax; Max-Age=600` } : {};
  return json({ url: url.toString() }, 200, headers);
});
