// Manage the Strava webhook (push subscription). One subscription per Strava app.
//   node scripts/strava-webhook.mjs list
//   node scripts/strava-webhook.mjs create https://runrecap.site/api/strava/webhook
//   node scripts/strava-webhook.mjs delete <subscription_id>
// Reads STRAVA_CLIENT_ID, STRAVA_CLIENT_SECRET, STRAVA_WEBHOOK_VERIFY_TOKEN from the environment (or .env.local).
import { existsSync, readFileSync } from "node:fs";

if (existsSync(".env.local")) for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
}
const { STRAVA_CLIENT_ID: id, STRAVA_CLIENT_SECRET: secret, STRAVA_WEBHOOK_VERIFY_TOKEN: verify } = process.env;
if (!id || !secret) { console.error("Set STRAVA_CLIENT_ID and STRAVA_CLIENT_SECRET"); process.exit(1); }

const API = "https://www.strava.com/api/v3/push_subscriptions";
const [cmd, arg] = process.argv.slice(2);
let res;
if (cmd === "create") {
  if (!arg || !verify) { console.error("Usage: create <callback_url>  (and set STRAVA_WEBHOOK_VERIFY_TOKEN)"); process.exit(1); }
  res = await fetch(API, { method: "POST", body: new URLSearchParams({ client_id: id, client_secret: secret, callback_url: arg, verify_token: verify }) });
} else if (cmd === "delete") {
  if (!arg) { console.error("Usage: delete <subscription_id>"); process.exit(1); }
  res = await fetch(`${API}/${arg}?client_id=${id}&client_secret=${secret}`, { method: "DELETE" });
} else {
  res = await fetch(`${API}?client_id=${id}&client_secret=${secret}`);
}
console.log(res.status, await res.text());
