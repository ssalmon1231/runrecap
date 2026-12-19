// Recap cards: 1080 x 1920 story frames rendered as HTML.
// Elements carry data-a="n" (the step they appear on when the story plays or the video is made)
// and numbers carry data-count so the story can count them up.
import { APP_NAME, SITE_URL } from "./config.js";
import { CARD, fill } from "./i18n.js";
import { slotStyle } from "./themes.js";

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export function units(mi, lang) {
  const k = mi ? 1609.344 : 1000, loc = lang === "vi" ? "vi-VN" : "en-US";
  const n = (v, dp = 0) => v.toLocaleString(loc, { minimumFractionDigits: dp, maximumFractionDigits: dp });
  const dpFor = v => v >= 100 ? 0 : v >= 1 ? 1 : 2;
  return {
    loc, n, k, dpFor, short: mi ? "mi" : "km", mi,
    dv: m => m / k,
    d: (m, dp) => { const v = m / k; return n(v, dp ?? (v >= 100 ? 0 : 1)); },
    e: m => mi ? n(m * 3.28084) : n(m),
    eu: mi ? "ft" : "m",
    h: s => { const h = s / 3600; return n(h, h >= 100 ? 0 : 1); },
    hm: s => { const m = Math.round(s / 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; },
    x: v => n(v, dpFor(v)),
  };
}

// A number that counts up when the story plays.
const cnt = (v, dp, u, str) => `<span data-count="${v}" data-dp="${dp}">${str ?? u.n(v, dp)}</span>`;

export const CARD_KINDS = ["intro", "distance", "time", "sports", "months", "days", "best", "rhythm", "fun", "yoy", "summary"];
const SLOT = { intro: "a", distance: "b", time: "c", sports: "d", months: "a", days: "b", best: "c", rhythm: "d", fun: "a", yoy: "c", summary: "b" };

/* ---------- decorative shapes (original artwork) ---------- */
const svg = inner => `<svg class="yc-shapes" viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${inner}</svg>`;
const SH = `style="fill:var(--sh)"`, SHS = w => `style="fill:none;stroke:var(--sh);stroke-width:${w}"`;
const blob = (cx, cy, r, i) => { let d = ""; for (let k = 0; k <= 48; k++) { const a = k / 48 * Math.PI * 2, rr = r * (1 + .1 * Math.sin(a * 3 + i) + .05 * Math.cos(a * 5)); d += (k ? "L" : "M") + (cx + Math.cos(a) * rr).toFixed(0) + " " + (cy + Math.sin(a) * rr).toFixed(0); } return d + "Z"; };
const SHAPES = {
  intro: svg(`<g class="spin" style="transform-origin:880px 1580px">${Array.from({ length: 6 }, (_, i) => `<circle cx="880" cy="1580" r="${150 + i * 120}" ${SHS(54)} stroke-dasharray="${i % 2 ? "60 40" : "none"}" opacity="${(1 - i * .13).toFixed(2)}"/>`).join("")}</g><circle class="pulse" cx="140" cy="1560" r="70" ${SH}/>`),
  distance: svg(`<g class="drift">${Array.from({ length: 7 }, (_, i) => `<path d="M-100 ${520 + i * 210} L180 ${400 + i * 210} L460 ${520 + i * 210} L740 ${400 + i * 210} L1020 ${520 + i * 210} L1300 ${400 + i * 210}" ${SHS(34)} opacity="${(.9 - i * .1).toFixed(2)}"/>`).join("")}</g>`),
  time: svg(`<g class="spin" style="transform-origin:540px 960px">${Array.from({ length: 12 }, (_, i) => `<rect x="520" y="60" width="40" height="${i % 3 ? 120 : 220}" rx="20" ${SH} transform="rotate(${i * 30} 540 960)"/>`).join("")}</g><circle cx="540" cy="960" r="780" ${SHS(40)}/>`),
  sports: svg(`<g class="drift">${Array.from({ length: 5 }, (_, i) => `<rect x="${560 + i * 70}" y="${-200 + i * 240}" width="900" height="200" rx="100" ${SH} opacity="${(1 - i * .15).toFixed(2)}" transform="rotate(-24 ${560 + i * 70} ${-200 + i * 240})"/>`).join("")}</g>`),
  months: svg(`<g class="drift">${Array.from({ length: 6 }, (_, i) => `<path d="M-50 ${1350 + i * 110} C 200 ${1230 + i * 110}, 400 ${1470 + i * 110}, 600 ${1350 + i * 110} S 1000 ${1230 + i * 110}, 1150 ${1350 + i * 110}" ${SHS(40)} opacity="${(1 - i * .14).toFixed(2)}"/>`).join("")}</g>`),
  days: svg(`<g class="drift">${Array.from({ length: 7 }, (_, r) => Array.from({ length: 7 }, (_, c) => `<circle cx="${720 + c * 56}" cy="${60 + r * 56}" r="${(c + r) % 3 ? 13 : 21}" ${SH}/>`).join("")).join("")}</g>`),
  best: svg(`<g class="spin slow" style="transform-origin:880px 380px">${Array.from({ length: 7 }, (_, i) => `<path d="${blob(880, 380, 120 + i * 95, i)}" ${SHS(12)} opacity="${(1 - i * .1).toFixed(2)}"/>`).join("")}</g>`),
  rhythm: svg(`<circle class="pulse" cx="900" cy="300" r="240" ${SH}/><g class="spin" style="transform-origin:900px 300px">${Array.from({ length: 16 }, (_, i) => `<rect x="890" y="-30" width="20" height="60" rx="10" ${SH} transform="rotate(${i * 22.5} 900 300)"/>`).join("")}</g>`),
  fun: svg(`<g class="drift">${[[160, 260, 90], [960, 520, 60], [900, 1560, 110], [170, 1700, 70], [600, 120, 40]].map(([x, y, r]) => `<path d="M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r}Z" ${SH}/>`).join("")}</g>`),
  yoy: svg(`<g class="drift">${Array.from({ length: 6 }, (_, i) => `<path d="M${-200 + i * 110} ${1900 - i * 40} L${500 + i * 110} ${1100 - i * 40} L${1200 + i * 110} ${400 - i * 40}" ${SHS(30)} opacity="${(.9 - i * .13).toFixed(2)}"/>`).join("")}</g>`),
  summary: svg(`<circle class="pulse" cx="540" cy="2100" r="880" ${SH}/>`),
};

/* ---------- background atmosphere: soft light, a texture per theme, film grain ---------- */
// Glow positions per card [x%, y%, size px] so each card feels different. Everything here sits under the content.
const GLOW = {
  intro: [[85, 12, 900], [8, 78, 700]], distance: [[15, 20, 800], [92, 88, 900]], time: [[50, 50, 1100], [90, 8, 500]],
  sports: [[10, 85, 900], [95, 30, 600]], months: [[80, 15, 800], [20, 60, 700]], days: [[90, 90, 900], [5, 20, 600]],
  best: [[15, 90, 800], [85, 45, 700]], rhythm: [[20, 25, 700], [80, 85, 900]], fun: [[50, 40, 1000], [10, 95, 600]], yoy: [[88, 15, 900], [10, 85, 700]], summary: [[50, 0, 1100], [95, 75, 600]],
};
let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const TEX = {
  // rising embers
  // warm bokeh rising, with a few sharp sparks kept in the side margins so they never sit beside text
  ember: () => { seed = 11; return `<g class="fx-rise">${Array.from({ length: 16 }, () => `<circle cx="${(rnd() * 1080).toFixed(0)}" cy="${(250 + rnd() * 1700).toFixed(0)}" r="${(22 + rnd() * 50).toFixed(0)}" style="fill:var(--tx)" opacity="${(.07 + rnd() * .11).toFixed(2)}"/>`).join("")}${Array.from({ length: 14 }, (_, k) => `<circle cx="${(k % 2 ? 1010 + rnd() * 55 : 15 + rnd() * 55).toFixed(0)}" cy="${(300 + rnd() * 1500).toFixed(0)}" r="${(3 + rnd() * 5).toFixed(1)}" style="fill:var(--tx)" opacity="${(.35 + rnd() * .4).toFixed(2)}"/>`).join("")}</g>`; },
  // perspective grid fading into the horizon
  neon: () => `<g style="stroke:var(--fg);stroke-width:2;fill:none" opacity=".16">${Array.from({ length: 9 }, (_, i) => { const y = 1380 + Math.pow(i / 8, 1.8) * 560; return `<path d="M0 ${y.toFixed(0)}H1080" opacity="${(.3 + i * .09).toFixed(2)}"/>`; }).join("")}${Array.from({ length: 15 }, (_, i) => `<path d="M${540 + (i - 7) * 40} 1380 L${540 + (i - 7) * 260} 1920"/>`).join("")}</g>`,
  // layered swell lines
  ocean: () => `<g class="fx-sway" style="stroke:var(--fg);fill:none" opacity=".13">${Array.from({ length: 9 }, (_, i) => { const y = 1500 + i * 52, a = 26 + i * 3; return `<path d="M-60 ${y} C 120 ${y - a}, 300 ${y + a}, 480 ${y} S 840 ${y - a}, 1140 ${y}" stroke-width="${(5 - i * .35).toFixed(1)}"/>`; }).join("")}</g>`,
  // sun rays from the top corner
  sunset: () => `<g class="fx-rays" style="transform-origin:1080px 0;fill:var(--fg)" opacity=".07">${Array.from({ length: 14 }, (_, i) => { const a = (90 + i * 13) * Math.PI / 180, b = a + .07; return `<path d="M1080 0 L${(1080 + Math.cos(a) * 2600).toFixed(0)} ${(Math.sin(a) * 2600).toFixed(0)} L${(1080 + Math.cos(b) * 2600).toFixed(0)} ${(Math.sin(b) * 2600).toFixed(0)}Z"/>`; }).join("")}</g>`,
  // halftone dots growing toward one corner
  mono: () => `<g style="fill:var(--fg)" opacity=".1">${Array.from({ length: 14 }, (_, r) => Array.from({ length: 10 }, (_, c) => { const k = (r + c) / 22; return k < .5 ? "" : `<circle cx="${60 + c * 110 + (r % 2) * 55}" cy="${640 + r * 92}" r="${(k * 22).toFixed(1)}"/>`; }).join("")).join("")}</g>`,
};
// Texture colour: the accent when it is a real colour, otherwise the text colour.
const sat = hex => { const m = /^#([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return 0; const v = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16) / 255), mx = Math.max(...v), mn = Math.min(...v); return mx === mn ? 0 : (mx - mn) / (1 - Math.abs(mx + mn - 1)); };
function fx(kind, theme) {
  const [[x1, y1, s1], [x2, y2, s2]] = GLOW[kind], sl = theme[SLOT[kind]];
  const tint = sat(sl.ac) > .3 ? "var(--ac)" : "var(--fg)";
  const orb = (x, y, s, c, a) => `<i class="fx-orb" style="left:${x}%;top:${y}%;width:${s}px;height:${s}px;background:radial-gradient(circle,color-mix(in srgb,${c} ${a}%,transparent) 0%,transparent 68%)"></i>`;
  return `<div class="yc-fx" aria-hidden="true" style="--tx:${tint}">${orb(x1, y1, s1, "var(--sh)", 85)}${orb(x2, y2, s2, "var(--ac)", 28)}<svg viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid slice">${(TEX[theme.id] || TEX.ember)()}</svg><i class="fx-grain"></i><i class="fx-vig"></i></div>`;
}

const MARK = `<svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="13" style="fill:var(--fg)"/><rect x="4.5" y="4.5" width="55" height="55" rx="9.5" fill="none" style="stroke:var(--bs)" stroke-width="1.6" opacity=".9"/><path d="M12 17.5h40M12 46.5h40" style="stroke:var(--bs)" stroke-width="1.1" opacity=".6"/><path transform="translate(16.32 -4.80) scale(1.15)" style="fill:var(--bs)" d="M17.27 33.53V40.51L19.84 40.91V42H10.19V40.91L12.56 40.51V23.48L10 23.09V22H19.56Q23.97 22 26.15 23.36Q28.32 24.71 28.32 27.59Q28.32 31.89 24.3 33.11L29.64 40.51L31.8 40.91V42H25.33L19.75 33.53ZM23.67 27.62Q23.67 25.39 22.75 24.51Q21.82 23.64 19.36 23.64H17.27V31.89H19.44Q21.73 31.89 22.7 30.93Q23.67 29.98 23.67 27.62Z"/><path transform="translate(-0.39 -4.80) scale(1.15)" style="fill:var(--bs);stroke:var(--fg)" stroke-width="1.91" stroke-linejoin="round" paint-order="stroke" d="M17.27 33.53V40.51L19.84 40.91V42H10.19V40.91L12.56 40.51V23.48L10 23.09V22H19.56Q23.97 22 26.15 23.36Q28.32 24.71 28.32 27.59Q28.32 31.89 24.3 33.11L29.64 40.51L31.8 40.91V42H25.33L19.75 33.53ZM23.67 27.62Q23.67 25.39 22.75 24.51Q21.82 23.64 19.36 23.64H17.27V31.89H19.44Q21.73 31.89 22.7 30.93Q23.67 29.98 23.67 27.62Z"/></svg>`;

function frame(kind, o, body) {
  return `<div class="yc yc-${kind}" lang="${o.lang}" data-loc="${o.u.loc}" style="${slotStyle(o.theme, SLOT[kind])}">
${fx(kind, o.theme)}
${SHAPES[kind]}
<div class="yc-body">${body}</div>
<div class="yc-brand">${MARK}${esc(APP_NAME)}${SITE_URL ? `<span class="yc-url">${esc(SITE_URL)}</span>` : ""}</div>
</div>`;
}
const fit = (str, max, perChar) => Math.min(max, Math.floor(perChar / Math.max(1, String(str).length)));

const CARDS = {
  intro(s, o) {
    const c = o.c, y = String(o.year);
    return frame("intro", o, `
<p class="yl xl" data-a="1">${o.name ? fill(c.hello, { name: esc(o.name) }) : c.helloAnon}</p>
<div class="intro-y" data-a="2"><span>${y.slice(0, 2)}</span><span>${y.slice(2)}</span></div>
<p class="yl" data-a="3">${c.introLine}</p>`);
  },

  distance(s, o) {
    const { c, u } = o, v = u.dv(s.dist), dp = v >= 100 ? 0 : 1, str = u.n(v, dp), f = s.fun;
    const sub = f.hnhcm >= 1 ? fill(c.distSub, { x: `<b>${u.x(f.hnhcm)}</b>` }) : f.hnhcm >= 0.01 ? fill(c.distSubPart, { x: `<b>${u.n(f.hnhcm * 100)}</b>` }) : c.distSubSmall;
    return frame("distance", o, `
<p class="yl xl" data-a="1">${c.distLead}</p>
<div class="mega" data-a="2"><b style="font-size:${fit(str, 460, 1800)}px">${cnt(v, dp, u, str)}</b><em>${u.short}</em></div>
<p class="yl" data-a="3">${sub}</p>
${s.elev > 0 ? `<p class="pill" data-a="4">${fill(c.climbed, { e: `<b>${u.e(s.elev)} ${u.eu}</b>` })}</p>` : ""}`);
  },

  time(s, o) {
    const { c, u } = o, hv = s.moving / 3600, dp = hv >= 100 ? 0 : 1, str = u.n(hv, dp);
    return frame("time", o, `
<p class="yl xl" data-a="1">${c.timeLead}</p>
<div class="mega" data-a="2"><b style="font-size:${fit(str, 460, 1800)}px">${cnt(hv, dp, u, str)}</b></div>
<p class="yl xl tight" data-a="2">${c.timeUnit}</p>
<p class="yl" data-a="3">${s.moving >= 86400 ? fill(c.timeSub, { d: `<b>${u.n(s.moving / 86400, 1)}</b>` }) : c.timeSubSmall}</p>
<div class="duo" data-a="4">
<div><b>${cnt(s.count, 0, u)}</b><span>${c.acts}</span></div>
<div><b>${cnt(s.activeDays, 0, u)}</b><span>${c.activeDays}</span></div>
</div>`);
  },

  sports(s, o) {
    const { c, u } = o, list = s.sports.slice(0, 5), tot = s.moving || 1, top = list[0];
    const name = c.groups[top.name] || esc(top.label);
    return frame("sports", o, `
<p class="yl xl" data-a="1">${c.sportLead}</p>
<h2 class="giant" data-a="2" style="font-size:${fit(name, 220, 1400)}px">${name}</h2>
<ol class="rank">${list.map((sp, i) => `<li data-a="${i ? 4 : 3}">
<span class="rk">${i + 1}</span>
<span class="rn">${c.groups[sp.name] || esc(sp.label)}<small>${u.n(sp.count)} ${c.acts}${sp.dist > 100 ? ` · ${u.d(sp.dist)} ${u.short}` : ""}</small></span>
<span class="rv"><b>${u.h(sp.moving)}</b> ${c.hours}</span>
<i class="bar"><i class="grow" style="width:${Math.max(3, sp.moving / tot * 100).toFixed(1)}%"></i></i>
</li>`).join("")}</ol>`);
  },

  months(s, o) {
    const { c, u } = o, b = s.bestMonth, max = Math.max(...s.months.map(m => m.moving), 1), mname = c.months[b.m];
    return frame("months", o, `
<p class="yl xl" data-a="1">${c.monthLead}</p>
<h2 class="giant" data-a="2" style="font-size:${fit(mname, 230, 1500)}px">${mname}</h2>
<p class="yl" data-a="2">${fill(c.monthSub, { h: `<b>${u.h(b.moving)}</b>`, n: `<b>${b.count}</b>` })}</p>
<div class="cols" data-a="3">${s.months.map((m, i) => `<div class="${i === b.m ? "on" : ""}"><i class="growy" style="height:${Math.max(m.moving ? 4 : 1.5, m.moving / max * 100).toFixed(1)}%;animation-delay:${(i * .05).toFixed(2)}s"></i><span>${c.monthsShort[i]}</span></div>`).join("")}</div>`);
  },

  days(s, o) {
    const { c, u } = o, pad = n => String(n).padStart(2, "0");
    const st = s.streakStart?.getTime(), en = s.streakEnd?.getTime();
    const lvl = sec => !sec ? 0 : sec < 1800 ? 1 : sec < 3600 ? 2 : 3;
    const rows = c.monthsShort.map((mn, m) => {
      const len = new Date(o.year, m + 1, 0).getDate();
      let dots = "";
      for (let d = 1; d <= 31; d++) {
        if (d > len) { dots += `<i class="x"></i>`; continue; }
        const tm = new Date(o.year, m, d).getTime(), L = lvl(s.perDay.get(`${o.year}-${pad(m + 1)}-${pad(d)}`));
        dots += `<i class="l${L}${s.streak > 1 && tm >= st && tm <= en ? " st" : ""}"></i>`;
      }
      return `<div class="dr"><span>${mn}</span><div>${dots}</div></div>`;
    }).join("");
    return frame("days", o, `
<p class="yl xl" data-a="1">${c.daysLead}</p>
<div class="mega" data-a="2"><b style="font-size:340px">${cnt(s.activeDays, 0, u)}</b><em>${c.daysUnit}</em></div>
<div class="dots" data-a="3">${rows}</div>
<div class="trio" data-a="4">
<div><b>${s.streak}</b><span>${c.streak}</span></div>
<div><b>${s.rest}</b><span>${c.rest}</span></div>
<div><b>${Math.round(s.consistency * 100)}%</b><span>${c.weeks}</span></div>
</div>`);
  },

  best(s, o) {
    const { c, u } = o, a = s.best, pts = o.routes?.get(a.id);
    let map = "";
    if (pts && pts.length > 1) {
      const k = Math.cos(pts[0][0] * Math.PI / 180), W = 920, H = 760;
      const xs = pts.map(p => p[1] * k), ys = pts.map(p => -p[0]);
      const x1 = Math.min(...xs), x2 = Math.max(...xs), y1 = Math.min(...ys), y2 = Math.max(...ys);
      const sc = Math.min((W - 80) / (x2 - x1 || 1e-9), (H - 80) / (y2 - y1 || 1e-9));
      const ox = (W - (x2 - x1) * sc) / 2, oy = (H - (y2 - y1) * sc) / 2;
      const P = pts.map((p, i) => [ox + (xs[i] - x1) * sc, oy + (ys[i] - y1) * sc]);
      const d = "M" + P.map(p => p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" L");
      let len = 0; for (let i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      map = `<div class="route" data-a="3"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${d}" style="fill:none;stroke:var(--fg);stroke-opacity:.12;stroke-width:34;stroke-linecap:round;stroke-linejoin:round"/><path class="draw" d="${d}" style="fill:none;stroke:var(--ac);stroke-width:12;stroke-linecap:round;stroke-linejoin:round;--len:${Math.ceil(len)}"/><circle cx="${P[0][0].toFixed(1)}" cy="${P[0][1].toFixed(1)}" r="18" style="fill:var(--fg)"/><circle cx="${P[P.length - 1][0].toFixed(1)}" cy="${P[P.length - 1][1].toFixed(1)}" r="18" style="fill:var(--ac);stroke:var(--fg);stroke-width:7"/></svg></div>`;
    }
    // pace per km (or mile); swims per 100 m (or 100 yd)
    const ride = a.group === "Ride", swim = a.group === "Swim", per = swim ? (u.mi ? 91.44 : 100) : u.k, pace = a.dist > 0 ? a.moving / (a.dist / per) : 0;
    const paceStr = ride ? u.n(a.dist / u.k / (a.moving / 3600 || 1), 1) : `${Math.floor(Math.round(pace) / 60)}:${String(Math.round(pace) % 60).padStart(2, "0")}`;
    const nm = a.name || c.groups[a.group], dv = u.dv(a.dist);
    return frame("best", o, `
<p class="yl xl" data-a="1">${c.bestLead}</p>
<h2 class="title" data-a="2" style="font-size:${fit(nm, 110, 1700)}px">${esc(nm)}</h2>
<p class="yl sm" data-a="2">${c.date(a.date.getDate(), a.date.getMonth())} · ${c.groups[a.group]}</p>
${map || `<div class="mega center" data-a="3"><b style="font-size:400px">${cnt(dv, 1, u)}</b><em>${u.short}</em></div>`}
<div class="quad" data-a="4">
<div><b>${u.n(dv, 1)}</b><span>${u.short}</span></div>
<div><b>${u.hm(a.moving)}</b><span>${c.time}</span></div>
<div><b>${u.e(a.elev)}</b><span>${u.eu} ${c.elev}</span></div>
<div><b>${a.dist > 0 ? paceStr : "–"}</b><span>${ride ? `${u.short}/h` : `${c.pace} /${swim ? (u.mi ? "100yd" : "100m") : u.short}`}</span></div>
</div>`);
  },

  rhythm(s, o) {
    const { c, u } = o, [pName, pText] = c.persona[s.persona];
    const C = 300, R0 = 90, R1 = 280, max = Math.max(...s.hours, 1);
    const wedges = s.hours.map((v, h) => {
      const a0 = h / 24 * 2 * Math.PI - Math.PI / 2 + .035, a1 = (h + 1) / 24 * 2 * Math.PI - Math.PI / 2 - .035;
      const r = R0 + 6 + (R1 - R0 - 6) * (v / max);
      const p = (a, rr) => `${(C + Math.cos(a) * rr).toFixed(1)} ${(C + Math.sin(a) * rr).toFixed(1)}`;
      return `<path d="M${p(a0, R0)} L${p(a0, r)} A${r} ${r} 0 0 1 ${p(a1, r)} L${p(a1, R0)} A${R0} ${R0} 0 0 0 ${p(a0, R0)}Z" style="fill:var(--ac);opacity:${v ? (.35 + .65 * v / max).toFixed(2) : .12}"/>`;
    }).join("");
    const lbl = [0, 6, 12, 18].map(h => { const a = h / 24 * 2 * Math.PI - Math.PI / 2; return `<text x="${(C + Math.cos(a) * (R1 + 36)).toFixed(0)}" y="${(C + Math.sin(a) * (R1 + 36) + 11).toFixed(0)}" text-anchor="middle" style="fill:var(--fg);opacity:.7;font:700 30px 'Be Vietnam Pro',sans-serif">${h}h</text>`; }).join("");
    const wmax = Math.max(...s.weekdays, 1);
    return frame("rhythm", o, `
<p class="yl xl" data-a="1">${c.rhythmLead}</p>
<h2 class="giant" data-a="2" style="font-size:${fit(pName, 200, 1400)}px">${esc(pName)}</h2>
<p class="yl" data-a="2">${esc(pText)}</p>
<div class="clock" data-a="3"><svg viewBox="-60 -60 720 720" aria-hidden="true">${wedges}${lbl}</svg></div>
<div class="week" data-a="4">${s.weekdays.map((v, i) => `<div class="${i === s.favDay ? "on" : ""}"><i class="growy" style="height:${Math.max(6, v / wmax * 100).toFixed(0)}%"></i><span>${c.weekdays[i]}</span></div>`).join("")}</div>
<div class="trio" data-a="4">
<div><b>${c.weekdaysLong[s.favDay]}</b><span>${c.favDay}</span></div>
<div><b>${Math.round(s.weekend * 100)}%</b><span>${c.weekend}</span></div>
<div><b>${u.n(s.before6)}</b><span>${c.before6}</span></div>
</div>`);
  },

  fun(s, o) {
    const { c, u } = o, f = s.fun, items = [];
    const big = n => n >= 1e6 ? `${u.n(n / 1e6, 1)} ${c.million}` : u.n(n);
    if (f.hnhcm >= 0.05) items.push([u.x(f.hnhcm), c.fHnhcm]);
    if (f.earth >= 0.005) items.push([`${u.n(f.earth * 100, 1)}%`, c.fEarth]);
    if (f.marathons >= 1) items.push([u.n(f.marathons, f.marathons < 10 ? 1 : 0), c.fMarathon]);
    if (f.everest >= 1) items.push([u.x(f.everest), c.fEverest]); else if (f.fansipan >= 0.1) items.push([u.x(f.fansipan), c.fFansipan]);
    if (f.pho >= 1) items.push([u.n(f.pho), s.kcalEstimated ? c.fPhoEst : c.fPho]);
    if (s.heartbeats > 1000 && s.hrShare > .3) items.push([big(s.heartbeats), c.fHeart]);
    if (f.movies >= 1) items.push([u.n(f.movies), c.fMovies]);
    const tilt = [-3, 2.5, -1.5, 3, -2.5, 1.5];
    return frame("fun", o, `
<p class="yl xl" data-a="1">${c.funLead}</p>
<div class="stickers">${items.slice(0, 6).map(([v, l], i) => `<div class="stk" data-a="${2 + Math.floor(i / 2)}" style="--t:${tilt[i]}deg"><b style="font-size:${fit(v, 120, 820)}px">${v}</b><span>${l}</span></div>`).join("")}</div>`);
  },

  yoy(s, o) {
    const { c, u } = o, p = s.prev, pct = (a, b) => Math.round((a / b - 1) * 100), sign = v => (v > 0 ? "+" : v < 0 ? "−" : "±");
    const v = pct(s.dist, p.dist), str = `${sign(v)}${u.n(Math.abs(v))}%`, max = Math.max(s.dist, p.dist), dn = s.count - p.count, dh = (s.moving - p.moving) / 3600;
    const row = (y, d, on) => `<div class="yoy-r${on ? " on" : ""}"><span>${y}</span><i><i class="grow" style="width:${Math.max(3, d / max * 100).toFixed(1)}%"></i></i><b>${u.d(d)} ${u.short}</b></div>`;
    return frame("yoy", o, `
<p class="yl xl" data-a="1">${fill(p.toDate ? c.yoyToDate : c.yoyLead, { y: p.year })}</p>
<div class="mega" data-a="2"><b style="font-size:${fit(str, 420, 1500)}px">${str}</b></div>
<p class="yl xl tight" data-a="2">${c.yoyDist}</p>
<div class="yoy" data-a="3">${row(s.year, s.dist, true)}${row(p.year, p.dist, false)}</div>
<div class="duo" data-a="4">
<div><b>${sign(dn)}${u.n(Math.abs(dn))}</b><span>${c.acts}</span></div>
<div><b>${sign(Math.round(dh))}${u.n(Math.abs(dh))}</b><span>${c.hours}</span></div>
</div>`);
  },

  summary(s, o) {
    const { c, u } = o, top = s.sports.slice(0, 4);
    const head = o.name ? fill(c.sumLead, { year: o.year, name: esc(o.name) }) : fill(c.sumLeadAnon, { year: o.year });
    return frame("summary", o, `
${o.photo ? `<div class="sum-head"><h2 class="title" data-a="1" style="font-size:${fit(head, 104, 2400)}px">${head}</h2><figure class="sum-ph" data-a="2"><img src="${o.photo}" alt=""></figure></div>` : `<h2 class="title" data-a="1" style="font-size:${fit(head, 130, 1900)}px">${head}</h2>`}
<div class="sum">
<div data-a="2"><p class="sh">${c.sumTop}</p><ol>${top.map((sp, i) => `<li><span>${i + 1}</span>${c.groups[sp.name] || esc(sp.label)}</li>`).join("")}</ol></div>
<div data-a="3"><p class="sh">${c.sumNums}</p><ul>
<li><b>${u.d(s.dist)}</b>${u.short}</li>
<li><b>${u.h(s.moving)}</b>${c.hours}</li>
${s.elev >= 1 ? `<li><b>${u.e(s.elev)}</b>${u.eu}</li>` : ""}
<li><b>${u.n(s.count)}</b>${c.acts}</li>
</ul></div>
</div>
<div class="tiles" data-a="4">
<div><span>${c.sumTiles[0]}</span><b>${esc(c.persona[s.persona][0])}</b></div>
<div><span>${c.sumTiles[1]}</span><b>${c.months[s.bestMonth.m]}</b></div>
<div><span>${c.sumTiles[2]}</span><b>${s.best ? `${u.d(s.best.dist, 1)} ${u.short}` : "–"}</b></div>
<div><span>${c.sumTiles[3]}</span><b>${s.streak} ${c.days}</b></div>
</div>
<div class="spark" data-a="4"><p class="sh">${c.sumYear}</p><div>${s.months.map((m, i) => `<i class="growy${i === s.bestMonth.m ? " on" : ""}" style="height:${Math.max(4, m.moving / (Math.max(...s.months.map(x => x.moving)) || 1) * 100).toFixed(0)}%"></i>`).join("")}</div><div class="sl">${c.monthsShort.map(x => `<span>${x}</span>`).join("")}</div></div>`);
  },
};

export function available(s) {
  if (!s.count) return [];
  return CARD_KINDS.filter(k =>
    (k !== "distance" || s.dist > 1000) &&
    (k !== "best" || (s.best && s.best.dist > 0)) &&
    (k !== "months" || s.months.filter(m => m.count).length >= 2) &&
    (k !== "fun" || s.dist > 1000) &&
    (k !== "yoy" || (s.prev && s.prev.count >= 3 && s.prev.dist > 1000 && s.dist > 1000)));
}

export function renderCard(kind, s, o) { return CARDS[kind](s, { ...o, c: CARD[o.lang] }); }
export const cardName = (kind, lang) => CARD[lang].names[kind];
