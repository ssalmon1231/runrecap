// Turns the recap cards into a 9:16 MP4 with an optional backing track.
// Each card is rendered once as a background layer plus one transparent layer per animation step,
// then the layers are animated on a canvas and encoded with WebCodecs (MediaRecorder as a fallback).
import { Muxer, ArrayBufferTarget } from "./vendor/mp4-muxer.mjs";
import { MUSIC, CARD_SEC, TAIL_SEC } from "./config.js";

const W = 1080, H = 1920, FPS = 30, DUR = CARD_SEC, TR = 0.65, TAIL = TAIL_SEC;
const easeOut = p => 1 - Math.pow(1 - p, 3);
const easeInOut = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

// Background pieces that move in the story player. In the video each one is rendered on its own
// and moved frame by frame on the canvas, with the same motion as the CSS animations in cards.css.
const MOVERS = ".fx-orb,.fx-rise,.fx-sway,.fx-rays,.yc-shapes .spin,.yc-shapes .drift,.yc-shapes .pulse";
const PAD = 200; // room around moving SVG pieces, so nothing is cut off when they shift
const ease = p => .5 - .5 * Math.cos(Math.PI * p); // close to CSS ease-in-out
function wave(t, dur, reverse = false) { // alternate (or alternate-reverse) progress, 0..1, eased
  const c = t / dur, f = c - Math.floor(c), up = Math.floor(c) % 2 === 0;
  return ease(up !== reverse ? f : 1 - f);
}
const opts = (w = W, h = H, extra = {}) => ({ width: w, height: h, pixelRatio: 1, cacheBust: false, ...extra });

async function renderMover(host, node, el, orbIndex) {
  // Render the piece alone, outside the card, inside a wrapper that carries the card's colour variables.
  // The colour variables go on the rendered root itself: html-to-image copies SVG styles as written,
  // so var(--sh) only resolves when it is defined inside the rendered element.
  const vars = (node.getAttribute("style") || "") + ";" + (el.closest(".yc-fx")?.getAttribute("style") || "");
  const wrap = document.createElement("div");
  wrap.style.cssText = "position:absolute;left:0;top:0";
  host.append(wrap);
  try {
    if (el.classList.contains("fx-orb")) {
      const s = parseFloat(el.style.width), box = document.createElement("div"), c = el.cloneNode(true);
      box.setAttribute("style", vars + `;width:${s}px;height:${s}px`);
      c.style.cssText += ";position:static;display:block;transform:none;border-radius:50%";
      box.append(c); wrap.append(box);
      const img = await htmlToImage.toCanvas(box, opts(s, s, { backgroundColor: "transparent" }));
      return { kind: "orb", img, s, cx: parseFloat(el.style.left) / 100 * W, cy: parseFloat(el.style.top) / 100 * H, dur: orbIndex ? 9 : 7, rev: !!orbIndex };
    }
    const sv = el.ownerSVGElement, c = sv.cloneNode(false), box = document.createElement("div");
    const w = W + 2 * PAD, h = H + 2 * PAD;
    c.removeAttribute("class");
    c.setAttribute("viewBox", `${-PAD} ${-PAD} ${w} ${h}`);
    c.setAttribute("width", w); c.setAttribute("height", h);
    c.style.cssText = `display:block;width:${w}px;height:${h}px;overflow:visible`;
    c.append(el.cloneNode(true));
    box.setAttribute("style", vars + `;width:${w}px;height:${h}px`);
    box.append(c); wrap.append(box);
    const img = crop(await htmlToImage.toCanvas(box, opts(w, h, { backgroundColor: "transparent" })));
    const cl = el.classList, org = (el.style.transformOrigin || "").match(/[-\d.]+/g)?.map(Number);
    if (cl.contains("fx-rise")) return { img, kind: "ty", from: 40, to: -80, dur: 6 };
    if (cl.contains("fx-sway")) return { img, kind: "ty", from: -30, to: 30, dur: 5 };
    if (cl.contains("drift")) return { img, kind: "ty", from: -30, to: 30, dur: 6 };
    if (cl.contains("fx-rays")) return { img, kind: "rot", from: -4, to: 5, dur: 12, origin: org || [W, 0] };
    if (cl.contains("spin")) return { img, kind: "spin", dur: cl.contains("slow") ? 90 : 40, origin: org || [W / 2, H / 2] };
    if (cl.contains("pulse")) { const bb = el.getBBox(); return { img, kind: "scale", from: .94, to: 1.06, dur: 3, origin: [bb.x + bb.width / 2, bb.y + bb.height / 2] }; }
    return { img, kind: "still" };
  } finally { wrap.remove(); }
}

