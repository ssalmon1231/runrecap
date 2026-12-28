// Year totals and the fun extras. All day/hour maths uses the viewer's local time zone,
// because Strava stores activity times in UTC (a 6 am run in Hanoi is 23:00 UTC the day before).
const DAY = 864e5;
export const EVEREST_M = 8849;
export const FANSIPAN_M = 3147;
export const HN_HCM_KM = 1726;      // Hanoi to Ho Chi Minh City by National Route 1
export const EARTH_KM = 40075;
export const MOON_KM = 384400;
export const MARATHON_M = 42195;
export const PHO_KCAL = 450;
export const BANHMI_KCAL = 400;

const pad = n => String(n).padStart(2, "0");
export const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayNum = d => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);

export function years(acts) {
  return [...new Set(acts.map(a => a.date.getFullYear()))].sort((a, b) => b - a);
}

// Rough energy when the export has no calories: kcal per km for a ~65 kg athlete.
export const KCAL_PER_KM = { Run: 65, Walk: 50, Hike: 60, Ride: 25, Swim: 250, Workout: 0, Other: 30 };
export const KCAL_PER_H = { Workout: 350, Other: 300 };

// The same numbers one year earlier, or null. The current year is compared up to today's date only.
export function prevYear(all, year, sport = "All", now = new Date()) {
  const toDate = year === now.getFullYear();
  const end = toDate ? new Date(year - 1, now.getMonth(), now.getDate(), now.getHours(), now.getMinutes()) : new Date(year, 0, 1);
  const acts = all.filter(a => a.date.getFullYear() === year - 1 && a.date < end && (sport === "All" || a.group === sport));
  if (!acts.length) return null;
  const sum = k => acts.reduce((s, a) => s + (a[k] || 0), 0);
  return { year: year - 1, toDate, count: acts.length, dist: sum("dist"), moving: sum("moving"), elev: sum("elev") };
}

