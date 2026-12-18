import { readExport, readRoutes, ExportError } from "./parse.js";
import { yearStats, years } from "./stats.js";
import { renderCard, available, units, cardName } from "./cards.js";
import { THEMES, solid } from "./themes.js";
import { createStory } from "./story.js";
import { startBackground } from "./bg.js";
import { demoData } from "./demo.js";
import { STR, CARD, fill } from "./i18n.js";
import { APP_NAME, DONATE, SITE_URL, MUSIC, CARD_SEC, TAIL_SEC } from "./config.js";
import { renderGuide, soundToggle } from "./guide.js";
import { track } from "./track.js";

const $ = id => document.getElementById(id);
const saved = k => localStorage.getItem("yr-" + k);
const save = (k, v) => localStorage.setItem("yr-" + k, v);
const st = {
  lang: saved("lang") || "vi",
  cardLang: saved("cardLang") || saved("lang") || "vi",
  theme: Math.max(0, THEMES.findIndex(t => t.id === saved("theme"))),
  data: null, routes: new Map(), sport: "All", mi: false, name: "", year: 0, cards: [], s: null, photo: "",
};
const T = () => STR[st.lang];

startBackground($("bg"));
/* phones: the Strava app has no export, so point people to a browser or a computer */
const isPhone = matchMedia("(pointer:coarse)").matches && Math.min(screen.width, screen.height) < 820;
const UA = navigator.userAgent;
const isIOS = /iP(hone|ad|od)/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
const isAndroid = /Android/i.test(UA);
const device = isIOS ? "ios" : isAndroid ? "android" : "desktop";
const SITE = SITE_URL ? "https://" + SITE_URL + "/" : location.href.split("#")[0];
// Browsers built into social apps often can't pick files or save downloads: send people to the real browser.
const inApp = ([["Messenger", /MessengerForiOS|MessengerLite|Orca-Android|FB_IAB\/(MESSENGER|Orca)/i], ["Instagram", /Instagram/], ["Threads", /Barcelona/],
  ["Facebook", /FBAN|FBAV|FB_IAB|FBIOS|FB4A/], ["Zalo", /Zalo/i], ["TikTok", /TikTok|musical_ly|Bytedance|trill_/i], ["LINE", /\bLine\//],
  ["Telegram", /Telegram/i], ["app", isAndroid ? /; wv\)/ : /^$/]].find(([, re]) => re.test(UA)) || [""])[0];