function drawMover(ctx, m, t) {
  if (!m?.img) return;
  ctx.save();
  if (m.kind === "orb") {
    const e = wave(t, m.dur, m.rev), k = 1 + .15 * e, x = m.cx + .06 * m.s * e, y = m.cy - .06 * m.s * e;
    ctx.drawImage(m.img, x - m.s * k / 2, y - m.s * k / 2, m.s * k, m.s * k);
  } else {
    const [ox, oy] = m.origin || [0, 0], v = m.from + (m.to - m.from) * wave(t, m.dur);
    ctx.translate(ox, oy);
    if (m.kind === "ty") ctx.translate(0, v);
    else if (m.kind === "rot") ctx.rotate(v * Math.PI / 180);
    else if (m.kind === "spin") ctx.rotate(t / m.dur * Math.PI * 2);
    else if (m.kind === "scale") ctx.scale(v, v);
    ctx.translate(-ox, -oy);
    ctx.drawImage(m.img, m.img.x - PAD, m.img.y - PAD);
  }
  ctx.restore();
}

let warmed = false;
async function renderLayers(host, html, animate = true) {
  host.innerHTML = html;
  const node = host.firstElementChild;
  await document.fonts.ready;
  // Safari (and every iPhone browser) can leave fonts or photos out of the first render: render once to warm up.
  // Fonts stay loaded after that, so only the first card and cards with a photo need it.
  if (/Apple/.test(navigator.vendor) && (!warmed || node.querySelector("img"))) {
    await htmlToImage.toCanvas(node, opts()).then(c => (c.width = c.height = 0)).catch(() => {});
    warmed = true;
  }
  const movers = animate ? [...node.querySelectorAll(MOVERS)] : [];
  let base = null, mid = null;
  const mv = [], mvShape = [];
  const clear = opts(W, H, { backgroundColor: "transparent" });
  if (movers.length) {
    // Paint order, as in the card: background, moving light and texture, the still texture with grain,
    // moving shapes, then the still content on top.
    // the background alone, from an empty box with the card's colours (much cheaper than the whole card)
    const bx = document.createElement("div");
    bx.setAttribute("style", (node.getAttribute("style") || "") + `;width:${W}px;height:${H}px;background:var(--bg)`);
    host.append(bx);
    base = await htmlToImage.toCanvas(bx, opts());
    bx.remove();
    let orbs = 0;
    for (const el of movers) (el.closest(".yc-shapes") ? mvShape : mv).push(await renderMover(host, node, el, el.classList.contains("fx-orb") ? orbs++ : 0));
    // take them out of the card (hiding SVG parts with CSS does not stop html-to-image from painting them)
    movers.forEach(el => el.remove());
    if (mvShape.length) {
      node.classList.add("layer-fxonly");
      mid = await htmlToImage.toCanvas(node, clear);
      node.classList.remove("layer-fxonly");
      node.classList.add("layer-nofx");
    }
    node.classList.add("layer-top");
  }
  node.classList.add("layer-bg");
  const bg = await htmlToImage.toCanvas(node, movers.length ? clear : opts());
  node.classList.remove("layer-bg", "layer-top", "layer-nofx");
  const steps = Math.max(0, ...[...node.querySelectorAll("[data-a]")].map(e => +e.dataset.a));
  const fg = [];
  for (let s = 1; s <= steps; s++) {
    node.className = node.className.replace(/\s*(layer-fg|s\d)/g, "") + ` layer-fg s${s}`;
    fg.push(crop(await htmlToImage.toCanvas(node, opts(W, H, { backgroundColor: "transparent" }))));
  }
  host.innerHTML = "";
  return { base, mv, mid, mvShape, bg, fg };
}
const freeLayers = L => [L?.base, L?.mid, L?.bg, L?.frame, ...(L?.fg || []), ...[...(L?.mv || []), ...(L?.mvShape || [])].map(m => m?.img)].forEach(c => c && (c.width = c.height = 0));

