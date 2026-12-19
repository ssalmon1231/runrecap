// Canvas -> MP4 (WebCodecs), or a real-time recording when the browser has no working encoder.
// Codec probing, the music mix and audio encoding are shared with the year-recap export in /video.js.
import { Muxer, ArrayBufferTarget } from "../../vendor/mp4-muxer.mjs";
import { encodeAudio, makeMusic, probe, videoConfigs } from "../../video.js";
import { MUSIC } from "../../config.js";

export const MUSIC_URL = "../" + MUSIC.src; // the app lives in /app/, the music next to it
const FPS = 30;

export interface EncodeJob {
  width: number; height: number; seconds: number;
  draw: (ctx: CanvasRenderingContext2D, t: number) => void;
  music: boolean; musicStart: number;
  onProgress?: (p: number) => void; signal?: AbortSignal;
}
export interface Encoded { blob: Blob; ext: "mp4" | "webm"; silent: boolean } // silent: music was wanted but could not be added

class Cancelled extends Error { name = "AbortError"; }
const tick = (ms = 0) => new Promise(r => setTimeout(r, ms));

export async function encodeCanvas(job: EncodeJob): Promise<Encoded> {
  const stop = () => { if (job.signal?.aborted) throw new Cancelled(); };
  const audio = job.music ? await makeMusic(job.seconds, job.musicStart, 48000, MUSIC_URL).catch(() => null) : null;
  stop();
  const canvas = document.createElement("canvas"); canvas.width = job.width; canvas.height = job.height;
  const ctx = canvas.getContext("2d")!;
  job.draw(ctx, 0);
  if (typeof VideoEncoder !== "undefined") {
    const sound = audio ? await encodeAudio(audio).catch(() => null) : null;
    for (const cfg of await videoConfigs()) {
      stop();
      if (await probe(cfg, canvas)) continue;
      try { return { blob: await run(cfg as VideoEncoderConfig, sound as Sound | null, job, canvas, ctx), ext: "mp4", silent: job.music && !sound }; }
      catch (e) { if (e instanceof Cancelled) throw e; console.warn("encoder failed, trying the next one", e); }
    }
  }
  stop();
  return record(job, canvas, ctx, audio);
}

interface Sound { mux: "aac" | "opus"; chunks: [EncodedAudioChunk, EncodedAudioChunkMetadata][] }

async function run(cfg: VideoEncoderConfig, sound: Sound | null, job: EncodeJob, canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): Promise<Blob> {
  const muxer = new Muxer({
    target: new ArrayBufferTarget(), video: { codec: "avc", width: job.width, height: job.height, frameRate: FPS },
    ...(sound ? { audio: { codec: sound.mux, numberOfChannels: 2, sampleRate: 48000 } } : {}),
    fastStart: "in-memory", firstTimestampBehavior: "offset",
  });
  let err: unknown = null;
  const ve = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: e => (err = e) });
  try {
    ve.configure(cfg);
    const frames = Math.round(job.seconds * FPS);
    for (let f = 0; f < frames; f++) {
      if (job.signal?.aborted) throw new Cancelled();
      if (err) throw err;
      job.draw(ctx, f / FPS);
      const vf = new VideoFrame(canvas, { timestamp: Math.round((f * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
      try { ve.encode(vf, { keyFrame: f % (FPS * 2) === 0 }); } finally { vf.close(); }
      while (ve.encodeQueueSize > 8 && !err) await tick(4);
      if (f % 10 === 0) { job.onProgress?.((0.97 * f) / frames); await tick(); }
    }
    await ve.flush();
    if (err) throw err;
  } catch (e) { await tick(30); throw e instanceof Cancelled ? e : err || e; }
  finally { if (ve.state !== "closed") ve.close(); }
  sound?.chunks.forEach(([c, m]) => muxer.addAudioChunk(c, m));
  muxer.finalize();
  job.onProgress?.(1);
  return new Blob([muxer.target.buffer], { type: "video/mp4" });
}

async function record(job: EncodeJob, canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, audio: AudioBuffer | null): Promise<Encoded> {
  if (typeof MediaRecorder === "undefined" || !canvas.captureStream) throw new Error("NO_VIDEO");
  const stream = canvas.captureStream(FPS); let actx: AudioContext | null = null;
  const type = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find(t => MediaRecorder.isTypeSupported(t)) || "";
  try {
    if (audio) {
      actx = new AudioContext({ sampleRate: 48000 });
      const src = actx.createBufferSource(), dest = actx.createMediaStreamDestination();
      src.buffer = audio; src.connect(dest); src.start();
      dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
    }
    const rec = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), videoBitsPerSecond: 8_000_000 });
    const chunks: Blob[] = []; rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise(r => (rec.onstop = r));
    rec.start(500);
    const t0 = performance.now();
    for (let t = 0; t < job.seconds && !job.signal?.aborted; t = (performance.now() - t0) / 1000) {
      job.draw(ctx, t); job.onProgress?.(0.97 * (t / job.seconds));
      await new Promise(r => requestAnimationFrame(r));
    }
    rec.stop(); await done;
    if (job.signal?.aborted) throw new Cancelled();
    if (!chunks.length) throw new Error("NO_VIDEO");
    job.onProgress?.(1);
    return { blob: new Blob(chunks, { type: type || "video/webm" }), ext: type.includes("mp4") ? "mp4" : "webm", silent: job.music && !audio };
  } finally { stream.getTracks().forEach(t => t.stop()); void actx?.close(); }
}