const browserName = isIOS ? "Safari" : "Chrome";
function inappUI() {
  if (!inApp) return;
  const t = T(), v = { app: inApp === "app" ? (st.lang === "vi" ? "ứng dụng này" : "this app") : inApp, browser: browserName };
  $("iatitle").textContent = fill(t.iaTitle, v); $("iatext").textContent = fill(t.iaText, v);
  $("iaopen").textContent = fill(t.iaOpen, v); $("iahow").textContent = isIOS ? t.iaHowIOS : t.iaHowAndroid;
}
if (inApp) {
  $("inapp").hidden = false;
  track("inapp", { app: inApp, device });
  const bare = SITE.replace(/^https?:\/\//, "");
  $("iaopen").href = isAndroid ? `intent://${bare}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(SITE)};end`
    : isIOS ? "x-safari-" + SITE : SITE;
  $("iaopen").onclick = () => track("inapp-open", { app: inApp });
  $("iacopy").onclick = async e => {
    track("inapp-copy", { app: inApp });
    const btn = e.currentTarget;
    try { await navigator.clipboard.writeText(SITE); } catch { prompt("", SITE); return; }
    btn.textContent = fill(T().iaCopied, { browser: browserName }); setTimeout(() => (btn.textContent = T().iaCopy), 2600);
  };
}
if (isPhone && !inApp && !sessionStorage.getItem("yr-mobnote")) {
  $("mobnote").hidden = false;
  // after the buttons and the live sample, so phone visitors see the result before the "use a computer" advice
  document.querySelector(".hero .showcase").after($("mobnote"));
  $("mnx").onclick = () => { $("mobnote").hidden = true; sessionStorage.setItem("yr-mobnote", "1"); };
  const copy = async (text, btn) => {
    try { await navigator.clipboard.writeText(text); } catch { prompt("", text); return; }
    const old = btn.textContent; btn.textContent = T().mobCopied; setTimeout(() => (btn.textContent = T()[btn.dataset.t] || old), 2200);
  };
  const site = SITE;
  $("mnurl").textContent = site.replace(/^https?:\/\//, "").replace(/\/$/, "");
  $("mncopy").onclick = e => { track("mob-copy-strava"); copy("https://www.strava.com/account", e.currentTarget); };
  // share sheet first (Zalo, Messenger, mail to yourself), copying the link as a fallback
  $("mnsend").onclick = async e => {
    track("mob-send");
    const btn = e.currentTarget;
    if (navigator.share) { try { await navigator.share({ title: APP_NAME, text: T().mobTitle, url: site }); return; } catch (err) { if (err?.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(site); } catch { prompt("", site); return; }
    btn.textContent = T().mobLinkCopied; setTimeout(() => (btn.textContent = T().mobSend), 3000);
  };
  $("mobnote").querySelector("details").addEventListener("toggle", e => e.target.open && track("mob-stay"));
}
if (DONATE?.qr) {
  $("dnqr").src = $("dnsave").href = DONATE.qr;
  // did anyone reach the QR? once per visit, when at least half of it is on screen
  const seen = new IntersectionObserver(es => {
    if (!es.some(e => e.isIntersecting)) return;
    seen.disconnect();
    if (!sessionStorage.getItem("yr-dnview")) { sessionStorage.setItem("yr-dnview", "1"); track("donate-view", { page: $("recap").hidden ? "home" : "studio" }); }
  }, { threshold: .5 });
  seen.observe($("dnqr"));
  $("dnsave").addEventListener("click", () => track("donate-save", { how: "button" }));
  // long-press "save image" on phones, right-click on computers
  $("dnqr").addEventListener("contextmenu", () => track("donate-save", { how: "image" }));
  $("dnqr").addEventListener("click", () => track("donate-save", { how: "tap" }));
} else $("donate").hidden = true;
document.querySelectorAll(".appname").forEach(e => (e.textContent = APP_NAME));

/* ---------- helpers ---------- */
const ro = new ResizeObserver(es => es.forEach(e => { const c = e.target.firstElementChild; if (c) c.style.transform = `scale(${e.target.clientWidth / 1080})`; }));
function thumb(html) { const b = document.createElement("div"); b.className = "thumb"; b.innerHTML = html; ro.observe(b); return b; }
const opts = (s, name, routes) => ({ u: units(st.mi, st.cardLang), lang: st.cardLang, name, year: s.year, routes, theme: THEMES[st.theme], photo: st.photo });
const buildCards = (s, name, routes) => { const o = opts(s, name, routes); return available(s).map(kind => ({ kind, html: renderCard(kind, s, o) })); };

/* ---------- language ---------- */
function applyLang() {
  const t = T();
  document.documentElement.lang = st.lang;
  document.querySelectorAll("[data-t]").forEach(el => (el.textContent = t[el.dataset.t]));
  document.querySelectorAll("#uilang button").forEach(b => b.setAttribute("aria-checked", String(b.dataset.lang === st.lang)));
  $("hh").innerHTML = t.heroTitle.map(x => `<span>${x}</span>`).join("");
  $("feats").innerHTML = t.feats.map(([h, p], i) => `<div class="tile"><span class="n">0${i + 1}</span><h3>${h}</h3><p>${p}</p></div>`).join("");
  renderGuide($("guide"), t);
  $("demosound")?.refresh?.();
  photoUI(); musUI(); inappUI(); vfabUI(); if (lastErr) showError(lastErr);
  if (st.data) { controls(); found(); }
}
document.querySelectorAll("#uilang button").forEach(b => (b.onclick = () => {
  st.lang = b.dataset.lang; save("lang", st.lang); track("ui-lang", { lang: st.lang });
  if (!saved("cardLang")) st.cardLang = st.lang;
  applyLang(); landingDemo(); if (st.data) draw(true);
}));

/* ---------- landing demo ---------- */
const demo = demoData();
// The landing page shows a recorded demo video. Respect "reduce motion": no autoplay, show controls instead.
const dv = $("demovid");
if (dv && matchMedia("(prefers-reduced-motion: reduce)").matches) { dv.removeAttribute("autoplay"); dv.pause(); dv.controls = true; }
soundToggle(dv, $("demosound"), new Proxy({}, { get: (_, k) => T()[k] }));
// The how-to video further down only loads and plays once it scrolls into view.
if (dv && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { if ($("recap").hidden) dv.play().catch(() => {}); } else if (!dv.paused) dv.pause();
  }), { threshold: .5 }).observe(dv);
}
// A live sample recap right in the hero, so visitors see the result before they need any file.
const demoStory = $("demo") ? createStory($("demo"), { duration: 3600, loop: true }) : null;
if (demoStory) {
  // only animate while it is on screen
  new IntersectionObserver(es => demoStory.pause(!es[es.length - 1].isIntersecting || !$("recap").hidden), { threshold: .25 }).observe($("demo"));
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) demoStory.pause(true);
}
function landingDemo() {
  if (!demoStory) return;
  const s = yearStats(demo.activities, new Date().getFullYear());
  demoStory.set(buildCards(s, demo.firstName, demo.routes));
}
const openSample = from => { showStudio(demoData()); track("sample", { from }); };
$("demoopen").onclick = () => openSample("demo");

