// Zero-dependency 1080x1920 @ 30fps deterministic HTML-to-MP4 renderer via Headless Chrome CDP + FFmpeg.
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".mp3": "audio/mpeg",
};

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error("Could not find Chrome or Edge binary. Set CHROME_PATH environment variable.");
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
    srv.on("error", reject);
  });
}

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = decodeURIComponent((req.url || "/").split("?")[0]);
      const rel = cleanUrl.replace(/^\/+/, "");
      const filePath = path.resolve(rootDir, rel || "index.html");
      if (!filePath.toLowerCase().startsWith(rootDir.toLowerCase())) {
        res.writeHead(403); res.end("Forbidden"); return;
      }
      fs.readFile(filePath, (err, buf) => {
        if (err) {
          res.writeHead(404); res.end("Not found: " + cleanUrl); return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
          "Content-Type": MIME[ext] || "application/octet-stream",
          "Cache-Control": "no-cache",
        });
        res.end(buf);
      });
    });
    server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port }));
    server.on("error", reject);
  });
}

async function waitForCDP(port, timeoutMs = 12000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const list = await fetch(`http://127.0.0.1:${port}/json/list`).then(r => r.json());
      const page = list.find(x => x.type === "page" && x.webSocketDebuggerUrl);
      if (page) return page;
    } catch { /* retry */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error("Timed out waiting for Chrome DevTools Protocol.");
}

async function main() {
  const args = process.argv.slice(2);
  const getArg = (flag, def = "") => {
    const i = args.indexOf(flag);
    return i >= 0 && args[i + 1] ? args[i + 1] : def;
  };

  const timelinePath = path.resolve(getArg("--timeline"));
  const audioPath = path.resolve(getArg("--audio"));
  const outPath = path.resolve(getArg("--out"));
  const coverPath = getArg("--cover") ? path.resolve(getArg("--cover")) : "";
  const stageRel = getArg("--stage", "tools/tiktok_stage.html").replace(/^\/+/, "");
  const fps = Number(getArg("--fps", "30"));

  const timeline = JSON.parse(fs.readFileSync(timelinePath, "utf8"));
  const duration = timeline.totalDuration;
  const totalFrames = Math.ceil(duration * fps);
  const coverFrame = Math.min(totalFrames - 1, Math.max(0, Math.round((timeline.coverTime || 1.5) * fps)));

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  if (coverPath) fs.mkdirSync(path.dirname(coverPath), { recursive: true });

  const { server, port: httpPort } = await startStaticServer(ROOT);
  const cdpPort = await getFreePort();
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), "runrecap-cdp-"));
  const browserBin = findBrowser();

  const stageUrl = `http://127.0.0.1:${httpPort}/${stageRel}`;
  const chrome = spawn(browserBin, [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
    "--hide-scrollbars",
    "--mute-audio",
    "--force-device-scale-factor=1",
    "--window-size=1080,1920",
    `--user-data-dir=${profileDir}`,
    `--remote-debugging-port=${cdpPort}`,
    stageUrl,
  ], { stdio: "ignore" });

  let ws = null;
  try {
    const page = await waitForCDP(cdpPort);
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      ws.addEventListener("open", res);
      ws.addEventListener("error", rej);
    });

    let msgId = 0;
    const pending = new Map();
    ws.addEventListener("message", ev => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) {
        const { resolve, reject } = pending.get(m.id);
        pending.delete(m.id);
        if (m.error) reject(new Error(JSON.stringify(m.error)));
        else resolve(m.result);
      }
    });
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++msgId;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Emulation.setDeviceMetricsOverride", {
      width: 1080,
      height: 1920,
      deviceScaleFactor: 1,
      mobile: false,
    });

    // Wait for ES modules + fonts in tiktok_stage.html to signal __STAGE_READY__
    const readyDeadline = Date.now() + 15000;
    let isReady = false;
    while (Date.now() < readyDeadline) {
      const r = await send("Runtime.evaluate", {
        expression: "Boolean(window.__STAGE_READY__)",
        returnByValue: true,
      });
      if (r?.result?.value === true) { isReady = true; break; }
      await new Promise(res => setTimeout(res, 100));
    }
    if (!isReady) throw new Error("tiktok_stage.html did not become ready in time.");

    await send("Runtime.evaluate", {
      expression: `window.initTimeline(${JSON.stringify(timeline)})`,
      returnByValue: true,
    });

    // Spawn FFmpeg H.264 + AAC encoder reading MJPEG frames from stdin
    const ffArgs = [
      "-y",
      "-f", "image2pipe",
      "-vcodec", "mjpeg",
      "-framerate", String(fps),
      "-i", "-",
      "-i", audioPath,
      "-c:v", "libx264",
      "-preset", "medium",
      "-crf", "17",
      "-profile:v", "high",
      "-level", "4.1",
      "-pix_fmt", "yuv420p",
      "-colorspace", "bt709",
      "-color_primaries", "bt709",
      "-color_trc", "bt709",
      "-c:a", "aac",
      "-b:a", "192k",
      "-ar", "48000",
      "-shortest",
      "-movflags", "+faststart",
      outPath,
    ];
    const ffmpeg = spawn("ffmpeg", ffArgs, { stdio: ["pipe", "ignore", "pipe"] });
    let ffErr = "";
    ffmpeg.stderr.on("data", chunk => { ffErr += chunk.toString(); });
    const ffDone = new Promise((resolve, reject) => {
      ffmpeg.on("close", code => code === 0 ? resolve() : reject(new Error(`FFmpeg exited ${code}:\n${ffErr.slice(-1200)}`)));
    });

    const tStart = Date.now();
    for (let f = 0; f < totalFrames; f++) {
      const t = f / fps;
      await send("Runtime.evaluate", {
        expression: `new Promise(r => { window.seekTo(${t.toFixed(5)}); requestAnimationFrame(() => r(true)); })`,
        awaitPromise: true,
        returnByValue: true,
      });

      const shot = await send("Page.captureScreenshot", {
        format: "jpeg",
        quality: 95,
        optimizeForSpeed: true,
      });
      const buf = Buffer.from(shot.data, "base64");

      if (coverPath && f === coverFrame) {
        fs.writeFileSync(coverPath, buf);
      }

      if (!ffmpeg.stdin.write(buf)) {
        await new Promise(r => ffmpeg.stdin.once("drain", r));
      }

      if (f % 30 === 0 || f === totalFrames - 1) {
        const pct = ((f + 1) / totalFrames * 100).toFixed(1);
        const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
        process.stdout.write(`\r[render] Frame ${f + 1}/${totalFrames} (${pct}%) · ${elapsed}s`);
      }
    }
    process.stdout.write("\n");
    ffmpeg.stdin.end();
    await ffDone;
  } finally {
    try { ws?.close(); } catch {}
    try { chrome.kill(); } catch {}
    server.close();
    setTimeout(() => {
      try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch {}
    }, 800);
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
