// Turns the recap cards into a 9:16 MP4 with an optional backing track.
// Each card is rendered once as a background layer plus one transparent layer per animation step,
// then the layers are animated on a canvas and encoded with WebCodecs (MediaRecorder as a fallback).
import { Muxer, ArrayBufferTarget } from "./vendor/mp4-muxer.mjs";
import { MUSIC, CARD_SEC, TAIL_SEC } from "./config.js";

const W = 1080, H = 1920, FPS = 30, DUR = CARD_SEC, TR = 0.65, TAIL = TAIL_SEC;
const easeOut = p => 1 - Math.pow(1 - p, 3);
const easeInOut = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

async function renderLayers(host, html) {
  host.innerHTML = html;
  const node = host.firstElementChild;
  await document.fonts.ready;
  const opts = { width: W, height: H, pixelRatio: 1, cacheBust: false };
  node.classList.add("layer-bg");
  // Safari (and every iPhone browser) can leave fonts or photos out of the first render: render once to warm up.
  if (/Apple/.test(navigator.vendor)) await htmlToImage.toCanvas(node, opts).then(c => (c.width = c.height = 0)).catch(() => {});
  const bg = await htmlToImage.toCanvas(node, opts);
  node.classList.remove("layer-bg");
  const steps = Math.max(0, ...[...node.querySelectorAll("[data-a]")].map(e => +e.dataset.a));
  const fg = [];
  for (let s = 1; s <= steps; s++) {
    node.className = node.className.replace(/\s*(layer-fg|s\d)/g, "") + ` layer-fg s${s}`;
    fg.push(crop(await htmlToImage.toCanvas(node, { ...opts, backgroundColor: "transparent" })));
  }
  host.innerHTML = "";
  return { bg, fg };
}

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

function drawCard(ctx, L, t) {
  const z = 1.14 - .14 * easeOut(Math.min(1, t / 1.3)) + .025 * Math.min(1, t / DUR);
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2);
  ctx.drawImage(L.bg, 0, 0);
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
export async function makeMusic(seconds, start = 0, sampleRate = 48000) {
  trackData ??= fetch(MUSIC.src).then(r => { if (!r.ok) throw new Error("MUSIC"); return r.arrayBuffer(); }).catch(e => { trackData = null; throw e; });
  const ac = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  const buf = await ac.decodeAudioData((await trackData).slice(0));
  const src = ac.createBufferSource(), g = ac.createGain();
  src.buffer = buf; src.loop = true;
  const fade = Math.min(1.8, seconds / 3);
  g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(.9, .08);
  g.gain.setValueAtTime(.9, seconds - fade); g.gain.linearRampToValueAtTime(0, seconds);
  src.connect(g).connect(ac.destination);
  src.start(0, Math.max(0, Math.min(start, buf.duration - 1)));
  return ac.startRendering();
}

function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

async function pickVideoCodec() {
  for (const codec of ["avc1.640028", "avc1.4d0028", "avc1.42002a", "avc1.420034"]) {
    const cfg = { codec, width: W, height: H, bitrate: 8_000_000, framerate: FPS };
    try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) return cfg; } catch { /* next */ }
  }
  return null;
}
async function pickAudioCodec() {
  if (typeof AudioEncoder === "undefined") return null;
  for (const [codec, mux] of [["mp4a.40.2", "aac"], ["opus", "opus"]]) {
    const cfg = { codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 };
    try { if ((await AudioEncoder.isConfigSupported(cfg)).supported) return { cfg, mux }; } catch { /* next */ }
  }
  return null;
}

export async function makeVideo({ cards, host, music = true, musicStart = 0, name = "recap", onProgress = () => {} }) {
  const total = cards.length * DUR + TAIL, frames = Math.round(total * FPS);
  // Decode the music first, so the full decoded track is freed before the card layers take memory.
  const audio = music ? await makeMusic(total, musicStart).catch(() => null) : null;
  const layers = [];
  for (let i = 0; i < cards.length; i++) {
    layers.push(await renderLayers(host, cards[i].html));
    onProgress(.35 * (i + 1) / cards.length);
  }
  const canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");

  const vcfg = typeof VideoEncoder !== "undefined" ? await pickVideoCodec() : null;
  if (vcfg) {
    const acodec = audio ? await pickAudioCodec() : null;
    const muxer = new Muxer({
      target: new ArrayBufferTarget(),
      video: { codec: "avc", width: W, height: H, frameRate: FPS },
      ...(acodec ? { audio: { codec: acodec.mux, numberOfChannels: 2, sampleRate: 48000 } } : {}),
      fastStart: "in-memory", firstTimestampBehavior: "offset",
    });
    let err = null;
    const ve = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: e => (err = e) });
    ve.configure(vcfg);
    for (let f = 0; f < frames; f++) {
      if (err) throw err;
      drawFrame(ctx, layers, f / FPS);
      const vf = new VideoFrame(canvas, { timestamp: Math.round(f * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
      ve.encode(vf, { keyFrame: f % (FPS * 2) === 0 });
      vf.close();
      while (ve.encodeQueueSize > 8) await new Promise(r => setTimeout(r, 4));
      if (f % 15 === 0) { onProgress(.35 + .6 * f / frames); await new Promise(r => setTimeout(r)); }
    }
    await ve.flush(); ve.close();
    if (acodec) {
      const ae = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: e => (err = e) });
      ae.configure(acodec.cfg);
      const L = audio.getChannelData(0), R = audio.getChannelData(1), CH = 4800;
      for (let i = 0; i < L.length; i += CH) {
        const n = Math.min(CH, L.length - i), buf = new Float32Array(n * 2);
        buf.set(L.subarray(i, i + n), 0); buf.set(R.subarray(i, i + n), n);
        const ad = new AudioData({ format: "f32-planar", sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i * 1e6 / 48000), data: buf });
        ae.encode(ad); ad.close();
      }
      await ae.flush(); ae.close();
    }
    if (err) throw err;
    muxer.finalize();
    onProgress(1);
    const blob = new Blob([muxer.target.buffer], { type: "video/mp4" });
    download(blob, name + ".mp4");
    return { blob, name: name + ".mp4", noMusic: music && (!audio || !acodec) };
  }

  // Fallback: record the canvas in real time.
  if (typeof MediaRecorder === "undefined" || !canvas.captureStream) throw new Error("NO_VIDEO");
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
  await new Promise(resolve => {
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      drawFrame(ctx, layers, Math.min(t, total));
      onProgress(.35 + .6 * Math.min(1, t / total));
      if (t < total) requestAnimationFrame(tick); else resolve();
    };
    tick();
  });
  rec.stop(); await done; actx?.close();
  onProgress(1);
  const blob = new Blob(chunks, { type: type || "video/webm" }), file = name + (type.includes("mp4") ? ".mp4" : ".webm");
  download(blob, file);
  return { blob, name: file, noMusic: music && !audio };
}
