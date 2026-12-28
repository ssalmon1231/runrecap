// Local vault: the athlete's activities and routes, kept in IndexedDB on this device.
// Shared by the app (/app/) and the year-recap page (/?vault=1). No dependencies, no network.
//
// Record shape (one per activity):
//   { uid, source: "strava"|"file"|"manual"|"healthkit"|"healthconnect", externalId, dateMs, type, group, name,
//     dist (m), moving (s), elapsed (s), elev (m), hr, cal, polyline?, hasRoute?, cloudId?, cloud? }
// Routes are stored separately: { uid, pts: [[lat, lon, ele?], ...] } (thinned to <= 400 points).
import { decodePolyline } from "./polyline.js";

const DB = "runrecap-vault", VERSION = 1;
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((ok, bad) => {
    const r = indexedDB.open(DB, VERSION);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "key" });
      if (!db.objectStoreNames.contains("activities")) db.createObjectStore("activities", { keyPath: "uid" }).createIndex("dateMs", "dateMs");
      if (!db.objectStoreNames.contains("routes")) db.createObjectStore("routes", { keyPath: "uid" });
    };
    r.onsuccess = () => { const db = r.result; db.onversionchange = () => { db.close(); dbp = null; }; ok(db); };
    r.onerror = () => { dbp = null; bad(r.error); };
    r.onblocked = () => bad(new Error("vault blocked"));
  });
  return dbp;
}
const done = tx => new Promise((ok, bad) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => bad(tx.error); });
const req = r => new Promise((ok, bad) => { r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });

export const vaultSupported = () => typeof indexedDB !== "undefined";

export async function loadActivities() {
  const db = await open();
  const list = await req(db.transaction("activities").objectStore("activities").getAll());
  return list.sort((a, b) => b.dateMs - a.dateMs);
}

export async function loadRoutes() {
  const db = await open();
  const list = await req(db.transaction("routes").objectStore("routes").getAll());
  return new Map(list.map(r => [r.uid, r.pts]));
}

export async function getRoute(uid) {
  const db = await open();
  return (await req(db.transaction("routes").objectStore("routes").get(uid)))?.pts || null;
}

// Two records describe the same workout when they start within 60 s and the distance is within 2 %
// (or, without distance, the moving time within 5 %). Strava, a watch file and a manual entry can all be the same run.
export function sameWorkout(a, b) {
  if (a.uid === b.uid) return true;
  if (a.source === b.source && a.externalId && a.externalId === b.externalId) return true;
  if (Math.abs(a.dateMs - b.dateMs) > 60000) return false;
  if (a.dist > 0 || b.dist > 0) return Math.abs(a.dist - b.dist) <= Math.max(a.dist, b.dist) * 0.02 + 1;
  return Math.abs(a.moving - b.moving) <= Math.max(a.moving, b.moving) * 0.05 + 1;
}

// Merge new records into the vault. Same uid = update. Otherwise a record that matches an existing workout is skipped.
// routes: optional Map uid -> pts. Returns { added, updated, skipped, uids } (uids = the records that were stored).
export async function mergeActivities(records, routes = new Map()) {
  const existing = await loadActivities();
  const byUid = new Map(existing.map(r => [r.uid, r]));
  // bucket by minute for fast duplicate lookup
  const buckets = new Map();
  const bucketAdd = r => { const k = Math.floor(r.dateMs / 60000); (buckets.get(k) || buckets.set(k, []).get(k)).push(r); };
  existing.forEach(bucketAdd);
  const findDup = r => { const k = Math.floor(r.dateMs / 60000); for (const d of [k - 1, k, k + 1]) for (const e of buckets.get(d) || []) if (sameWorkout(e, r)) return e; return null; };

  const put = [], putRoutes = [], uids = [];
  let added = 0, updated = 0, skipped = 0;
  for (const r of records) {
    const old = byUid.get(r.uid);
    if (old) {
      // keep local-only fields when the cloud copy comes back
      put.push({ ...old, ...r, hasRoute: r.hasRoute || old.hasRoute, cloud: r.cloud ?? old.cloud, cloudId: r.cloudId ?? old.cloudId });
      updated++; uids.push(r.uid);
    } else if (findDup(r)) { skipped++; continue; }
    else { put.push(r); bucketAdd(r); byUid.set(r.uid, r); added++; uids.push(r.uid); }
    const pts = routes.get(r.uid);
    if (pts && pts.length > 1) { putRoutes.push({ uid: r.uid, pts }); put[put.length - 1].hasRoute = true; }
  }
  if (put.length) {
    const db = await open(), tx = db.transaction(["activities", "routes"], "readwrite");
    const as = tx.objectStore("activities"), rs = tx.objectStore("routes");
    put.forEach(r => as.put(r)); putRoutes.forEach(r => rs.put(r));
    await done(tx);
  }
  return { added, updated, skipped, uids };
}

export async function updateActivity(uid, patch) {
  const db = await open(), tx = db.transaction("activities", "readwrite"), s = tx.objectStore("activities");
  const old = await req(s.get(uid));
  if (old) s.put({ ...old, ...patch });
  await done(tx);
}

export async function deleteActivities(uids) {
  if (!uids.length) return;
  const db = await open(), tx = db.transaction(["activities", "routes"], "readwrite");
  uids.forEach(u => { tx.objectStore("activities").delete(u); tx.objectStore("routes").delete(u); });
  await done(tx);
}

export async function getMeta(key) {
  const db = await open();
  return (await req(db.transaction("meta").objectStore("meta").get(key)))?.value ?? null;
}
export async function setMeta(key, value) {
  const db = await open(), tx = db.transaction("meta", "readwrite");
  tx.objectStore("meta").put({ key, value });
  await done(tx);
}

export async function clearVault() {
  const db = await open(), tx = db.transaction(["meta", "activities", "routes"], "readwrite");
  ["meta", "activities", "routes"].forEach(s => tx.objectStore(s).clear());
  await done(tx);
}

// The activity list and route map in the shape stats.js / cards.js expect.
export function toRecapData(records, routes = new Map()) {
  const out = new Map();
  for (const r of records) {
    const pts = routes.get(r.uid) || (r.polyline ? decodePolyline(r.polyline) : null);
    if (pts && pts.length > 1) out.set(r.uid, pts);
  }
  return {
    activities: records.map(r => ({ id: r.uid, date: new Date(r.dateMs), type: r.type, group: r.group, name: r.name || "", dist: r.dist || 0, moving: r.moving || 0, elapsed: r.elapsed || r.moving || 0, elev: r.elev || 0, hr: r.hr || 0, cal: r.cal || 0, file: "" })),
    routes: out,
  };
}

// Everything the year-recap page needs to open the studio straight from the vault.
export async function loadRecapData() {
  const [records, routes, profile] = await Promise.all([loadActivities(), loadRoutes(), getMeta("profile")]);
  return { ...toRecapData(records, routes), firstName: profile?.firstName || "", source: "vault" };
}
