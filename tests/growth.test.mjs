import { test } from "node:test";
import assert from "node:assert/strict";
import bundled from "../src/studio/templates.json" with { type: "json" };
import { parseThemes, inSeason, ordered } from "../src/studio/templates.ts";
import { encodeChallenge, parseChallenge, isOver } from "../src/lib/challenge.ts";
import { parseWorkoutText } from "../src/lib/ocr-parse.ts";

test("themes: the bundled list is valid, bad entries are dropped", () => {
  const all = parseThemes(bundled); assert.equal(all.length, bundled.themes.length);
  const t = bundled.themes[0];
  assert.deepEqual(parseThemes({ version: 1, themes: [t, t, { ...t, id: "x", ac: "red" }, { ...t, id: "y", motif: "dragon" }, null, { ...t, id: "z", seasons: [["13-01", "01-01"]] }] }).map(x => x.id), [t.id]);
  for (const bad of [null, {}, { version: 2, themes: [t] }, "x"]) assert.deepEqual(parseThemes(bad), []);
});
test("themes: seasons, also over New Year", () => {
  const t = { ...parseThemes(bundled)[0], seasons: [["12-20", "01-05"]] };
  assert.ok(inSeason(t, new Date(2026, 11, 31))); assert.ok(inSeason(t, new Date(2027, 0, 5, 23))); assert.ok(!inSeason(t, new Date(2027, 0, 6)));
  assert.equal(ordered(parseThemes(bundled), new Date(2026, 11, 20))[0].id, "xmas");
});
test("challenge links: round trip, junk refused", () => {
  const c = { year: 2026, month: 11, km: 100, sport: "Run" };
  assert.equal(encodeChallenge(c), "2026-12.100.Run"); assert.deepEqual(parseChallenge("2026-12.100.Run"), c);
  for (const bad of [null, "", "2026-13.100.Run", "2026-12.0.Run", "2026-12.9999.Run", "2026-12.100.<b>", "2026-12.100.Run.x"]) assert.equal(parseChallenge(bad), null);
  assert.ok(!isOver(c, new Date(2026, 11, 31, 23))); assert.ok(isOver(c, new Date(2027, 0, 1)));
});
test("screenshots: distance and time from common layouts", () => {
  const is = (txt, dist, moving) => assert.deepEqual(parseWorkoutText(txt), { dist, moving }, txt);
  is("Today - 6:12 AM\nMorning Run\n8.02\nKilometers\n5'45\"\nAvg. Pace\n46:07\nTime\n512\nCalories", 8020, 2767);
  is("Chạy bộ Hà Nội\n10,05 km\nQuãng đường\n5:28 /km\nNhịp độ trung bình\n54:56\nTổng thời gian\n152 bpm", 10050, 3296);
  is("Distance 21.12 km\nTime 1:52:30\nAvg Pace 5:20 /km\n1 km 5:25\n2 km 5:19", 21120, 6750);
  is("Workout Time\n0:31:20\nDistance\n5.01KM\nAvg. Pace\n6'15\"/KM", 5010, 1880);
  is("6.2 mi\n52:42\n8:30 /mi", 9978, 3162);
  is("18:30\nOutdoor Run\n5.00 km\n27:30\n5:30", 5000, 1650);
  is("Treadmill 45 min 10 s 7.5 km", 7500, 2710);
  is("Morning Run\n8.02\nvg. Pace\n46:07\nilometers", 8020, 2767);
  is("6.02\nKilometers\n5'45\"\n46:07\n8.02\n5'45\"", 8020, 2767);
  is("hello world 46.07", 0, 0);
});
