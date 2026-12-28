import { useEffect, useRef, useState } from "react";
import { toast, useApp } from "../lib/store";
import { canShare, download, shareFile } from "../lib/share";
import { loadFonts } from "../studio/draw";
import { SECONDS, VH, VW } from "../studio/route-video";
import { STUDIO } from "../studio/text";
import { MUSIC } from "../../config.js";
import { MUSIC_URL } from "../lib/platform";
import { fmt } from "../i18n";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// Music choice, rendering with progress, then share / download. `version` changes with every visual edit.
export function VideoPanel({ name, music, musicStart, onMusic, prepare, version, seconds = SECONDS }: {
  name: string; music: boolean; musicStart: number; onMusic: (p: { music?: boolean; musicStart?: number }) => void;
  prepare: () => (ctx: CanvasRenderingContext2D, t: number) => void; version: unknown; seconds?: number;
}) {
  const { lang } = useApp(), s = STUDIO[lang];
  const [progress, setProgress] = useState<number | null>(null), [done, setDone] = useState<{ blob: Blob; ext: string; silent: boolean } | null>(null);
  const abort = useRef<AbortController | null>(null), audio = useRef<HTMLAudioElement | null>(null), [playing, setPlaying] = useState(false);
  const stopAudio = () => { audio.current?.pause(); setPlaying(false); };
  // an edit makes the finished video (or the one being made) out of date
  useEffect(() => { setDone(null); abort.current?.abort(); }, [version, music, musicStart]);
  useEffect(() => () => { abort.current?.abort(); audio.current?.pause(); }, []);

  const listen = () => {
    if (playing) return stopAudio();
    const a = (audio.current ??= new Audio(MUSIC_URL));
    a.currentTime = musicStart; a.ontimeupdate = () => { if (a.currentTime > musicStart + seconds) stopAudio(); };
    setPlaying(true); a.play().catch(() => setPlaying(false));
  };
  const make = async () => {
    stopAudio(); setDone(null); setProgress(0);
    const ctl = (abort.current = new AbortController());
    try {
      const [{ encodeCanvas }] = await Promise.all([import("../studio/encode"), loadFonts()]);
      setDone(await encodeCanvas({ width: VW, height: VH, seconds, draw: prepare(), music, musicStart, onProgress: setProgress, signal: ctl.signal }));
    } catch (e) { if ((e as Error)?.name !== "AbortError") { console.error(e); toast(s.videoFail, "err"); } }
    finally { if (abort.current === ctl) setProgress(null); }
  };
  const save = async () => { try { await download(done!.blob, `${name}.${done!.ext}`); toast(s.savedVideo); } catch (e) { console.error(e); toast(s.exportFail, "err"); } };
  const share = async () => { if ((await shareFile(done!.blob, `${name}.${done!.ext}`)) === "failed") await save(); };

  return (
    <>
      <div className="field">
        <div className="chips"><button aria-pressed={music} onClick={() => { stopAudio(); onMusic({ music: !music }); }}>{s.music}</button></div>
        {music && <label className="slider">{s.musicStart} {mmss(musicStart)}
          <input type="range" min={0} max={Math.floor(MUSIC.length - seconds)} step={1} value={musicStart} onChange={e => { stopAudio(); onMusic({ musicStart: +e.target.value }); }} /></label>}
        {music && <div className="music-row"><button className="btn ghost sm" onClick={listen}>{playing ? s.stop : s.listen}</button><small className="muted">{MUSIC.credit}</small></div>}
      </div>
      {progress !== null ? (
        <div className="making" role="status">
          <progress max={1} value={progress} /><span>{fmt(s.making, { p: Math.round(progress * 100) })}</span>
          <button className="btn ghost sm" onClick={() => abort.current?.abort()}>{s.cancel}</button>
        </div>
      ) : done ? (
        <>
          <div className="field"><b>{s.videoReady}</b>{done.silent && <small className="muted">{s.noMusic}</small>}</div>
          <div className="row-btns actions">
            {canShare(done.blob.type) && <button className="btn primary" onClick={() => void share()}>{s.share}</button>}
            <button className={`btn ${canShare(done.blob.type) ? "ghost" : "primary"}`} onClick={() => void save()}>{s.save}</button>
          </div>
        </>
      ) : <div className="actions"><button className="btn primary wide" onClick={() => void make()}>{fmt(s.makeVideo, { s: seconds })}</button></div>}
    </>
  );
}
