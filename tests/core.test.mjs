// node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { decodePolyline, encodePolyline, thinPoints } from "../polyline.js";
import { sameWorkout, toRecapData } from "../vault.js";
import { readActivityFiles } from "../parse.js";

test("polyline: Google reference example decodes", () => {
  const pts = decodePolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@");
  assert.deepEqual(pts, [[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]);
});

test("polyline: encode/decode round trip", () => {
  const src = [[21.0285, 105.8542], [21.03, 105.86], [20.99999, 105.80001]];
  const back = decodePolyline(encodePolyline(src));
  back.forEach((p, i) => { assert.ok(Math.abs(p[0] - src[i][0]) < 1e-5); assert.ok(Math.abs(p[1] - src[i][1]) < 1e-5); });
});

test("polyline: malformed input does not hang", () => {
  assert.ok(Array.isArray(decodePolyline("~~~~")));
  assert.deepEqual(decodePolyline(""), []);
});

test("thinPoints keeps ends and count", () => {
  const p = Array.from({ length: 1000 }, (_, i) => [i, i]);
  const t = thinPoints(p, 400);
  assert.equal(t.length, 400); assert.deepEqual(t[0], p[0]); assert.deepEqual(t[399], p[999]);
});

const rec = o => ({ uid: "a", source: "file", externalId: "", dateMs: 1_700_000_000_000, dist: 10000, moving: 3000, ...o });

test("sameWorkout: Strava copy of a watch file is a duplicate", () => {
  assert.ok(sameWorkout(rec({}), rec({ uid: "strava:1", source: "strava", dateMs: 1_700_000_030_000, dist: 10100 })));
});
test("sameWorkout: different start or distance is not", () => {
  assert.ok(!sameWorkout(rec({}), rec({ uid: "b", dateMs: 1_700_000_120_000 })));
  assert.ok(!sameWorkout(rec({}), rec({ uid: "b", dist: 10500 })));
});
test("sameWorkout: no distance compares moving time", () => {
  assert.ok(sameWorkout(rec({ dist: 0 }), rec({ uid: "b", dist: 0, moving: 3050 })));
  assert.ok(!sameWorkout(rec({ dist: 0 }), rec({ uid: "b", dist: 0, moving: 3600 })));
});

test("toRecapData maps records and decodes polylines", () => {
  const r = rec({ uid: "strava:9", type: "Run", group: "Run", name: "x", polyline: encodePolyline([[21, 105], [21.01, 105.01]]) });
  const d = toRecapData([r], new Map());
  assert.equal(d.activities[0].id, "strava:9");
  assert.ok(d.activities[0].date instanceof Date);
  assert.equal(d.routes.get("strava:9").length, 2);
});

test("readActivityFiles reads a single GPX file", async () => {
  const pts = Array.from({ length: 50 }, (_, i) => `<trkpt lat="${21 + i * 0.0005}" lon="105.8"><ele>10</ele><time>${new Date(Date.UTC(2026, 11, 1, 23, 0, i * 20)).toISOString()}</time></trkpt>`).join("");
  const gpx = `<?xml version="1.0"?><gpx><trk><type>running</type><trkseg>${pts}</trkseg></trk></gpx>`;
  const r = await readActivityFiles([new File([gpx], "morning.gpx"), new File(["nope"], "notes.txt")]);
  assert.equal(r.activities.length, 1);
  assert.equal(r.failed, 1);
  const a = r.activities[0];
  assert.equal(a.group, "Run");
  assert.ok(a.dist > 2500 && a.dist < 2800, `dist ${a.dist}`);
  assert.equal(r.routes.get(a.id).length, 50);
});
