// Everything the app does: load the vault, import files, quick add, sign in, Strava sync, cloud sync, delete.
import * as vault from "../../vault.js";
import { readActivityFiles, readExport, readRoutes, ExportError } from "../../parse.js";
import { encodePolyline, thinPoints } from "../../polyline.js";
import { getState, setState, toast } from "./store";
import { supabase } from "./supabase";
import { api, ApiError } from "./api";
import { authRedirect, closeAuthBrowser, isNative, onDeepLink, onResume, openAuthUrl } from "./platform";
import { cloudUid, fromCloud, fromLegacy, manualRecord, routesByUid, type CloudRow, type LegacyActivity } from "./records";
import type { ActivityRecord, Profile, Pt } from "./types";
import { DICT, errText, fmt } from "../i18n";

const t = () => DICT[getState().lang];
const fail = (e: unknown) => { console.error(e); toast(errText(t(), e instanceof ApiError ? e.code : (e as Error)?.message || "generic"), "err"); };

/* ---------- vault ---------- */

export async function reloadVault() {
  const [records, routes, profile] = await Promise.all([vault.loadActivities(), vault.loadRoutes(), vault.getMeta("profile")]);
  setState({ records: records as ActivityRecord[], routes: routes as Map<string, Pt[]>, firstName: (profile as { firstName?: string } | null)?.firstName || getState().firstName });
}

async function saveFirstName(name: string) {
  if (!name) return;
  const old = ((await vault.getMeta("profile")) as Record<string, unknown> | null) || {};
  await vault.setMeta("profile", { ...old, firstName: name });
}

/* ---------- adding workouts ---------- */

const isActFile = (n: string) => /\.(fit|gpx|tcx)(\.gz)?$/i.test(n);

export async function importFiles(files: File[]) {
  if (!files.length) return;
  const all: ActivityRecord[] = [], routes = new Map<string, Pt[]>();
  let failed = 0;
  const progress = (done: number, total: number) => setState({ busy: fmt(t().importing, { done, total }) });
  setState({ busy: fmt(t().importing, { done: 0, total: files.length }) });
  try {
    for (const f of files.filter(f => !isActFile(f.name))) {
      try {
        const data = await readExport(f, progress as never);
        const acts = data.activities as LegacyActivity[];
        all.push(...acts.map(a => fromLegacy(a)));
        // routes for the most recent workouts (full history routes would make the vault heavy)
        const recent = [...acts].sort((a, b) => +b.date - +a.date).slice(0, 200);
        routesByUid(recent, (await readRoutes(data, recent, progress as never)) as Map<string, Pt[]>).forEach((v, k) => routes.set(k, v));
        if (data.firstName) await saveFirstName(String(data.firstName));
      } catch (e) { if (!(e instanceof ExportError)) console.error(e); failed++; }
    }
    const single = files.filter(f => isActFile(f.name));
    if (single.length) {
      const r = await readActivityFiles(single, progress as never);
      const acts = r.activities as LegacyActivity[];
      all.push(...acts.map(a => fromLegacy(a)));
      routesByUid(acts, r.routes as Map<string, Pt[]>).forEach((v, k) => routes.set(k, v));
      failed += r.failed;
    }
    if (!all.length) { toast(t().importFail, "err"); return; }
    const res = await vault.mergeActivities(all, routes);
    await reloadVault();
    toast(fmt(t().importDone, { added: res.added }) + (res.skipped ? fmt(t().importDup, { skipped: res.skipped }) : ""));
    void pushLocal();
  } catch (e) { fail(e); }
  finally { setState({ busy: "" }); }
}

export async function addManual(input: Parameters<typeof manualRecord>[0]) {
  await vault.mergeActivities([manualRecord(input)]);
  await reloadVault();
  toast(t().saved);
  void pushLocal();
}

export async function deleteRecord(r: ActivityRecord) {
  if (r.source === "strava") return; // Strava workouts are deleted on Strava (the webhook removes them here)
  await vault.deleteActivities([r.uid]);
  if (supabase && r.cloudId && getState().session) await supabase.from("activities").delete().eq("id", r.cloudId);
  await reloadVault();
}

export async function clearDevice() {
  await vault.clearVault();
  localStorage.removeItem("rr-pulled"); localStorage.removeItem("rr-goals"); localStorage.removeItem("rr-challenge");
  setState({ goals: {}, challenge: null });
  await reloadVault();
}

/* ---------- cloud (Supabase) ---------- */

let pulling: Promise<void> | null = null;

