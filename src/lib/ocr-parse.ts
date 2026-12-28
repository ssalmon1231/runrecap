// Finds distance and time in the text of a workout screenshot (Nike Run Club, Garmin, Apple Fitness, treadmills...).
export interface Scan { dist: number; moving: number } // metres and seconds, 0 = not found

const KM = "km|kms|k?ilomet(?:er|re)?s?|ki\\s?l[oô]\\s?m[eé]t", MI = "mi|mile|miles|d[aặ]m";

export function parseWorkoutText(raw: string): Scan {
  const s = raw.normalize("NFC").replace(/[’‘′`]/g, "'").replace(/[”“″]/g, '"').replace(/''/g, '"').replace(/(\d): (?=\d\d)/g, "$1:").toLowerCase();
  // "8.02 km", with the unit beside or under the number; "5:30 /km" and "10:30 km" are not distances
  const dists: { v: number; dec: boolean }[] = [];
  for (const m of s.matchAll(new RegExp(`(?<![\\d:.,'])(\\d{1,3}(?:[.,]\\d{1,3})?)\\s*(?:(${KM})|(${MI}))(?![\\p{L}/])`, "gu"))) {
    const v = parseFloat(m[1].replace(",", ".")) * (m[2] ? 1000 : 1609.344);
    if (v >= 100 && v <= 400000) dists.push({ v, dec: /[.,]/.test(m[1]) });
  }
  const pool = dists.some(d => d.dec) ? dists.filter(d => d.dec) : dists; // a whole "1 km" is usually a split
  let dist = pool.length ? Math.max(...pool.map(d => d.v)) : 0;

  const times: number[] = [], paces: number[] = [], any: number[] = [];
  const perUnit = /^\s*(?:min\s*)?(?:\/|per\s)\s*(km|mi)/;
  for (const m of s.matchAll(/(?<![\d:.,])(\d{1,2}):([0-5]\d)(?::([0-5]\d))?(?![\d:])/g)) {
    const after = s.slice(m.index + m[0].length, m.index + m[0].length + 14), sec = m[3] ? +m[1] * 3600 + +m[2] * 60 + +m[3] : +m[1] * 60 + +m[2];
    const unit = perUnit.exec(after);
    if (unit) paces.push(unit[1] === "mi" ? sec / 1.609344 : sec);
    else if (/^\s*(am|pm|sa|ch)\b/.test(after)) continue; // a time of day
    else if (m[3]) times.push(sec); else any.push(sec);
  }
  for (const m of s.matchAll(/(?<!\d)(\d{1,2})'\s*([0-5]\d)(?!\d)/g)) paces.push(+m[1] * 60 + +m[2]);
  for (const m of s.matchAll(/(?<![\d:])(?:(\d{1,2})\s*(?:h|hr|hrs|giờ)\s*)?(\d{1,2})\s*(?:m|min|mins|phút|ph)(?![\p{L}/])(?:\s*(\d{1,2})\s*(?:s|sec|giây)(?!\p{L}))?/gu)) if (m[1] || m[3]) times.push(+(m[1] || 0) * 3600 + +m[2] * 60 + +(m[3] || 0));

  const all = [...times, ...any];
  const bare = [...s.matchAll(/(?<![\d:.,'])(\d{1,2}[.,]\d{2})(?![\d:.,%'"])/g)].map(m => parseFloat(m[1].replace(",", "."))).filter(v => v >= 0.5);
  if (paces.length && all.length) { // digits get misread (8 as 6): trust the distance that fits a time and a pace on the same screen
    let best = 0.02;
    for (const d of [...pool.map(x => x.v), ...bare.map(v => v * 1000)]) for (const t of all) for (const p of paces) { const off = Math.abs(t / (d / 1000) - p) / p; if (off < best) { best = off; dist = d; } }
  }
  if (!dist && all.length) { // the small unit under a huge "8.02" is often missed: take a two-decimal number that gives a human pace
    const t = Math.max(...all), v = bare.find(v => t / v >= 150 && t / v <= 900);
    if (v) dist = v * 1000;
  }
  const km = dist / 1000;
  let moving = 0;
  if (km && all.length) {
    // the duration is the number that agrees with a pace on the same screen; a bare "5:30" can be that pace
    let best = 0.03;
    for (const t of all) for (const p of [...paces, ...any.filter(x => x !== t)]) { const off = Math.abs(t / km - p) / p; if (off < best) { best = off; moving = t; } }
    if (!moving) moving = all.filter(t => t / km >= 60 && t / km <= 1800).sort((a, b) => b - a)[0] || 0;
  } else moving = times[0] || (any.length ? Math.max(...any) : 0);
  if (!moving && km && paces.length) moving = Math.round(km * paces[0]);
  return { dist: Math.round(dist), moving };
}