// Keep only the painted part of a transparent layer. Ten cards of full-size layers would need
// ~400 MB of canvas memory, which is more than iPhone Safari allows.
function crop(cv) {
  const w = cv.width, h = cv.height, a = cv.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w * 4;
    for (let x = 0; x < w; x++) if (a[row + x * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  }
  if (x1 < 0) { cv.width = cv.height = 0; return null; }
  const out = document.createElement("canvas"); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext("2d").drawImage(cv, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  out.x = x0; out.y = y0;
  cv.width = cv.height = 0;
  return out;
}

// The moving background is slow, so it is re-composed 10 times a second rather than every frame.
// That keeps the per-frame cost close to a still background, which matters on phones.
const BG_FPS = 10;
function still(L, t) {
  const slot = Math.floor(t * BG_FPS);
  if (L.slot === slot) return L.frame;
  if (!L.frame) { L.frame = document.createElement("canvas"); L.frame.width = W; L.frame.height = H; }
  const c = L.frame.getContext("2d"), tt = slot / BG_FPS;
  c.clearRect(0, 0, W, H);
  c.drawImage(L.base, 0, 0);
  L.mv.forEach(m => drawMover(c, m, tt));
  if (L.mid) c.drawImage(L.mid, 0, 0);
  L.mvShape.forEach(m => drawMover(c, m, tt));
  c.drawImage(L.bg, 0, 0);
  L.slot = slot;
  return L.frame;
}

function drawCard(ctx, L, t) {
  const z = 1.14 - .14 * easeOut(Math.min(1, t / 1.3)) + .025 * Math.min(1, t / DUR);
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2);
  ctx.drawImage(L.base ? still(L, t) : L.bg, 0, 0);
  ctx.restore();
  L.fg.forEach((img, k) => {
    const tk = t - (.3 + .5 * k);
    if (tk <= 0) return;
    const p = easeOut(Math.min(1, tk / .75));
    ctx.save();
    ctx.globalAlpha = p;
    ctx.translate(0, (1 - p) * 90);
    if (img) ctx.drawImage(img, img.x, img.y);
    ctx.restore();
  });
}

function drawFrame(ctx, layers, t) {
  const n = layers.length, idx = Math.min(n - 1, Math.floor(t / DUR)), lt = t - idx * DUR;
  if (idx > 0 && lt < TR) {
    drawCard(ctx, layers[idx - 1], DUR + lt);
    const p = easeInOut(lt / TR);
    ctx.save(); ctx.beginPath(); ctx.arc(W / 2, H * .85, Math.max(0.01, p * 2300), 0, Math.PI * 2); ctx.clip();
    drawCard(ctx, layers[idx], lt);
    ctx.restore();
  } else drawCard(ctx, layers[idx], lt);
  // story bars (only when there is more than one card)
  if (n < 2) return;
  const gap = 8, bw = (W - 80 - gap * (n - 1)) / n;
  for (let j = 0; j < n; j++) {
    const x = 40 + j * (bw + gap), f = j < idx ? 1 : j > idx ? 0 : Math.min(1, lt / DUR);
    ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(x, 34, bw, 6);
    ctx.fillStyle = "#fff"; ctx.fillRect(x, 34, bw * f, 6);
  }
}

/* ---------- backing track (see MUSIC in config.js) ---------- */
let trackData = null;
// Renders `seconds` of the track starting at `start`, looping if needed, with a short fade in and out.
export async function makeMusic(seconds, start = 0, sampleRate = 48000, src = MUSIC.src) {
  trackData ??= fetch(src).then(r => { if (!r.ok) throw new Error("MUSIC"); return r.arrayBuffer(); }).catch(e => { trackData = null; throw e; });
  const ac = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  const buf = await ac.decodeAudioData((await trackData).slice(0));
  const node = ac.createBufferSource(), g = ac.createGain();
  node.buffer = buf; node.loop = true;
  const fade = Math.min(1.8, seconds / 3);
  g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(.9, .08);
  g.gain.setValueAtTime(.9, seconds - fade); g.gain.linearRampToValueAtTime(0, seconds);
  node.connect(g).connect(ac.destination);
  node.start(0, Math.max(0, Math.min(start, buf.duration - 1)));
  return ac.startRendering();
}

function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

// Every H.264 profile the browser says it can do, first with the GPU, then in software.
// Some GPU drivers accept a config and only fail on the first frame, so each one is also tried on a few frames.
const VCODECS = ["avc1.640028", "avc1.4d0028", "avc1.42002a", "avc1.420034"];
export async function videoConfigs() {
  const out = [];
  for (const hardwareAcceleration of ["no-preference", "prefer-software"]) {
    let n = 0;
    for (const codec of VCODECS) {
      const cfg = { codec, width: W, height: H, bitrate: 8_000_000, framerate: FPS, hardwareAcceleration };
      try { if ((await VideoEncoder.isConfigSupported(cfg)).supported && n++ < 2) out.push(cfg); } catch { /* next */ }
    }
  }
  return out;
}
const cfgName = c => c.codec + (c.hardwareAcceleration === "prefer-software" ? "/sw" : "/hw");
export async function probe(cfg, canvas) {
  let err = null, got = 0;
  const ve = new VideoEncoder({ output: () => got++, error: e => (err = e) });
  try {
    ve.configure(cfg);
    for (let i = 0; i < 3; i++) {
      const vf = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
      try { ve.encode(vf, { keyFrame: i === 0 }); } finally { vf.close(); }
    }
    await ve.flush();
  } catch (e) {
    // the real reason arrives through `error` a moment later; encode() itself only says "closed codec"
    await new Promise(r => setTimeout(r, 30));
    err ??= e;
  }
  try { ve.close(); } catch { /* already closed */ }
  return err ? errText(err) : got ? null : "no output";
}
const errText = e => String(e?.message || e || "error").replace(/\s+/g, " ");

async function pickAudioCodec() {
  if (typeof AudioEncoder === "undefined") return null;
  for (const [codec, mux] of [["mp4a.40.2", "aac"], ["opus", "opus"]]) {
    const cfg = { codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 };
    try { if ((await AudioEncoder.isConfigSupported(cfg)).supported) return { cfg, mux }; } catch { /* next */ }
  }
  return null;
}

const cancelled = () => Object.assign(new Error("CANCELLED"), { code: "CANCELLED" });

export async function makeVideo({ cards, host, music = true, musicStart = 0, name = "recap", onProgress = () => {}, signal, autoDownload = true }) {
  warmed = false;
  const layers = new Array(cards.length).fill(null);
  try {
    return await encode({ cards, host, music, musicStart, name, onProgress, signal, autoDownload, layers });
  } finally {
    layers.forEach(l => l && freeLayers(l));
  }
}

async function encode({ cards, host, music, musicStart, name, onProgress, signal, autoDownload, layers }) {
  const stop = () => { if (signal?.aborted) throw cancelled(); };
  const total = cards.length * DUR + TAIL, frames = Math.round(total * FPS);
  // Decode the music first, so the full decoded track is freed before the card layers take memory.
  const audio = music ? await makeMusic(total, musicStart).catch(() => null) : null;
  stop();
  const canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#222"; ctx.fillRect(0, 0, W, H);
  const tried = [];
  if (typeof VideoEncoder !== "undefined") {
    // Music is encoded once, up front: if the audio encoder fails, the video is still made, only silent.
    const sound = audio ? await encodeAudio(audio).catch(e => { tried.push("audio:" + errText(e).slice(0, 60)); return null; }) : null;
    let runs = 0;
    for (const cfg of await videoConfigs()) {
      stop();
      const bad = await probe(cfg, canvas);
      if (bad) { tried.push(cfgName(cfg) + ":" + bad.slice(0, 60)); continue; }
      try {
        const blob = await webcodecs({ cfg, sound, cards, host, layers, ctx, canvas, frames, signal, onProgress });
        if (autoDownload) download(blob, name + ".mp4");
        return { blob, name: name + ".mp4", noMusic: music && !sound, enc: "webcodecs", codec: cfgName(cfg), retries: tried.length };
      } catch (e) {
        if (e?.code === "CANCELLED") throw e;
        console.warn("video encoder failed, trying the next one", cfgName(cfg), e);
        tried.push(cfgName(cfg) + ":" + errText(e).slice(0, 80));
        layers.forEach((l, i) => { if (l) { freeLayers(l); layers[i] = null; } });
        // a full run that broke halfway takes long: after two, use the recorder below
        if (++runs >= 2) break;
      }
    }
  }
  try {
    const out = await record({ cards, host, layers, ctx, canvas, total, audio, signal, onProgress });
    if (autoDownload) download(out.blob, name + out.ext);
    return { blob: out.blob, name: name + out.ext, noMusic: music && !audio, enc: "mediarecorder", codec: out.type || "default", retries: tried.length };
  } catch (e) {
    if (e?.code === "CANCELLED") throw e;
    if (tried.length) {
      // "codec:reason" entries, shortened: which codecs were tried, then each distinct reason once
      const names = tried.map(t => t.split(":")[0]), why = [...new Set(tried.map(t => t.slice(t.indexOf(":") + 1)))];
      e = Object.assign(new Error(`${errText(e)} | ${why.join(" ; ")} | tried ${names.join(",")}`), { tried });
    }
    throw e;
  }
}

export async function encodeAudio(audio) {
  const acodec = await pickAudioCodec();
  if (!acodec) return null;
  const chunks = []; let err = null;
  const ae = new AudioEncoder({ output: (c, m) => chunks.push([c, m]), error: e => (err = e) });
  ae.configure(acodec.cfg);
  const L = audio.getChannelData(0), R = audio.getChannelData(1), CH = 4800;
  for (let i = 0; i < L.length && !err; i += CH) {
    const n = Math.min(CH, L.length - i), buf = new Float32Array(n * 2);
    buf.set(L.subarray(i, i + n), 0); buf.set(R.subarray(i, i + n), n);
    const ad = new AudioData({ format: "f32-planar", sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i * 1e6 / 48000), data: buf });
    try { ae.encode(ad); } finally { ad.close(); }
  }
  await ae.flush().catch(e => (err ??= e)); try { ae.close(); } catch { /* closed */ }
  if (err) throw err;
  return chunks.length ? { mux: acodec.mux, chunks } : null;
}

