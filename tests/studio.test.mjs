import { test } from "node:test";
import assert from "node:assert/strict";
import { buildTrack, splitsOf, fastestSplits, niceStep, profile, climbShare } from "../src/studio/splits.ts";

// due north, 10 m per point; secs(i) = seconds needed for segment i
const M = 1 / 111194.93;
function run(n, secs, ele = () => null) {
  let t = 1_700_000_000_000; const out = [[21, 105.8, ele(0), t]];
  for (let i = 1; i <= n; i++) { t += secs(i) * 1000; out.push([21 + i * 10 * M, 105.8, ele(i), t]); }
  return out;
}
const near = (a, b, e) => assert.ok(Math.abs(a - b) <= e, `${a} ~ ${b}`);

test("splits: even pace, partial last km", () => {
  const s = splitsOf(buildTrack(run(250, () => 3), 2500, 750), 1000);
  assert.deepEqual(s.map(x => x.partial), [false, false, true]);
  near(s[0].sec, 300, 1); near(s[1].sec, 300, 1); near(s[2].sec, 150, 1);
});
test("splits: add up to moving time, and the fast km is found", () => {
  const s = splitsOf(buildTrack(run(300, i => (i > 100 && i <= 200 ? 2.5 : 3)), 3000, 850), 1000);
  near(s.reduce((a, x) => a + x.sec, 0), 850, 0.01);
  assert.equal(fastestSplits(s, 1)[0].from, 1000);
});
test("splits: a long stop is not counted", () => {
  const s = splitsOf(buildTrack(run(200, i => (i === 50 ? 600 : 3)), 2000, 600), 1000);
  assert.equal(s.length, 2); near(s[0].sec, 300, 6);
});
test("splits: scaled to the recorded distance", () => {
  const s = splitsOf(buildTrack(run(196, () => 3), 2000, 588), 1000);
  assert.equal(s.length, 2); assert.ok(!s[1].partial);
});
test("splits: none without timestamps, or when they contradict the moving time", () => {
  const p = run(200, () => 3);
  assert.deepEqual(splitsOf(buildTrack(p.map(x => x.slice(0, 2)), 2000, 600), 1000), []);
  assert.deepEqual(splitsOf(buildTrack(p, 2000, 3000), 1000), []);
  assert.equal(buildTrack([[1, 1]]), null);
  assert.equal(buildTrack([[1, 1], [1, 1]]), null);
});
test("elevation profile and climb share", () => {
  const t = buildTrack(run(100, () => 3, i => (i <= 50 ? i : 100 - i)), 1000, 300);
  const p = profile(t, 5);
  near(p[0], 0, .1); near(p[2], 50, .1); near(p[4], 0, .1);
  near(climbShare(t).at(-1), 1, 1e-9);
  assert.deepEqual(profile(buildTrack(run(10, () => 3)), 5), []);
});
test("niceStep keeps long rides readable", () => {
  assert.equal(niceStep(10000, 1000, 12), 1);
  assert.equal(niceStep(42195, 1000, 12), 5);
  assert.equal(niceStep(100000, 1000, 12), 10);
});