// Bring account workouts to this device, and drop Strava workouts that were deleted on Strava.
export function pullCloud() {
  if (!supabase || !getState().session) return Promise.resolve();
  pulling ??= (async () => {
    const sb = supabase!, since = localStorage.getItem("rr-pulled"), started = new Date().toISOString();
    const rows: CloudRow[] = [];
    for (let from = 0; ; from += 1000) {
      let q = sb.from("activities").select("id, source, external_id, start_date, type, sport_group, name, distance_m, moving_sec, elapsed_sec, elev_gain_m, avg_hr, calories, summary_polyline").order("start_date", { ascending: false }).range(from, from + 999);
      if (since) q = q.gt("updated_at", since);
      const { data, error } = await q;
      if (error) throw error;
      rows.push(...(data as CloudRow[]));
      if (data.length < 1000) break;
    }
    if (rows.length) await vault.mergeActivities(rows.map(fromCloud));
    // reconcile: which cloud workouts still exist
    const keep = new Set<string>();
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from("activities").select("source, external_id").range(from, from + 999);
      if (error) throw error;
      data.forEach(r => keep.add(cloudUid(r.source, r.external_id)));
      if (data.length < 1000) break;
    }
    const local = (await vault.loadActivities()) as ActivityRecord[];
    await vault.deleteActivities(local.filter(r => r.cloud && !keep.has(r.uid)).map(r => r.uid));
    localStorage.setItem("rr-pulled", started);
    await reloadVault();
  })().finally(() => { pulling = null; });
  return pulling;
}

// Upload workouts added on this device (files, manual) to the account.
export async function pushLocal() {
  const s = getState();
  if (!supabase || !s.session) return;
  const todo = s.records.filter(r => !r.cloud && r.source !== "strava");
  for (let i = 0; i < todo.length; i += 300) {
    const batch = todo.slice(i, i + 300);
    const rows = batch.map(r => ({
      user_id: s.session!.user.id, source: r.source, external_id: r.uid, start_date: new Date(r.dateMs).toISOString(),
      type: r.type, sport_group: r.group, name: r.name, distance_m: r.dist, moving_sec: Math.round(r.moving), elapsed_sec: Math.round(r.elapsed),
      elev_gain_m: r.elev, avg_hr: r.hr, calories: r.cal,
      summary_polyline: s.routes.get(r.uid) ? encodePolyline(thinPoints(s.routes.get(r.uid), 200)) : r.polyline || null,
    }));
    const { data, error } = await supabase.from("activities").upsert(rows, { onConflict: "user_id,source,external_id" }).select("id, external_id");
    if (error) { console.error(error); return; }
    const ids = new Map((data || []).map(d => [d.external_id as string, d.id as string]));
    for (const r of batch) await vault.updateActivity(r.uid, { cloud: true, cloudId: ids.get(r.uid) });
  }
  if (todo.length) await reloadVault();
}

async function loadProfile() {
  if (!supabase || !getState().session) return null;
  const { data } = await supabase.from("profiles").select("*").eq("id", getState().session!.user.id).maybeSingle();
  const profile = (data as Profile) || null;
  setState({ profile });
  if (profile?.display_name && !getState().firstName) setState({ firstName: profile.display_name.split(" ").pop() || "" });
  return profile;
}

/* ---------- Strava ---------- */

export async function syncStrava(opts: { older?: boolean; quiet?: boolean } = {}) {
  if (getState().syncing) return;
  setState({ syncing: true });
  try {
    let body: { before?: number } = {};
    if (opts.older) {
      const strava = getState().records.filter(r => r.source === "strava");
      if (strava.length) body = { before: Math.floor(Math.min(...strava.map(r => r.dateMs)) / 1000) };
    }
    const res = await api<{ fetched: number; more: boolean; throttled?: boolean }>("/api/strava/sync", { body });
    await pullCloud();
    await loadProfile();
    if (!opts.quiet || res.fetched) toast(res.fetched ? fmt(t().synced, { n: res.fetched }) : t().upToDate);
  } catch (e) {
    if (e instanceof ApiError && (e.code === "not_connected" || e.code === "strava_auth_revoked")) await loadProfile();
    if (!opts.quiet) fail(e);
  } finally { setState({ syncing: false }); }
}

export async function connectStrava(mode: "login" | "link") {
  try {
    const { url } = await api<{ url: string }>("/api/strava/auth", { body: { platform: isNative ? "native" : "web", mode }, auth: mode === "link" });
    await openAuthUrl(url);
  } catch (e) { fail(e); }
}

export async function disconnectStrava(purge: boolean) {
  try {
    await api("/api/strava/disconnect", { body: { purge } });
    if (purge) {
      await vault.deleteActivities(getState().records.filter(r => r.source === "strava").map(r => r.uid));
      await reloadVault();
    }
    await loadProfile();
  } catch (e) { fail(e); }
}

