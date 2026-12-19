import { useEffect, useState } from "react";
import { toast, useApp } from "../lib/store";
import { canCopyImage, canShare, canvasBlob, copyImage, download, shareFile } from "../lib/share";
import { loadFonts } from "../studio/draw";
import { STUDIO } from "../studio/text";

// True once the canvas fonts are loaded; nothing is drawn or exported before that.
export function useFonts() {
  const [ready, setReady] = useState(false);
  useEffect(() => { void loadFonts().then(() => setReady(true)); }, []);
  return ready;
}

// Share, download and copy buttons for a picture. It is drawn again on a canvas of its own,
// so a running preview can never end up in the file.
export function ImageActions({ paint, name, copy = false }: { paint: (c: HTMLCanvasElement) => void; name: string; copy?: boolean }) {
  const { lang } = useApp(), s = STUDIO[lang], ready = useFonts(), shareable = canShare("image/png"), file = name + ".png";
  const png = async () => { await loadFonts(); const c = document.createElement("canvas"); paint(c); return canvasBlob(c); };
  const save = async () => { try { await download(await png(), file); toast(s.saved); } catch (e) { console.error(e); toast(s.exportFail, "err"); } };
  const share = async () => {
    try { const b = await png(); if ((await shareFile(b, file)) === "failed") { await download(b, file); toast(s.saved); } }
    catch (e) { console.error(e); toast(s.exportFail, "err"); }
  };
  return (
    <div className="row-btns actions">
      {shareable && <button className="btn primary" disabled={!ready} onClick={() => void share()}>{s.share}</button>}
      <button className={`btn ${shareable ? "ghost" : "primary"}`} disabled={!ready} onClick={() => void save()}>{s.save}</button>
      {copy && canCopyImage() && <button className="btn ghost" disabled={!ready} onClick={() => void copyImage(png()).then(ok => toast(ok ? s.copied : s.exportFail, ok ? "ok" : "err"))}>{s.copy}</button>}
    </div>
  );
}