export function yearStats(all, year, sport = "All") {
  const acts = all
    .filter(a => a.date.getFullYear() === year && (sport === "All" || a.group === sport))
    .sort((a, b) => a.date - b.date);
  const sum = (xs, k) => xs.reduce((s, a) => s + (a[k] || 0), 0);

  // Days and streaks
  const perDay = new Map();
  for (const a of acts) { const k = dayKey(a.date); perDay.set(k, (perDay.get(k) || 0) + (a.moving || 1)); }
  const dayNums = [...new Set(acts.map(a => dayNum(a.date)))].sort((a, b) => a - b);
  let streak = 0, run = 0, streakEnd = null, rest = 0, restFrom = null;
  for (let i = 0; i < dayNums.length; i++) {
    run = i && dayNums[i] - dayNums[i - 1] === 1 ? run + 1 : 1;
    if (run > streak) { streak = run; streakEnd = dayNums[i]; }
    if (i) { const gap = dayNums[i] - dayNums[i - 1] - 1; if (gap > rest) { rest = gap; restFrom = dayNums[i - 1] + 1; } }
  }
  const fromNum = n => { const d = new Date(n * DAY); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); };

  // Months and weeks
  const months = Array.from({ length: 12 }, (_, m) => {
    const xs = acts.filter(a => a.date.getMonth() === m);
    return { m, dist: sum(xs, "dist"), moving: sum(xs, "moving"), count: xs.length, elev: sum(xs, "elev") };
  });
  const bestMonth = months.reduce((b, m) => (m.moving > b.moving ? m : b), months[0]);
  const jan1 = dayNum(new Date(year, 0, 1));
  const weeksSeen = new Set(acts.map(a => Math.floor((dayNum(a.date) - jan1 + ((new Date(year, 0, 1).getDay() + 6) % 7)) / 7)));
  const now = new Date();
  const weeksSoFar = year === now.getFullYear() ? Math.max(1, Math.ceil((dayNum(now) - jan1 + 1) / 7)) : 52;
  const daysSoFar = year === now.getFullYear() ? dayNum(now) - jan1 + 1 : ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365);

  // Sports
  const sports = {};
  for (const a of acts) {
    sports[a.group] ??= { name: a.group, count: 0, dist: 0, moving: 0, elev: 0, types: {} };
    const s = sports[a.group];
    s.count++; s.dist += a.dist; s.moving += a.moving; s.elev += a.elev; s.types[a.type] = (s.types[a.type] || 0) + 1;
  }
  const sportList = Object.values(sports).sort((a, b) => b.moving - a.moving)
    .map(s => ({ ...s, label: Object.entries(s.types).sort((a, b) => b[1] - a[1])[0][0] }));

  const top = (k, xs = acts) => xs.reduce((b, a) => (!b || (a[k] || 0) > (b[k] || 0) ? a : b), null);

  // Time of day and week
  const hours = Array(24).fill(0), weekdays = Array(7).fill(0);
  for (const a of acts) { hours[a.date.getHours()]++; weekdays[(a.date.getDay() + 6) % 7]++; }
  const slots = [["dawn", 4, 7], ["morning", 7, 11], ["noon", 11, 14], ["afternoon", 14, 18], ["evening", 18, 22], ["night", 22, 28]];
  const slotCount = slots.map(([k, a, b]) => [k, hours.reduce((s, v, h) => s + ((h >= a && h < b) || (h + 24 >= a && h + 24 < b) ? v : 0), 0)]);
  const persona = slotCount.reduce((b, x) => (x[1] > b[1] ? x : b), slotCount[0]);
  const favDay = weekdays.indexOf(Math.max(...weekdays));
  const weekend = acts.length ? (weekdays[5] + weekdays[6]) / acts.length : 0;
  const before6 = acts.filter(a => a.date.getHours() >= 3 && a.date.getHours() < 6).length;

  // Energy and heart
  const hasCal = acts.some(a => a.cal > 0);
  const kcal = hasCal ? sum(acts, "cal") : acts.reduce((s, a) => s + (KCAL_PER_KM[a.group] ?? 30) * a.dist / 1000 + (KCAL_PER_H[a.group] || 0) * (a.dist ? 0 : a.moving / 3600), 0);
  const hrActs = acts.filter(a => a.hr > 0 && a.moving > 0);
  const heartbeats = hrActs.reduce((s, a) => s + a.hr * a.moving / 60, 0);

  const dist = sum(acts, "dist"), moving = sum(acts, "moving"), elev = sum(acts, "elev");
  const longest = top("dist");
  // The "best" activity is the longest one in your main sport, so runners see a run, not a ride.
  const main = sportList.find(x => x.dist > 0);
  const best = main ? top("dist", acts.filter(a => a.group === main.name)) : longest;
  return {
    year, sport, acts,
    prev: prevYear(all, year, sport),
    count: acts.length, dist, moving, elev,
    activeDays: dayNums.length, daysSoFar,
    perDay, streak, streakEnd: streakEnd != null ? fromNum(streakEnd) : null,
    streakStart: streakEnd != null ? fromNum(streakEnd - streak + 1) : null,
    rest, restFrom: restFrom != null ? fromNum(restFrom) : null,
    months, bestMonth,
    weeksActive: weeksSeen.size, weeksSoFar, consistency: Math.min(1, weeksSeen.size / weeksSoFar),
    weekly: dist / weeksSoFar,
    sports: sportList,
    longest, best, longestTime: top("moving"), biggestClimb: top("elev"),
    hours, weekdays, persona: persona[0], favDay, weekend, before6,
    kcal, kcalEstimated: !hasCal, heartbeats, hrShare: acts.length ? hrActs.length / acts.length : 0,
    fun: {
      marathons: dist / MARATHON_M,
      hnhcm: dist / 1000 / HN_HCM_KM,
      earth: dist / 1000 / EARTH_KM,
      moon: dist / 1000 / MOON_KM,
      everest: elev / EVEREST_M,
      fansipan: elev / FANSIPAN_M,
      pho: kcal / PHO_KCAL,
      banhmi: kcal / BANHMI_KCAL,
      movies: moving / 3600 / 2,
    },
  };
}