/* ---------- loading ---------- */
const status = txt => { $("status").textContent = txt; $("hstatus").textContent = txt; };
// Friendly message per failure, with a way to the zip guide. The codes come from parse.js (ExportError).
const ERR_KEYS = ["INCOMPLETE", "BROKEN_ZIP", "WRONG_FILE", "ONE_ACTIVITY", "WRONG_CSV", "NOT_STRAVA", "EMPTY", "CSV_UNREADABLE", "FILES_UNREADABLE"];
let lastErr = "";
function showError(code) {
  lastErr = code;
  const [title, text] = code ? T().errs[ERR_KEYS.includes(code) ? code : "OTHER"] : ["", ""];
  document.querySelectorAll(".errbox").forEach(b => { b.hidden = !code; b.querySelector(".et").textContent = title; b.querySelector(".ep").textContent = text; });
}
// input: a File, or a list of { file, path } from an unzipped folder
async function open(input) {
  if (!input || (Array.isArray(input) && !input.length)) return;
  const t = T(), many = Array.isArray(input);
  showError("");
  status(fill(t.reading, { name: many ? input[0].path.split("/")[0] : input.name }));
  try {
    const data = await readExport(input, (done, total) => status(fill(T().readingFiles, { done, total })));
    if (!data.activities.length) throw new ExportError("EMPTY");
    status("");
    showStudio(data);
    track("zip-ok", { input: many ? "folder" : /\.csv$/i.test(input.name) ? "csv" : "zip", years: years(data.activities).length, sports: new Set(data.activities.map(a => a.group)).size });
  } catch (e) {
    console.error(e);
    const code = e instanceof ExportError ? e.code : "OTHER";
    track("zip-error", { reason: code, ...(e?.diag || {}) });
    status("");
    showError(code);
    // show the message where the person is looking
    const box = [...document.querySelectorAll(".errbox")].find(b => { const r = b.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }) || document.querySelector(".errbox");
    box.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}
document.querySelectorAll(".errguide").forEach(a => a.addEventListener("click", () => {
  track("error-guide", { reason: lastErr });
  setTimeout(() => { const v = document.querySelector(".g-vbox video"); if (v) { v.scrollIntoView({ behavior: "smooth", block: "center" }); v.play().catch(() => {}); } }, 50);
}));
// Unzipped export folder: pick it (computers) or drop it (any browser that supports folder drops).
if (isPhone || !("webkitdirectory" in document.createElement("input"))) document.querySelectorAll(".foldpick").forEach(e => (e.hidden = true));
$("folder").addEventListener("change", e => { open([...e.target.files].map(f => ({ file: f, path: f.webkitRelativePath || f.name }))); e.target.value = ""; });
async function dropped(dt) {
  const entries = [...(dt.items || [])].map(i => i.webkitGetAsEntry?.()).filter(Boolean);
  if (!entries.some(en => en.isDirectory)) return dt.files.length > 1 ? [...dt.files].map(f => ({ file: f, path: f.name })) : dt.files[0];
  const out = [];
  const walk = async (en, path) => {
    if (en.isFile) { out.push({ file: await new Promise((ok, bad) => en.file(ok, bad)), path: path + en.name }); return; }
    const rd = en.createReader();
    for (;;) { const batch = await new Promise((ok, bad) => rd.readEntries(ok, bad)); if (!batch.length) break; for (const c of batch) await walk(c, path + en.name + "/"); }
  };
  for (const en of entries) await walk(en, "");
  return out;
}
document.querySelectorAll('a[href="#guide"]').forEach(a => a.addEventListener("click", () => track("guide-open")));
$("sample").onclick = () => openSample("hero");
// Phones can't make the Strava export, so there the sample is the main button.
if (isPhone) {
  const fileBtn = document.querySelector('.hero .cta label[for="file"]');
  $("sample").classList.replace("ghost", "primary"); fileBtn.classList.replace("primary", "ghost");
  $("sample").after(fileBtn);
}
// Someone opened a friend's challenge link: say so at the top.
if (new URLSearchParams(location.search).get("utm_source") === "challenge") { $("kick").dataset.t = "chKicker"; track("challenge-visit"); }
// From the sample studio to the guide for making your own.
$("samplego").onclick = () => {
  track("sample-go");
  back();
  requestAnimationFrame(() => $("guide").scrollIntoView({ behavior: "smooth" }));
};
$("file").addEventListener("change", e => { open(e.target.files[0]); e.target.value = ""; });

const player = createStory($("player"), { duration: 6000, onChange: i => {
  const strip = $("strip");
  strip.querySelectorAll("button").forEach((b, j) => b.classList.toggle("on", j === i));
  // keep the current thumbnail visible when the strip scrolls sideways (phones)
  const b = strip.children[i];
  if (b && strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: strip.scrollLeft + b.getBoundingClientRect().left - strip.getBoundingClientRect().left - (strip.clientWidth - b.clientWidth) / 2, behavior: "smooth" });
}, onPause: () => { $("pp").innerHTML = player.paused ? PLAY : PAUSE; musSync(false); } });

