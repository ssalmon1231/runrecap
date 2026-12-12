// A made-up season for the landing page and the "try sample data" button.
import { groupOf } from "./parse.js";

export function demoData(year = new Date().getFullYear()) {
  let seed = 11; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const acts = [];
  const lastDay = year === new Date().getFullYear() ? Math.max(30, Math.floor((Date.now() - new Date(year, 0, 1)) / 864e5)) : 364;
  const names = { Run: ["Chạy sáng hồ Tây", "Chạy nhẹ", "Interval 400m", "Chạy dài cuối tuần"], Ride: ["Đạp xe buổi sáng", "Đạp xe Ba Vì"], Walk: ["Đi bộ tối"], Swim: ["Bơi buổi trưa"], Workout: ["Tập gym"] };
  for (let i = 0; i < 236; i++) {
    const day = Math.floor(r() * lastDay);
    const type = ["Run", "Run", "Run", "Ride", "Walk", "Run", "Ride", "Swim", "Workout"][Math.floor(r() * 9)];
    const hour = r() < .62 ? 5 + Math.floor(r() * 2) : r() < .5 ? 17 + Math.floor(r() * 3) : 12;
    const km = type === "Ride" ? 18 + r() * 40 : type === "Run" ? 4 + r() * 12 : type === "Swim" ? 1 + r() * 2 : type === "Walk" ? 2 + r() * 5 : 0;
    const speed = { Run: 10.5, Ride: 25, Walk: 5, Swim: 2.4 }[type];
    const moving = type === "Workout" ? 2400 + r() * 1800 : km / speed * 3600;
    const list = names[type];
    acts.push({ id: "d" + i, date: new Date(year, 0, 1 + day, hour, Math.floor(r() * 60)), type, group: groupOf(type), name: list[Math.floor(r() * list.length)],
      dist: km * 1000, moving, elapsed: moving * 1.08, elev: type === "Swim" || type === "Workout" ? 0 : km * (3 + r() * 9), hr: type === "Walk" ? 0 : 135 + r() * 25, cal: 0, file: "" });
  }
  const L = { id: "long", date: new Date(year, 9, 12, 5, 0), type: "Run", group: "Run", name: "Half Marathon Hà Nội", dist: 21300, moving: 6420, elapsed: 6500, elev: 64, hr: 162, cal: 0, file: "" };
  acts.push(L);
  // A loop around a lake, made up
  const pts = []; let e = 12;
  for (let i = 0; i < 320; i++) {
    const a = i / 320 * Math.PI * 2, wob = 1 + .18 * Math.sin(a * 3) + .08 * Math.cos(a * 7);
    e = Math.max(5, e + (r() - .5) * 1.6);
    pts.push([21.058 + Math.sin(a) * .018 * wob, 105.82 + Math.cos(a) * .024 * wob * (1 + .25 * Math.sin(a)), e]);
  }
  return { activities: acts, firstName: "Minh", routes: new Map([["long", pts]]), sample: true };
}
