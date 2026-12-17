import { track } from "./track.js";

// Step-by-step guide for getting the export zip, with drawn (not screenshotted) illustrations
// of the Strava website menus. Labels match Strava's English web UI, which is what people see.
const CURSOR = `<svg class="g-cur" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 2l15 9-6.5 1.5L16 20l-3 1.5-3.5-7.5L4 18z"/></svg>`;
const win = (url, body) => `<div class="g-win"><div class="g-bar"><i></i><i></i><i></i><span>${url}</span></div><div class="g-page">${body}</div></div>`;
const lines = n => Array.from({ length: n }, (_, i) => `<i class="g-ln" style="width:${[86, 64, 92, 48, 72][i % 5]}%"></i>`).join("");

function mocks(t) {
  const [mFrom, mSubj, mBody, mBtn] = t.mockMail;
  return [
    /* 1. strava.com/account -> Download your account -> Get Started -> Request Your Archive
       (no Settings -> My Account steps: the button next to it opens that page directly) */
    win("strava.com/account", `
<div class="g-scroll">
<div class="g-sec dim"><b>Login Details</b><u>Change Email Address</u></div>
<div class="g-sec focus"><b>Download your account</b><p>This archive will include your activities, photos, posts, Routes and more.</p><span class="g-btn line hl">Get Started${CURSOR}</span></div>
<div class="g-arrow">↓</div>
<div class="g-sec focus"><span class="g-btn o hl2">Request Your Archive</span></div>
<div class="g-sec dim"><b>Delete your account</b></div>
</div>
<span class="g-wheel" aria-hidden="true"></span>`),
    // 2. email
    `<div class="g-win mail"><div class="g-bar"><i></i><i></i><i></i><span>Inbox</span></div><div class="g-page">
<div class="g-mailrow"><span class="g-mav">S</span><div><b>${mFrom}</b><small>${mSubj}</small></div></div>
<div class="g-mailbody"><p>${mBody}</p><span class="g-btn o hl">${mBtn}${CURSOR}</span>
<div class="g-file"><span class="g-zip">ZIP</span><div><b>export_12345678.zip</b><small>↓ 100%</small></div></div></div>
</div></div>`,
    // 3. drop on this site
    `<div class="g-drop"><div class="g-file fly"><span class="g-zip">ZIP</span><div><b>export_12345678.zip</b></div></div><div class="g-dz"><span>${t.mockDrop}</span></div></div>`,
  ];
}

let tr = {};
export function renderGuide(el, t) {
  tr = t;
  const m = mocks(t);
  el.innerHTML = `
<div class="g-head"><h2>${t.guideTitle}</h2><p>${t.guideSub}</p></div>
<ol class="g-steps">${t.guide.map(([h, p], i) => `
<li class="g-step">
<div class="g-txt"><span class="g-n">${i + 1}</span><h3>${h}</h3><p>${p}</p>
${i === 0 ? `<a class="btn primary sm" href="https://www.strava.com/account" target="_blank" rel="noopener">${t.openAccount}</a>` : ""}
${i === 2 ? `<a class="btn primary sm" href="#dropzone">${t.toDrop}</a>` : ""}
</div>
<div class="g-ill" aria-hidden="true">${m[i]}</div>
</li>`).join("")}</ol>
<div class="g-vid">
<h3>${t.guideVid}</h3>
<div class="g-vbox"><video src="img/guide.mp4" poster="img/guide.jpg" width="1280" height="720" controls muted playsinline preload="none" aria-label="${t.guideVid}"></video>${SOUND_BTN}</div>
<ol class="g-vsteps">${t.guideVidSteps.map((s, i) => `<li><button type="button" data-i="${i}"><span>${i + 1}</span>${s}</button></li>`).join("")}</ol>
<p class="g-vnote">${t.guideVidNote}</p>
</div>
`;
  wireVideo(el);
  el.querySelector('a[href*="strava.com/account"]')?.addEventListener("click", () => track("open-strava-account"));
  // Play each illustration's animation when it scrolls into view.
  const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle("live", e.isIntersecting)), { threshold: .35 });
  el.querySelectorAll(".g-step").forEach(s => io.observe(s));
}

// Start time (s) of each step in img/guide.mp4.
const VSTEPS = [0, 14.2, 19.5];

function wireVideo(el) {
  const v = el.querySelector(".g-vbox video"), bs = [...el.querySelectorAll(".g-vsteps button")];
  if (!v) return;
  soundToggle(v, el.querySelector(".g-vbox .vsound"), tr);
  const mark = () => {
    let k = 0;
    VSTEPS.forEach((s, i) => { if (v.currentTime >= s - .05) k = i; });
    bs.forEach((b, i) => { b.classList.toggle("on", i === k); b.setAttribute("aria-current", i === k ? "step" : "false"); });
  };
  v.addEventListener("timeupdate", mark);
  v.addEventListener("seeked", mark);
  bs.forEach((b, i) => b.addEventListener("click", () => {
    track("guide-step", { step: i + 1 });
    v.currentTime = VSTEPS[i] + .05;
    v.play().catch(() => {});
  }));
  mark();
  // Autoplay (muted) the first time it scrolls into view; pause when it leaves.
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let started = false;
  new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting && !started) { started = true; v.play().catch(() => {}); }
    else if (!e.isIntersecting && !v.paused) v.pause();
  }), { threshold: .6 }).observe(v);
}

// Music toggle for the page's videos (they autoplay muted, as browsers require).
const SPK = `<path d="M4 9h4l5-4v14l-5-4H4z"/>`;
const ICON_OFF = `<svg viewBox="0 0 24 24" aria-hidden="true">${SPK}<path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
const ICON_ON = `<svg viewBox="0 0 24 24" aria-hidden="true">${SPK}<path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
export const SOUND_BTN = `<button type="button" class="vsound" aria-pressed="false"></button>`;
export function soundToggle(v, btn, t) {
  if (!v || !btn) return;
  const show = () => {
    const on = !v.muted && v.volume > 0;
    btn.setAttribute("aria-pressed", String(on));
    btn.classList.toggle("on", on);
    btn.innerHTML = (on ? ICON_ON : ICON_OFF) + `<span>${on ? t.soundOff : t.soundOn}</span>`;
  };
  btn.onclick = e => {
    e.stopPropagation();
    v.muted = !v.muted;
    if (!v.muted) track("sound-on", { video: v.closest(".g-vbox") ? "guide" : "demo" });
    if (!v.muted && v.volume === 0) v.volume = 1;
    if (!v.muted && v.paused) v.play().catch(() => {});
    show();
  };
  v.addEventListener("volumechange", show);
  btn.refresh = show;
  show();
}