/* ---------- background music: preview while editing, pick the section ---------- */
const mus = new Audio(); mus.preload = "none";
const seekMus = t => { try { mus.currentTime = t; } catch { /* not loaded yet */ } };
st.musStart = 0;
const segLen = () => Math.max(1, st.cards?.length || 1) * CARD_SEC + TAIL_SEC;
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const musWanted = () => $("music").checked && !$("recap").hidden && !player.paused && !document.hidden;
function musUI() {
  const len = MUSIC.length, seg = segLen(), r = $("musstart"), max = Math.max(0, Math.floor(len - seg));
  r.max = max; if (st.musStart > max) st.musStart = max; r.value = st.musStart;
  $("mustime").textContent = `${mmss(st.musStart)} – ${mmss(Math.min(len, st.musStart + seg))}`;
  // the slider thumb is the orange window itself: its width is the video length on the song's scale
  $("mtrack").style.setProperty("--tw", Math.max(18, $("mtrack").clientWidth * Math.min(seg, len) / len) + "px");
  $("mhead").style.left = ((mus.src ? mus.currentTime : st.musStart) / len * 100) + "%";
  $("mcredit").textContent = `${T().musCredit}: ${MUSIC.credit}`;
  r.setAttribute("aria-label", T().musPick); r.setAttribute("aria-valuetext", $("mustime").textContent);
}
function musSync(seek) {
  $("musbox").hidden = !$("music").checked;
  if (!$("music").checked) { mus.pause(); return; }
  if (!mus.src) { mus.src = MUSIC.src; seek = true; }
  if (seek) seekMus(st.musStart);
  if (musWanted()) mus.play().catch(() => {}); else mus.pause();
  musUI();
}
mus.addEventListener("timeupdate", () => {
  // keep the preview inside the chosen section, looping like the video would
  if (mus.currentTime >= st.musStart + segLen() || mus.currentTime < st.musStart - 1) seekMus(st.musStart);
  musUI();
});
mus.addEventListener("ended", () => { seekMus(st.musStart); if (musWanted()) mus.play().catch(() => {}); });
$("music").addEventListener("change", () => { musSync(true); if ($("music").checked) track("music-on"); });
new ResizeObserver(() => musUI()).observe($("mtrack"));
$("musstart").addEventListener("input", e => {
  st.musStart = +e.target.value; mus.src || (mus.src = MUSIC.src);
  seekMus(st.musStart); musUI();
  if ($("music").checked && !$("recap").hidden) mus.play().catch(() => {});
});
document.addEventListener("visibilitychange", () => musSync(false));

$("prev").onclick = $("prev2").onclick = () => player.prev();
$("next").onclick = $("next2").onclick = () => player.next();
const PLAY = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>', PAUSE = '<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
$("pp").onclick = () => { player.toggle(); $("pp").innerHTML = player.paused ? PLAY : PAUSE; };

function showStudio(data) {
  st.data = data; st.routes = data.routes || new Map(); st.name = data.firstName || "";
  const ys = years(data.activities), now = new Date().getFullYear();
  st.year = ys.includes(now) ? now : ys[0]; st.sport = "All";
  $("nm").value = st.name;
  dv?.pause();
  $("landing").hidden = true; $("recap").hidden = false; $("again").hidden = false; $("navguide").hidden = true;
  demoStory?.pause(true);
  $("samplebar").hidden = !data.sample; $("challenge").hidden = !!data.sample;
  musSync(true);
  scrollTo(0, 0);
  controls(); found();
  draw();
}
function found() { $("found").hidden = false; $("found").textContent = fill(T().found, { n: st.data.activities.length.toLocaleString(st.lang === "vi" ? "vi-VN" : "en-US") }); }

