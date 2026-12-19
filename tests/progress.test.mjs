import { test } from "node:test";
import assert from "node:assert/strict";
import { weekStats, monthStats, weekStreak, goalProgress, detectPRs, isNewPR, bestEffort } from "../src/studio/progress.ts";
import { areasOf, trimPrivacy } from "../src/studio/geo.ts";
import { haversine } from "../src/studio/splits.ts";
import { yearStats } from "../stats.js";

let id = 0;
const act = (date, dist, moving, o = {}) => ({ uid: "a" + ++id, source: "file", externalId: "", dateMs: date.getTime(), type: "Run", group: "Run", name: "", dist, moving, elapsed: moving, elev: 0, hr: 0, cal: 0, ...o });
const D = (m, d, h = 6, y = 2026) => new Date(y, m - 1, d, h);
const near = (a, b, e) => assert.ok(Math.abs(a - b) <= e, `${a} ~ ${b}`);

test("week: Monday to Sunday, change against the full previous week", () => {
  const w = weekStats([act(D(12, 7), 5000, 1500), act(D(12, 13, 23), 10000, 3000), act(D(12, 14), 9000, 1), act(D(12, 6), 10000, 3000)], D(12, 9), "All", D(12, 30));
  assert.equal(w.total.n, 2); assert.equal(w.total.dist, 15000); near(w.change, 0.5, 1e-9);
  assert.equal(w.best, 6); assert.equal(w.days[0].dist, 5000); assert.equal(w.toDate, false);
});
test("week: a running week compares with the same days of the last one", () => {
  const w = weekStats([act(D(12, 14), 6000, 1800), act(D(12, 7), 5000, 1500), act(D(12, 11), 20000, 6000)], D(12, 16), "All", D(12, 16, 12));
  assert.ok(w.toDate); assert.equal(w.prev.dist, 5000); near(w.change, 0.2, 1e-9);
});
test("month: every day is there, sport filter, no previous month means no change", () => {
  const m = monthStats([act(D(2, 1), 5000, 1500), act(D(2, 28), 7000, 2000), act(D(2, 3), 30000, 4000, { group: "Ride" })], 2026, 1, "Run", D(12, 1));
  assert.equal(m.days.length, 28); assert.equal(m.total.dist, 12000); assert.equal(m.change, null); assert.equal(m.days[27].n, 1);
});
test("month: 31 March compared with a short February stays inside February", () => {
  const m = monthStats([act(D(3, 1), 5000, 1500), act(D(2, 28), 5000, 1500)], 2026, 2, "All", D(3, 31, 12));
  assert.equal(m.prev.n, 1); assert.equal(m.total.n, 1);
});
test("streak: an empty current week does not break it, a gap does", () => {
  const list = [act(D(12, 10), 1, 1), act(D(12, 2), 1, 1), act(D(11, 24), 1, 1), act(D(11, 10), 1, 1)];
  assert.deepEqual(weekStreak(list, D(12, 15)), { weeks: 3, thisWeek: false });
  assert.deepEqual(weekStreak([...list, act(D(12, 14), 1, 1)], D(12, 15)), { weeks: 4, thisWeek: true });
  assert.equal(weekStreak(list, D(12, 30)).weeks, 0);
});
test("goal: ahead or behind the even pace", () => {
  const g = goalProgress([act(D(3, 1), 600000, 1)], 1_000_000, 2026, "All", new Date(2026, 6, 2, 12));
  near(g.share, 0.6, 1e-9); near(g.ahead, 100000, 1500); assert.ok(g.finish > D(10, 1) && g.finish < D(11, 15));
  assert.equal(goalProgress([act(D(3, 1), 1_100_000, 1)], 1_000_000, 2026, "All", D(7, 1)).finish, null);
});
test("best effort inside a longer run", () => {
  const d = [], s = []; let t = 0;
  for (let i = 0; i <= 300; i++) { d.push(i * 20); s.push(t); t += i >= 100 && i < 150 ? 4 : 6; }
  near(bestEffort(d, s, 1000), 200, 0.01); assert.equal(bestEffort(d, s, 7000), null);
});
test("PRs: best per distance, with the mark it beat", () => {
  const a = act(D(11, 1), 5050, 1515), b = act(D(12, 10), 5000, 1440), c = act(D(12, 11), 5000, 1600), r = act(D(12, 12), 5000, 600, { group: "Ride" });
  const prs = detectPRs([c, b, a, r], new Map()), p = prs.find(x => x.key === "5K");
  assert.equal(p.uid, b.uid); assert.equal(p.value, 1440); assert.equal(p.prev, 1500);
  assert.ok(isNewPR(p, D(12, 15).getTime())); assert.ok(!isNewPR(p, D(12, 30).getTime()));
  assert.ok(!prs.some(x => x.key === "10K")); assert.equal(prs.find(x => x.key === "longest").value, 5050);
});
test("PRs: impossible GPS times are ignored, a first mark is not new", () => {
  const prs = detectPRs([act(D(12, 1), 5000, 500), act(D(12, 2), 10000, 3000)], new Map());
  assert.ok(!prs.some(x => x.key === "5K")); assert.ok(!isNewPR(prs.find(x => x.key === "10K"), D(12, 3).getTime()));
});
test("privacy: nothing within the radius of the start or finish, even between far apart points", () => {
  const line = Array.from({ length: 101 }, (_, i) => [21 + i * 0.0005, 105.8]); // 5.5 km
  for (const pts of [line, line.filter((_, i) => i % 10 === 0)]) {
    const seg = trimPrivacy(pts, 200).flat();
    assert.ok(seg.length > 2);
    for (const p of seg) { assert.ok(haversine(p, pts[0]) >= 200); assert.ok(haversine(p, pts.at(-1)) >= 200); }
  }
  // out and back past the start: the middle of the route is cut too
  const loop = [...line.slice(0, 40), ...line.slice(0, 40).reverse(), ...line.slice(0, 40).map(p => [42 - p[0], p[1]])];
  for (const p of trimPrivacy(loop, 500).flat()) assert.ok(haversine(p, loop[0]) >= 500);
  // two far apart points whose line passes the start are not joined
  const s = trimPrivacy([[21, 105.8], [21.02, 105.8], [20.98, 105.8], [20.98, 105.83]], 200);
  assert.ok(s.every(x => !x.some(p => p[0] > 21) || !x.some(p => p[0] < 21)));
  assert.equal(trimPrivacy(line, 0)[0].length, 101); assert.deepEqual(trimPrivacy(line.slice(0, 3), 500), []);
});
test("areas: grouped by city and named", () => {
  const at = (a, b) => [[a, b], [a + 0.01, b + 0.01]];
  const r = areasOf([["1", at(21.03, 105.84)], ["2", at(21.06, 105.82)], ["3", at(11.94, 108.44)], ["4", at(0, 0)]]);
  assert.deepEqual(r.map(x => [x.name, x.uids.length]), [["Hà Nội", 2], ["Đà Lạt", 1], ["", 1]]);
});
test("year over year: past years in full, null without last year", () => {
  const L = (y, d) => ({ id: "x", date: D(5, 1, 6, y), type: "Run", group: "Run", name: "", dist: d, moving: d / 3, elapsed: 0, elev: 0, hr: 0, cal: 0 });
  const s = yearStats([L(2024, 10000), L(2024, 10000), L(2023, 10000)], 2024);
  assert.equal(s.prev.count, 1); assert.equal(s.prev.dist, 10000); assert.equal(s.prev.toDate, false);
  assert.equal(yearStats([L(2024, 10000)], 2024).prev, null);
});