async function webcodecs({ cfg, sound, cards, host, layers, ctx, canvas, frames, signal, onProgress }) {
  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: "avc", width: W, height: H, frameRate: FPS },
    ...(sound ? { audio: { codec: sound.mux, numberOfChannels: 2, sampleRate: 48000 } } : {}),
    fastStart: "in-memory", firstTimestampBehavior: "offset",
  });
  let err = null;
  const ve = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: e => (err = e) });
  // the encoder reports its real problem through `error`, a moment after encode() starts refusing frames
  const fail = async e => { await new Promise(r => setTimeout(r, 30)); try { ve.close(); } catch { /* closed */ } throw err || e; };
  try { ve.configure(cfg); } catch (e) { await fail(e); }
  // Cards are rendered just before they appear and freed once they are gone, so only two are in memory.
  onProgress(.02);
  for (let f = 0; f < frames; f++) {
    if (err || ve.state === "closed") await fail(new Error("encoder closed"));
    if (signal?.aborted) { try { ve.close(); } catch { /* closed */ } throw cancelled(); }
    const idx = Math.min(cards.length - 1, Math.floor(f / FPS / DUR));
    if (!layers[idx]) {
      layers[idx] = await renderLayers(host, cards[idx].html, true);
      if (idx >= 2 && layers[idx - 2]) { freeLayers(layers[idx - 2]); layers[idx - 2] = null; }
    }
    drawFrame(ctx, layers, f / FPS);
    const vf = new VideoFrame(canvas, { timestamp: Math.round(f * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
    try { ve.encode(vf, { keyFrame: f % (FPS * 2) === 0 }); } catch (e) { vf.close(); await fail(e); }
    vf.close();
    while (ve.encodeQueueSize > 8 && !err) await new Promise(r => setTimeout(r, 4));
    if (f % 15 === 0) { onProgress(.02 + .93 * f / frames); await new Promise(r => setTimeout(r)); }
  }
  try { await ve.flush(); } catch (e) { await fail(e); }
  if (err) await fail(err);
  ve.close();
  sound?.chunks.forEach(([c, m]) => muxer.addAudioChunk(c, m));
  muxer.finalize();
  onProgress(1);
  return new Blob([muxer.target.buffer], { type: "video/mp4" });
}

async function record({ cards, host, layers, ctx, canvas, total, audio, signal, onProgress }) {
  const stop = () => { if (signal?.aborted) throw cancelled(); };
  // Fallback: record the canvas in real time. Every card has to be ready up front, so the
  // backgrounds stay still here to keep memory low.
  layers.forEach((l, i) => { if (l) { freeLayers(l); layers[i] = null; } });
  if (typeof MediaRecorder === "undefined" || !canvas.captureStream) throw new Error("NO_VIDEO");
  for (let i = 0; i < cards.length; i++) {
    stop();
    layers[i] = await renderLayers(host, cards[i].html, false);
    onProgress(.35 * (i + 1) / cards.length);
  }
  const stream = canvas.captureStream(FPS);
  let actx = null;
  if (audio) {
    actx = new AudioContext({ sampleRate: 48000 });
    const src = actx.createBufferSource(), dest = actx.createMediaStreamDestination();
    src.buffer = audio; src.connect(dest); src.start();
    dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
  }
  const type = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find(t => MediaRecorder.isTypeSupported(t)) || "";
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8_000_000 });
  const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const done = new Promise(r => (rec.onstop = r));
  rec.start(500);
  const t0 = performance.now();
  let aborted = false;
  await new Promise(resolve => {
    const tick = () => {
      if (signal?.aborted) { aborted = true; return resolve(); }
      const t = (performance.now() - t0) / 1000;
      drawFrame(ctx, layers, Math.min(t, total));
      onProgress(.35 + .6 * Math.min(1, t / total));
      if (t < total) requestAnimationFrame(tick); else resolve();
    };
    tick();
  });
  rec.stop(); await done; actx?.close();
  stream.getTracks().forEach(t => t.stop());
  if (aborted) throw cancelled();
  onProgress(1);
  if (!chunks.length) throw new Error("recorder made no data (" + (type || "default") + ")");
  return { blob: new Blob(chunks, { type: type || "video/webm" }), ext: type.includes("mp4") ? ".mp4" : ".webm", type };
}