/* ---------- controls ---------- */
function radio(el, items, cur, pick, label) {
  el.replaceChildren(...items.map(v => {
    const b = document.createElement("button");
    b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(v === cur));
    label(b, v);
    b.onclick = () => { pick(v); [...el.children].forEach(c => c.setAttribute("aria-checked", String(c === b))); };
    return b;
  }));
}
function controls() {
  const t = T();
  const ys = years(st.data.activities);
  $("year").innerHTML = ys.map(y => `<option${y === st.year ? " selected" : ""}>${y}</option>`).join("");
  radio($("themes"), THEMES.map((_, i) => i), st.theme, v => { st.theme = v; save("theme", THEMES[v].id); draw(true); track("theme", { theme: THEMES[v].id }); }, (b, v) => {
    const th = THEMES[v];
    b.innerHTML = `<span class="sw">${["a", "b", "c", "d"].map(k => `<i style="background:${solid(th, k)}"></i>`).join("")}</span>${th[st.lang] || th.en}`;
  });
  document.querySelectorAll("#cardlang button").forEach(b => {
    b.setAttribute("aria-checked", String(b.dataset.v === st.cardLang));
    b.onclick = () => { st.cardLang = b.dataset.v; save("cardLang", st.cardLang); track("card-lang", { lang: st.cardLang }); document.querySelectorAll("#cardlang button").forEach(x => x.setAttribute("aria-checked", String(x === b))); draw(true); };
  });
  const groups = ["All", ...new Set(st.data.activities.filter(a => a.date.getFullYear() === st.year).map(a => a.group))];
  if (!groups.includes(st.sport)) st.sport = "All";
  radio($("sports"), groups, st.sport, v => { st.sport = v; draw(); }, (b, v) => (b.textContent = v === "All" ? t.sportsAll : CARD[st.lang].groups[v]));
}
$("year").onchange = e => { st.year = +e.target.value; controls(); draw(); };
$("unit").onchange = e => { st.mi = e.target.value === "1"; draw(true); };
/* custom photo on the last card: shrunk in the browser, never uploaded or stored */
async function loadPhoto(file) {
  const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = URL.createObjectURL(file); });
  const k = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src);
  return c.toDataURL("image/jpeg", .88);
}
function photoUI() {
  const has = !!st.photo;
  $("phprev").hidden = !has; if (has) $("phprev").src = st.photo;
  $("phdel").hidden = !has;
  $("phbtn").textContent = T()[has ? "photoChange" : "photoPick"];
}
$("ph").onchange = async e => {
  const f = e.target.files[0]; e.target.value = "";
  if (!f) return;
  try { st.photo = await loadPhoto(f); } catch { $("rstatus").textContent = T().photoBad; return; }
  track("photo-add");
  photoUI(); await draw(true); player.go(st.cards.length - 1);
};
$("phdel").onclick = async () => { st.photo = ""; photoUI(); await draw(true); };
let nmT; $("nm").oninput = e => { st.name = e.target.value.trim(); clearTimeout(nmT); nmT = setTimeout(() => draw(true), 300); };

let drawId = 0;
async function draw(keep = false) {
  const id = ++drawId;
  const s = yearStats(st.data.activities, st.year, st.sport);
  if (s.best && !st.routes.has(s.best.id) && st.data.zip) {
    $("rstatus").textContent = T().routes;
    const got = await readRoutes(st.data, [s.best]);
    got.forEach((v, k) => st.routes.set(k, v));
    $("rstatus").textContent = "";
    if (id !== drawId) return;
  }
  st.s = s;
  st.cards = buildCards(s, st.name, st.routes);
  const has = st.cards.length > 0;
  ["mkvideo", "vidone", "saveone", "saveall"].forEach(k => ($(k).disabled = !has));
  vfabUI();
  if (!has) { $("rstatus").textContent = fill(T().noActsYear, { year: st.year }); $("strip").replaceChildren(); return; }
  player.set(st.cards, keep);
  musUI();
  $("strip").replaceChildren(...st.cards.map((c, i) => {
    const b = document.createElement("button"); b.title = cardName(c.kind, st.lang);
    b.append(thumb(c.html)); b.onclick = () => player.go(i);
    b.classList.toggle("on", i === player.index);
    return b;
  }));
}