// Detailed GPS points of a Strava workout (time and elevation), for splits. Null when there are none to fetch:
// other sources keep their full points in the vault already.
const streamCache = new Map<string, Pt[]>();
export async function streamPoints(r: ActivityRecord): Promise<Pt[] | null> {
  if (r.source !== "strava" || !r.cloudId || !getState().session) return null;
  const hit = streamCache.get(r.uid);
  if (hit) return hit;
  try {
    const s = await api<{ latlng: [number, number][] | null; altitude: number[] | null; time: number[] | null }>(`/api/strava/streams/${r.cloudId}`, { method: "GET" });
    if (!s.latlng || s.latlng.length < 2) return null;
    const pts = s.latlng.map((p, i): Pt => [p[0], p[1], s.altitude?.[i] ?? null, s.time?.[i] != null ? r.dateMs + s.time[i] * 1000 : null]);
    streamCache.set(r.uid, pts);
    return pts;
  } catch (e) { console.warn("streams", e); return null; } // the summary route is still shown
}

/* ---------- auth ---------- */

export async function signInOAuth(provider: "google" | "apple") {
  if (!supabase) return;
  const { data, error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: authRedirect(), skipBrowserRedirect: true } });
  if (error || !data.url) return fail(error);
  await openAuthUrl(data.url);
}

export async function sendEmailCode(email: string) {
  if (!supabase) return false;
  const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: authRedirect() } });
  if (error) { fail(error); return false; }
  return true;
}

export async function verifyEmailCode(email: string, token: string) {
  if (!supabase) return false;
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) { fail(error); return false; }
  setState({ sheet: null });
  return true;
}

export async function signOut(clear: boolean) {
  await supabase?.auth.signOut();
  localStorage.removeItem("rr-pulled");
  if (clear) await clearDevice();
  else {
    // keep the workouts, but they are no longer tied to an account
    for (const r of getState().records.filter(r => r.cloud)) await vault.updateActivity(r.uid, { cloud: false, cloudId: undefined });
    await reloadVault();
  }
  setState({ profile: null });
}

export async function deleteAccount() {
  try {
    await api("/api/account/delete");
    await supabase?.auth.signOut();
    await clearDevice();
    setState({ profile: null, session: null });
    toast(t().deleted);
  } catch (e) { fail(e); }
}

// After any sign-in: upload local workouts, download the account's, and sync Strava when connected.
let afterBusy = false;
async function afterSignIn() {
  if (afterBusy) return;
  afterBusy = true;
  try {
    const p = await loadProfile();
    await pushLocal();
    await pullCloud();
    if (p?.strava_connected) {
      const last = p.strava_last_synced_at ? Date.parse(p.strava_last_synced_at) : 0;
      if (Date.now() - last > 10 * 60_000) await syncStrava({ quiet: true });
    }
  } catch (e) { console.error(e); }
  finally { afterBusy = false; }
}

// Return from OAuth / magic links: ?code (Supabase PKCE), ?th (Sign in with Strava), ?strava=…, ?strava_error=…
async function handleReturn(href: string) {
  if (!supabase) return;
  const u = new URL(href.replace(/^runrecap:\/\//, "https://app.invalid/"));
  const q = u.searchParams, hash = new URLSearchParams(u.hash.slice(1));
  const known = ["code", "th", "strava", "strava_error", "error", "error_description"].some(k => q.has(k)) || hash.has("error");
  if (!known) return;
  await closeAuthBrowser();
  try {
    if (q.get("th")) { const { error } = await supabase.auth.verifyOtp({ token_hash: q.get("th")!, type: "magiclink" }); if (error) throw error; }
    else if (q.get("code")) { const { error } = await supabase.auth.exchangeCodeForSession(q.get("code")!); if (error) throw error; }
    if (q.get("strava_error")) toast(errText(t(), q.get("strava_error")!), "err");
    if (q.get("error_description") || hash.get("error_description")) toast(q.get("error_description") || hash.get("error_description")!, "err");
    if (q.get("strava") === "linked") { await loadProfile(); await syncStrava({ quiet: true }); }
    setState({ sheet: null });
  } catch (e) { fail(e); }
  finally { if (!isNative) history.replaceState(null, "", location.pathname + location.hash); }
}

/* ---------- start ---------- */

export async function init() {
  document.documentElement.lang = getState().lang;
  try { await reloadVault(); } catch (e) { console.error(e); }
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    setState({ session: data.session });
    supabase.auth.onAuthStateChange((event, session) => {
      setState({ session });
      if (event === "SIGNED_IN") setTimeout(afterSignIn); // outside the auth callback (supabase-js recommends no awaits inside)
      if (event === "SIGNED_OUT") setState({ profile: null });
    });
    await handleReturn(location.href);
    if (data.session) void afterSignIn();
    onDeepLink(url => void handleReturn(url));
    // back to the app: pick up workouts that arrived through the Strava webhook
    let lastPull = Date.now();
    onResume(() => { if (getState().session && Date.now() - lastPull > 120_000) { lastPull = Date.now(); void pullCloud(); } });
  }
  setState({ ready: true });
}
