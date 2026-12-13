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
if (isPhone && !sessionStorage.getItem("yr-mobnote")) {
  $("mobnote").hidden = false;
  $("mnx").onclick = () => { $("mobnote").hidden = true; sessionStorage.setItem("yr-mobnote", "1"); };
  const copy = async (text, btn) => {
    try { await navigator.clipboard.writeText(text); } catch { prompt("", text); return; }
    const old = btn.textContent; btn.textContent = T().mobCopied; setTimeout(() => (btn.textContent = T()[btn.dataset.t] || old), 2200);
  };
  const site = SITE_URL ? "https://" + SITE_URL + "/" : location.href.split("#")[0];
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
  photoUI(); musUI(); if (lastErr) showError(lastErr);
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
const demoStory = $("demo") ? createStory($("demo"), { duration: 4200, loop: true }) : null;
function landingDemo() {
  if (!demoStory) return;
  const s = yearStats(demo.activities, new Date().getFullYear());
  demoStory.set(buildCards(s, demo.firstName, demo.routes));
  const u = units(false, st.cardLang), c = CARD[st.cardLang];
  const fl = [[`${u.d(s.dist)} km`, c.distLead], [c.persona[s.persona][0], c.rhythmLead.replace(/ a$/, "")], [`${u.n(s.fun.pho)}`, c.fPhoEst], [`${s.streak} ${c.days}`, c.streak]];
  fl.forEach(([b, sp], i) => ($("f" + (i + 1)).innerHTML = `<b>${b}</b><span>${sp}</span>`));
}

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
$("sample").onclick = () => { showStudio(demoData()); track("sample"); };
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
  if (seek) mus.currentTime = st.musStart;
  if (musWanted()) mus.play().catch(() => {}); else mus.pause();
  musUI();
}
mus.addEventListener("timeupdate", () => {
  // keep the preview inside the chosen section, looping like the video would
  if (mus.currentTime >= st.musStart + segLen() || mus.currentTime < st.musStart - 1) mus.currentTime = st.musStart;
  musUI();
});
mus.addEventListener("ended", () => { mus.currentTime = st.musStart; if (musWanted()) mus.play().catch(() => {}); });
$("music").addEventListener("change", () => { musSync(true); if ($("music").checked) track("music-on"); });
new ResizeObserver(() => musUI()).observe($("mtrack"));
$("musstart").addEventListener("input", e => {
  st.musStart = +e.target.value; mus.src || (mus.src = MUSIC.src);
  mus.currentTime = st.musStart; musUI();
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
function offerShare(out) {
  const file = shareable(out), btn = $("share");
  btn.hidden = !file;
  btn.onclick = file ? () => { track("share-video"); navigator.share({ files: [file] }).catch(() => {}); } : null;
}
/* popup after a successful video download: next steps */
function showDone(out) {
  const m = $("done"), file = shareable(out);
  $("dshare").hidden = !file;
  $("dshare").onclick = file ? () => { track("share-video"); navigator.share({ files: [file] }).catch(() => {}); } : null;
  $("ddonate").hidden = !DONATE?.qr;
  m.hidden = false; requestAnimationFrame(() => m.classList.add("in"));
  player.pause(true);
  $("dclose").focus();
}
function hideDone() {
  const m = $("done"); if (m.hidden) return;
  m.classList.remove("in"); setTimeout(() => (m.hidden = true), 250); player.pause(false);
}
$("dclose").onclick = hideDone;
$("done").onclick = e => { if (e.target.id === "done") hideDone(); };
addEventListener("keydown", e => { if (e.key === "Escape") hideDone(); });
$("dimgs").onclick = () => { hideDone(); $("saveall").click(); };
$("dsite").onclick = async e => {
  const url = SITE_URL ? "https://" + SITE_URL + "/" : location.href.split("#")[0];
  track("share-site");
  if (navigator.share && matchMedia("(pointer:coarse)").matches) return navigator.share({ title: document.title, url }).catch(() => {});
  const btn = e.currentTarget;
  try { await navigator.clipboard.writeText(url); btn.textContent = T().doneCopied; setTimeout(() => ($("dsite").textContent = T().doneSite), 1800); } catch { prompt("", url); }
};
$("ddonate").onclick = () => { track("donate-click"); hideDone(); $("donate").scrollIntoView({ behavior: "smooth" }); };
$("dagain").onclick = () => { hideDone(); $("themes").scrollIntoView({ behavior: "smooth", block: "center" }); };
let busy = false;
async function video(cards, name) {
  if (busy) return;
  let done = null;
  const t = T(), btns = [$("mkvideo"), $("vidone")], bar = $("vprog");
  const t0 = performance.now();
  busy = true; btns.forEach(b => (b.disabled = true)); $("share").hidden = true; bar.hidden = false; player.pause(true);
  const prog = p => { bar.firstElementChild.style.width = (p * 100).toFixed(1) + "%"; $("rstatus").textContent = fill(T().videoMaking, { p: Math.round(p * 100) }); };
  try {
    const { makeVideo } = await import("./video.js");
    const out = await makeVideo({ cards, host: $("render"), music: $("music").checked, musicStart: st.musStart, name, onProgress: prog });
    $("rstatus").textContent = out.noMusic ? t.videoNoMusic : t.videoDone;
    track("video-ok", { type: cards.length > 1 ? "full" : "one", theme: THEMES[st.theme].id, music: $("music").checked && !out.noMusic, seconds: Math.round((performance.now() - t0) / 1000) });
    offerShare(out);
    done = out;
  } catch (e) {
    console.error(e);
    $("rstatus").textContent = t.videoFail;
    track("video-fail", { type: cards.length > 1 ? "full" : "one", reason: String(e?.message || e).slice(0, 40) });
  } finally {
    busy = false; btns.forEach(b => (b.disabled = false)); setTimeout(() => (bar.hidden = true), 1500); player.pause(false);
    if (done) setTimeout(() => showDone(done), 400);
  }
}
$("mkvideo").onclick = () => video(st.cards, fileBase());
$("vidone").onclick = () => { const i = player.index, c = st.cards[i]; video([c], `${fileBase()}-${String(i + 1).padStart(2, "0")}-${c.kind}`); };

/* ---------- navigation, drag and drop ---------- */
const back = e => { e?.preventDefault(); $("recap").hidden = true; $("landing").hidden = false; $("found").hidden = true; $("again").hidden = true; $("navguide").hidden = false; st.data = null; st.photo = ""; photoUI(); musSync(false); if (dv?.autoplay) dv.play().catch(() => {}); status(""); $("file").value = ""; };
$("again").onclick = back; $("home").onclick = back;
let depth = 0;
const hasFile = e => [...(e.dataTransfer?.types || [])].includes("Files");
addEventListener("dragenter", e => { if (!hasFile(e)) return; e.preventDefault(); if (++depth === 1) $("dropall").hidden = false; });
addEventListener("dragover", e => { if (hasFile(e)) e.preventDefault(); });
addEventListener("dragleave", e => { if (!hasFile(e)) return; if (--depth <= 0) { depth = 0; $("dropall").hidden = true; } });
addEventListener("drop", async e => { if (!hasFile(e)) return; e.preventDefault(); depth = 0; $("dropall").hidden = true; const dt = e.dataTransfer, input = dropped(dt); if (st.data) back(); open(await input); });

document.fonts.ready.then(() => { applyLang(); landingDemo(); });