/* ---------- export ---------- */
const fileBase = () => `${APP_NAME.toLowerCase()}-${st.year}`;
async function png(html) {
  const host = $("render"); host.innerHTML = html;
  await document.fonts.ready;
  const o = { width: 1080, height: 1920, pixelRatio: 1 };
  // Safari (and every iPhone browser) can leave fonts or photos out of the first render: render once to warm up.
  if (/Apple/.test(navigator.vendor)) await htmlToImage.toCanvas(host.firstElementChild, o).then(c => (c.width = c.height = 0)).catch(() => {});
  const blob = await htmlToImage.toBlob(host.firstElementChild, o);
  host.innerHTML = "";
  return blob;
}
function dl(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
$("saveone").onclick = async () => { const i = player.index, c = st.cards[i]; dl(await png(c.html), `${fileBase()}-${String(i + 1).padStart(2, "0")}-${c.kind}.png`); track("png-one", { theme: THEMES[st.theme].id, card: c.kind }); };
$("saveall").onclick = async () => {
  $("saveall").disabled = true;
  for (const [i, c] of st.cards.entries()) { dl(await png(c.html), `${fileBase()}-${String(i + 1).padStart(2, "0")}-${c.kind}.png`); await new Promise(r => setTimeout(r, 350)); }
  $("saveall").disabled = false;
  track("png-all", { theme: THEMES[st.theme].id });
};
// On phones, offer the system share sheet (Instagram, TikTok, Zalo…) for the finished video.
// It needs a fresh tap, so it is a button rather than an automatic call.
function shareable(out) {
  const file = out && new File([out.blob], out.name, { type: out.blob.type });
  return file && matchMedia("(pointer:coarse)").matches && navigator.canShare?.({ files: [file] }) ? file : null;
}
// iPhone downloads land in Files, not Photos, so there the video is saved through the share sheet ("Save Video").
const canShareFiles = (() => { try { return isIOS && !!navigator.canShare?.({ files: [new File([""], "a.mp4", { type: "video/mp4" })] }); } catch { return false; } })();
async function shareOut(file, out) {
  try { await navigator.share({ files: [file] }); } catch (e) { if (e?.name !== "AbortError") dl(out.blob, out.name); }
}
function offerShare(out) {
  const file = shareable(out), btn = $("share"), lab = btn.querySelector("span");
  btn.hidden = !file;
  lab.dataset.t = canShareFiles ? "shareIOS" : "share"; lab.textContent = T()[lab.dataset.t];
  btn.onclick = file ? () => { track(canShareFiles ? "save-video" : "share-video"); shareOut(file, out); } : null;
}
/* popup after a finished video: save it (iPhone) and next steps */
function showDone(out) {
  const m = $("done"), file = shareable(out), ios = canShareFiles && !!file, t = T();
  $("dnt").textContent = ios ? t.doneTitleIOS : t.doneTitle;
  $("dsub").textContent = ios ? t.doneTextIOS : t.doneText;
  $("dsharet").textContent = ios ? t.doneSaveIOS : t.doneShare;
  $("dshare").hidden = !file;
  $("dshare").onclick = file ? () => { track(ios ? "save-video" : "share-video"); shareOut(file, out); } : null;
  $("dsave").hidden = !ios;
  $("dsave").onclick = () => { track("save-file"); dl(out.blob, out.name); };
  $("ddonate").hidden = !DONATE?.qr;
  $("dchal").hidden = !!st.data?.sample;
  m.hidden = false; requestAnimationFrame(() => m.classList.add("in"));
  player.pause(true); vfabUI();
  (ios ? $("dshare") : $("dclose")).focus();
}
function hideDone() {
  const m = $("done"); if (m.hidden) return;
  m.classList.remove("in"); setTimeout(() => { m.hidden = true; vfabUI(); }, 250); player.pause(false);
}
$("dclose").onclick = hideDone;
$("done").onclick = e => { if (e.target.id === "done") hideDone(); };
addEventListener("keydown", e => { if (e.key === "Escape") hideDone(); });
$("dimgs").onclick = () => { hideDone(); $("saveall").click(); };
$("dsite").onclick = async e => {
  const url = SITE;
  track("share-site");
  if (navigator.share && matchMedia("(pointer:coarse)").matches) return navigator.share({ title: document.title, url }).catch(() => {});
  const btn = e.currentTarget;
  try { await navigator.clipboard.writeText(url); btn.textContent = T().doneCopied; setTimeout(() => ($("dsite").textContent = T().doneSite), 1800); } catch { prompt("", url); }
};
/* "challenge your friends": a ready-made message with your headline number and the site link */
function challengeText() {
  const t = T(), s = st.s, u = units(st.mi, st.lang);
  const what = s.dist > 1000 ? `${u.d(s.dist)} ${u.short}` : `${u.h(s.moving)} ${t.chHours}`;
  return fill(t.chText, { year: st.year, what, n: u.n(s.count) });
}
async function challenge(btn, where) {
  if (!st.s?.count) return;
  const url = SITE + "?utm_source=challenge", text = challengeText();
  track("challenge", { where, device });
  if (navigator.share && matchMedia("(pointer:coarse)").matches) {
    try { await navigator.share({ text, url }); return; } catch (e) { if (e?.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(`${text} ${url}`); } catch { prompt("", `${text} ${url}`); return; }
  const lab = btn.querySelector("span"); lab.textContent = T().chCopied;
  setTimeout(() => (lab.textContent = T().challenge), 2600);
}
$("challenge").onclick = e => challenge(e.currentTarget, "studio");
$("dchal").onclick = e => challenge(e.currentTarget, "done");
$("ddonate").onclick = () => { track("donate-click"); hideDone(); $("donate").scrollIntoView({ behavior: "smooth" }); };
$("dagain").onclick = () => { hideDone(); $("themes").scrollIntoView({ behavior: "smooth", block: "center" }); };
let busy = false, job = null;
const bucket = p => { const q = Math.min(3, Math.floor(p * 4)) * 25; return `${q}-${q + 25}`; };
async function wakeLock() { try { return await navigator.wakeLock?.request("screen"); } catch { return null; } }
function vjobUI() {
  if (!job) return;
  const t = T(), pct = Math.round(job.p * 100);
  $("vprog").firstElementChild.style.width = (job.p * 100).toFixed(1) + "%";
  $("vpct").textContent = pct + "%";
  $("veta").textContent = job.eta == null ? t.videoEtaWait : fill(t.videoEta, { t: mmss(Math.max(1, Math.ceil(job.eta))) });
  $("vkeep").textContent = job.slow ? t.videoSlow : t.videoKeep;
  $("vkeep").classList.toggle("warn", !!job.slow);
  vfabUI();
}
async function video(cards, name) {
  if (busy) return;
  const t = T(), type = cards.length > 1 ? "full" : "one", theme = THEMES[st.theme].id, music = $("music").checked;
  const enc = typeof VideoEncoder !== "undefined" ? "webcodecs" : "mediarecorder", app = inApp ? { app: inApp } : {};
  const btns = [$("mkvideo"), $("vidone")], t0 = performance.now();
  let done = null;
  job = { ac: new AbortController(), p: 0, eta: null, slow: false, hidden: false, lock: null, shown: 0 };
  busy = true; btns.forEach(b => (b.disabled = true)); $("share").hidden = true; player.pause(true);
  $("rstatus").textContent = ""; $("vjob").hidden = false; vjobUI();
  track("video-start", { type, theme, music, device, enc, ...app });
  job.lock = await wakeLock();
  let tEta = t0;
  const prog = p => {
    // a fallback encoder starts over from 0: restart the time estimate too
    if (p < job.p - .05) { tEta = performance.now(); job.eta = null; }
    job.p = p;
    const el = (performance.now() - tEta) / 1000;
    // remaining time from the average speed so far, smoothed so the number doesn't jump around
    if (p > .05 && el > 2.5) { const rem = el * (1 - p) / p; job.eta = job.eta == null ? rem : job.eta * .85 + rem * .15; }
    if (performance.now() - job.shown > 250 || p >= 1) { job.shown = performance.now(); vjobUI(); }
  };
  try {
    const { makeVideo } = await import("./video.js");
    const out = await makeVideo({ cards, host: $("render"), music, musicStart: st.musStart, name, onProgress: prog, signal: job.ac.signal, autoDownload: !canShareFiles });
    $("rstatus").textContent = canShareFiles ? t.videoReadyIOS : out.noMusic ? t.videoNoMusic : t.videoDone;
    track("video-ok", { type, theme, music: music && !out.noMusic, seconds: Math.round((performance.now() - t0) / 1000), device, enc: out.enc, codec: out.codec, ...(out.retries ? { retries: out.retries } : {}), ...app });
    offerShare(out);
    done = out;
  } catch (e) {
    if (e?.code === "CANCELLED") {
      $("rstatus").textContent = t.videoCancelled;
      track("video-cancel", { type, p: bucket(job.p), device, ...app });
    } else {
      console.error(e);
      $("rstatus").textContent = inApp ? t.videoFailInApp : t.videoFail;
      track("video-fail", { type, reason: String(e?.message || e).replace(/\s+/g, " ").slice(0, 240), err: e?.name || "", device, enc, p: bucket(job.p), ...app });
    }
  } finally {
    job.lock?.release().catch(() => {});
    busy = false; btns.forEach(b => (b.disabled = false)); player.pause(false);
    setTimeout(() => { if (!busy) $("vjob").hidden = true; }, done ? 900 : 0);
    vfabUI();
    if (done) setTimeout(() => showDone(done), 400);
  }
}
$("vcancel").onclick = () => job?.ac.abort();
// a hidden tab renders very slowly (and iPhone pauses it): note it, and keep the screen awake again on return
document.addEventListener("visibilitychange", async () => {
  if (!busy) return;
  if (document.hidden) {
    if (!job.hidden) { job.hidden = true; track("video-hidden", { p: bucket(job.p), device }); }
  } else {
    job.slow = true; vjobUI();
    job.lock = await wakeLock();
  }
});
addEventListener("beforeunload", e => { if (busy) { e.preventDefault(); e.returnValue = ""; } });
/* floating "make video" button while the actions panel is out of view */
let mkSeen = true;
function vfabUI() {
  const show = !$("recap").hidden && !mkSeen && st.cards.length > 0 && $("done").hidden;
  $("vfab").hidden = !show;
  if (!show) return;
  $("vfab").classList.toggle("busy", busy);
  $("vfab").querySelector(".vff").style.width = busy ? (job.p * 100).toFixed(1) + "%" : "0";
  $("vfabt").textContent = busy ? fill(T().vfabMaking, { p: Math.round(job.p * 100) }) : T().video;
}
new IntersectionObserver(es => { mkSeen = es[es.length - 1].isIntersecting; vfabUI(); }, { rootMargin: "0px 0px -60px 0px" }).observe($("mkvideo"));
$("vfabbtn").onclick = () => {
  if (!busy) { track("video-fab"); $("mkvideo").click(); }
  $("mkvideo").scrollIntoView({ behavior: "smooth", block: "center" });
};
$("mkvideo").onclick = () => video(st.cards, fileBase());
$("vidone").onclick = () => { const i = player.index, c = st.cards[i]; video([c], `${fileBase()}-${String(i + 1).padStart(2, "0")}-${c.kind}`); };

/* ---------- navigation, drag and drop ---------- */
const back = e => { e?.preventDefault(); job?.ac.abort(); $("recap").hidden = true; $("landing").hidden = false; $("found").hidden = true; $("again").hidden = true; $("navguide").hidden = false; st.data = null; st.photo = ""; photoUI(); musSync(false); demoStory?.pause(false); status(""); $("file").value = ""; vfabUI(); };
$("again").onclick = back; $("home").onclick = back;
let depth = 0;
const hasFile = e => [...(e.dataTransfer?.types || [])].includes("Files");
addEventListener("dragenter", e => { if (!hasFile(e)) return; e.preventDefault(); if (++depth === 1) $("dropall").hidden = false; });
addEventListener("dragover", e => { if (hasFile(e)) e.preventDefault(); });
addEventListener("dragleave", e => { if (!hasFile(e)) return; if (--depth <= 0) { depth = 0; $("dropall").hidden = true; } });
addEventListener("drop", async e => { if (!hasFile(e)) return; e.preventDefault(); depth = 0; $("dropall").hidden = true; const dt = e.dataTransfer, input = dropped(dt); if (st.data) back(); open(await input); });

document.fonts.ready.then(() => { applyLang(); landingDemo(); });

/* opened from the app (/app/ → "full studio"): build the recap from the activities saved on this device */
const fromApp = new URLSearchParams(location.search);
if (fromApp.has("vault")) {
  import("./vault.js").then(async v => {
    const data = await v.loadRecapData();
    if (!data.activities.length) return;
    await document.fonts.ready;
    showStudio(data);
    track("vault-open", { years: years(data.activities).length });
    const y = +fromApp.get("year"), sp = fromApp.get("sport");
    if (y && years(data.activities).includes(y)) st.year = y;
    if (sp) st.sport = sp;
    if (y || sp) { controls(); draw(); }
  }).catch(e => console.error(e));
}
