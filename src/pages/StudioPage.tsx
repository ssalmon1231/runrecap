import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { setState, toast, useApp } from "../lib/store";
import { streamPoints } from "../lib/actions";
import { duration, fmtUnits, groupName, when } from "../lib/format";
import { useRoute } from "../components/ActivityRow";
import { ImageActions, useFonts } from "../components/ImageActions";
import { VideoPanel } from "../components/VideoPanel";
import { ImportButton } from "../components/ImportButton";
import { PoweredByStrava } from "../components/StravaButton";
import { IPlus } from "../components/Icons";
import { buildModel, type Show, type ToggleKey } from "../studio/model";
import { clampView, coverScale, loadPhoto, PALETTES, VIEW0, type Palette, type Photo, type View } from "../studio/draw";
import { renderSticker, STICKERS, type StickerKind } from "../studio/stickers";
import { photoBox, PHOTOS, RATIOS, renderPhoto, type PhotoKind, type Ratio } from "../studio/photos";
import { prepareVideo, SECONDS, VH, VW } from "../studio/route-video";
import { fetchThemes, localThemes, ordered } from "../studio/templates";
import { STUDIO } from "../studio/text";
import { dayKey } from "../../stats.js";
import type { Pt } from "../lib/types";

type Mode = "sticker" | "photo" | "video";
interface Prefs { mode: Mode; sticker: StickerKind; photo: PhotoKind; ratio: Ratio; pal: string; show: Show; music: boolean; musicStart: number; theme: string }
const PREFS: Prefs = { mode: "photo", sticker: "stack", photo: "receipt", ratio: "9:16", pal: "orange", show: { route: true, pace: true, elev: true, hr: true, cal: true, date: true }, music: true, musicStart: 0, theme: "" };
const oneOf = <T,>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
function loadPrefs(): Prefs {
  try {
    const p = JSON.parse(localStorage.getItem("rr-studio") || "{}") as Partial<Prefs>;
    return {
      mode: oneOf(p.mode, ["sticker", "photo", "video"] as const, PREFS.mode), sticker: oneOf(p.sticker, STICKERS, PREFS.sticker), photo: oneOf(p.photo, PHOTOS, PREFS.photo),
      ratio: oneOf(p.ratio, Object.keys(RATIOS) as Ratio[], PREFS.ratio), pal: oneOf(p.pal, PALETTES.map(x => x.id), PREFS.pal),
      show: { ...PREFS.show, ...p.show }, music: p.music ?? true, musicStart: Number(p.musicStart) || 0, theme: typeof p.theme === "string" ? p.theme : "",
    };
  } catch { return PREFS; }
}

export function StudioPage() {
  const { t, lang, mi, records, studioUid, profile } = useApp();
  const s = STUDIO[lang], u = fmtUnits(mi, lang);
  const r = records.find(x => x.uid === studioUid) || records[0];
  const stored = useRoute(r);
  const [streams, setStreams] = useState<{ uid: string; pts: Pt[] } | null>(null);
  const [prefs, setPrefs] = useState(loadPrefs);
  const [photo, setPhoto] = useState<Photo | null>(null), [view, setView] = useState<View>(VIEW0);
  const [race, setRace] = useState(""), [bib, setBib] = useState(""), [pr, setPr] = useState(false), [note, setNote] = useState("");
  const fontsReady = useFonts();
  const canvas = useRef<HTMLCanvasElement>(null), fileInput = useRef<HTMLInputElement>(null);
  const set = (p: Partial<Prefs>) => setPrefs(old => { const next = { ...old, ...p }; localStorage.setItem("rr-studio", JSON.stringify(next)); return next; });
  const { mode } = prefs;
  const [themes, setThemes] = useState(localThemes);
  useEffect(() => { void fetchThemes(import.meta.env.VITE_TEMPLATES_URL).then(l => { if (l) setThemes(l); }); }, []);
  const theme = mode === "photo" ? themes.find(x => x.id === prefs.theme) ?? null : null;

  // Draw at once with the stored route; Strava's detailed points (splits, elevation) replace it when they arrive.
  useEffect(() => {
    if (!r) return;
    let live = true;
    void streamPoints(r).then(pts => { if (live && pts) setStreams({ uid: r.uid, pts }); });
    return () => { live = false; };
  }, [r?.uid]);

  const pts = r && streams?.uid === r.uid ? streams.pts : stored;
  const model = useMemo(() => (r ? buildModel(r, pts, lang, mi) : null), [r, pts, lang, mi]);
  const pal = useMemo<Palette>(() => (theme ? { id: "theme", fg: theme.fg, ac: theme.ac, dark: false } : PALETTES.find(p => p.id === prefs.pal)!), [theme, prefs.pal]), watermark = !profile?.is_pro;
  const box = useMemo<[number, number, number, number]>(() => (mode === "video" ? [0, 0, VW, VH] : photoBox(prefs.photo, RATIOS[prefs.ratio][0], RATIOS[prefs.ratio][1])), [mode, prefs.photo, prefs.ratio]);

  const paint = useCallback((c: HTMLCanvasElement) => {
    if (!model) return;
    if (mode === "sticker") renderSticker(c, prefs.sticker, model, { pal, show: prefs.show, watermark });
    else renderPhoto(c, prefs.photo, prefs.ratio, model, { theme, pal, show: prefs.show, watermark, photo, view, race: race.trim(), bib: bib.trim(), pr, note: note.trim() });
  }, [theme, model, mode, prefs.sticker, prefs.photo, prefs.ratio, prefs.show, pal, watermark, photo, view, race, bib, pr, note]);

  // live preview
  useEffect(() => {
    const c = canvas.current;
    if (!c || !model || !fontsReady) return;
    if (mode !== "video") { const id = requestAnimationFrame(() => paint(c)); return () => cancelAnimationFrame(id); }
    c.width = VW; c.height = VH;
    const ctx = c.getContext("2d")!, draw = prepareVideo(model, { pal, show: prefs.show, watermark, photo, view });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { draw(ctx, SECONDS); return; }
    let id = 0; const t0 = performance.now();
    const loop = (now: number) => { draw(ctx, (Math.max(0, now - t0) / 1000) % SECONDS); id = requestAnimationFrame(loop); };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [paint, mode, model, fontsReady, pal, prefs.show, watermark, photo, view]);

  // drag, pinch and wheel on the photo
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const move = (fn: (v: View, p: Photo) => View) => setView(v => (photo ? clampView(photo, box[2], box[3], fn(clampView(photo, box[2], box[3], v), photo)) : v));
  const onDown = (e: React.PointerEvent) => { if (!photo || mode === "sticker") return; e.currentTarget.setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  const onMove = (e: React.PointerEvent) => {
    const f = fingers.current, old = f.get(e.pointerId);
    if (!old || !photo || !canvas.current) return;
    const k = canvas.current.width / canvas.current.getBoundingClientRect().width, others = [...f].filter(([id]) => id !== e.pointerId).map(([, p]) => p);
    const now = { x: e.clientX, y: e.clientY }; f.set(e.pointerId, now);
    const n = f.size, dx = ((now.x - old.x) * k) / n, dy = ((now.y - old.y) * k) / n;
    const pinch = others.length ? Math.hypot(now.x - others[0].x, now.y - others[0].y) / Math.max(1, Math.hypot(old.x - others[0].x, old.y - others[0].y)) : 1;
    move((v, p) => { const sc = coverScale(p, box[2], box[3], v.zoom); return { zoom: v.zoom * pinch, cx: v.cx - dx / sc / p.w, cy: v.cy - dy / sc / p.h }; });
  };
  const onUp = (e: React.PointerEvent) => { fingers.current.delete(e.pointerId); };

  const pickPhoto = async (file?: File) => {
    if (!file) return;
    try { const p = await loadPhoto(file); setPhoto(p); setView(VIEW0); } catch { toast(s.photoFail, "err"); }
  };

  const fileName = () => `runrecap-${mode === "sticker" ? prefs.sticker : mode === "photo" ? prefs.photo : "route"}-${dayKey(new Date(r!.dateMs))}`;

  if (!r || !model) return (
    <div className="page">
      <header className="page-head"><div><p className="kicker">{t.studioLead}</p><h1>{t.studioTitle}</h1></div></header>
      <section className="card"><p className="muted">{t.noActs}. {t.importHint}.</p>
        <div className="row-btns"><ImportButton /><button className="btn ghost" onClick={() => setState({ sheet: "quick" })}><IPlus />{t.quickAdd}</button></div>
      </section>
    </div>
  );

  const has: Record<ToggleKey, boolean> = { route: !!model.route, pace: !!model.stats.pace, elev: !!model.stats.elev || model.profile.length > 0, hr: !!model.stats.hr, cal: !!model.stats.cal, date: true };
  const needsSplits = (mode === "photo" && prefs.photo === "splits") || (mode === "sticker" && prefs.sticker === "heart");
  const radio = <T extends string>(list: readonly T[], value: T, label: (k: T) => string, on: (k: T) => void, name: string) => (
    <div className="chips" role="radiogroup" aria-label={name}>{list.map(k => <button key={k} role="radio" aria-checked={k === value} onClick={() => on(k)}>{label(k)}</button>)}</div>
  );
  const ratio = mode === "video" ? "9:16" : prefs.ratio;

  return (
    <div className="page studio">
      <header className="page-head"><div><p className="kicker">{t.studioLead}</p><h1>{t.studioTitle}</h1></div></header>
      <div className="seg modes" role="radiogroup" aria-label={t.studioTitle}>
        {(["sticker", "photo", "video"] as const).map(k => <button key={k} role="radio" aria-checked={k === mode} onClick={() => set({ mode: k })}>{s.mode[k]}</button>)}
      </div>
      <div className="studio-layout">
        <div className={`stage ${mode}`} data-ratio={mode === "sticker" ? "" : ratio}>
          <canvas ref={canvas} role="img" aria-label={`${model.title}: ${[model.stats.dist, model.stats.time, model.stats.pace].filter(Boolean).map(x => `${x!.value} ${x!.unit}`).join(", ")}`}
            className={photo && mode !== "sticker" ? "pan" : ""} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} />
        </div>
        <div className="studio-controls">
          <label className="field">{s.workout}
            <select value={r.uid} onChange={e => setState({ studioUid: e.target.value })}>
              {records.slice(0, 300).concat(records.indexOf(r) >= 300 ? [r] : []).map(x => <option key={x.uid} value={x.uid}>{when(x.dateMs, lang)} · {x.name || groupName(x.group, lang)}{x.dist > 0 ? ` · ${u.d(x.dist, 1)} ${u.short}` : x.moving > 0 ? ` · ${duration(x.moving)}` : ""}</option>)}
            </select>
          </label>

          {mode !== "video" && <div className="field">{s.template}
            {mode === "sticker" ? radio(STICKERS, prefs.sticker, k => s.sticker[k], k => set({ sticker: k }), s.template) : radio(PHOTOS, prefs.photo, k => s.photo[k], k => set({ photo: k }), s.template)}
            {needsSplits && !model.fastest.length && <small className="muted">{s.noSplits}</small>}
          </div>}

          {mode !== "sticker" && (
            <div className="field">
              <div className="row-btns">
                <button className="btn ghost" onClick={() => fileInput.current?.click()}>{photo ? s.changePhoto : s.addPhoto}</button>
                {photo && <button className="btn danger-ghost" onClick={() => setPhoto(null)}>{s.removePhoto}</button>}
              </div>
              <input ref={fileInput} type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; void pickPhoto(f); }} />
              {photo && <label className="slider">{s.zoom}<input type="range" min={1} max={5} step={0.01} value={view.zoom} onChange={e => { const zoom = +e.target.value; move(v => ({ ...v, zoom })); }} /></label>}
              {photo && <small className="muted">{s.dragHint}</small>}
            </div>
          )}

          {mode === "photo" && <div className="field">{s.theme}{radio(["", ...ordered(themes).map(x => x.id)], theme?.id ?? "", k => themes.find(x => x.id === k)?.name[lang] ?? s.noTheme, k => set({ theme: k }), s.theme)}</div>}

          {mode === "photo" && <div className="field">{s.ratio}{radio(Object.keys(RATIOS) as Ratio[], prefs.ratio, k => k, k => set({ ratio: k }), s.ratio)}</div>}

          {mode === "photo" && prefs.photo === "finisher" && (
            <div className="field">
              <div className="chips" role="radiogroup" aria-label={s.headline}>
                <button role="radio" aria-checked={!pr} onClick={() => setPr(false)}>{s.d.finisher}</button><button role="radio" aria-checked={pr} onClick={() => setPr(true)}>{s.d.pr}</button>
              </div>
              <div className="row2">
                <label className="field">{s.race}<input maxLength={40} placeholder={s.racePh} value={race} onChange={e => setRace(e.target.value)} /></label>
                <label className="field">{s.bib}<input maxLength={8} value={bib} onChange={e => setBib(e.target.value)} /></label>
              </div>
            </div>
          )}
          {mode === "photo" && (prefs.photo === "magazine" || prefs.photo === "polaroid") && <label className="field">{s.note}<input maxLength={60} placeholder={s.notePh} value={note} onChange={e => setNote(e.target.value)} /></label>}

          {!theme && !(mode === "photo" && prefs.photo === "receipt" && photo) && (
            <div className="field">{s.color}
              <div className="swatches" role="radiogroup" aria-label={s.color}>
                {PALETTES.map(p => <button key={p.id} role="radio" aria-checked={p.id === prefs.pal} aria-label={s.colors[p.id as keyof typeof s.colors]} title={s.colors[p.id as keyof typeof s.colors]} onClick={() => set({ pal: p.id })}><i style={{ background: p.ac }} /></button>)}
              </div>
            </div>
          )}

          <div className="field">{s.show}
            <div className="chips">
              {(Object.keys(has) as ToggleKey[]).filter(k => has[k]).map(k => <button key={k} aria-pressed={prefs.show[k]} onClick={() => set({ show: { ...prefs.show, [k]: !prefs.show[k] } })}>{s.toggles[k]}</button>)}
            </div>
            {!model.route && <small className="muted">{s.noRoute}</small>}
          </div>

          {mode === "video"
            ? <VideoPanel key={r.uid} name={fileName()} music={prefs.music} musicStart={prefs.musicStart} onMusic={p => set(p)}
                prepare={() => prepareVideo(model, { pal, show: prefs.show, watermark, photo, view })} version={paint} />
            : (
              <ImageActions paint={paint} name={fileName()} copy={mode === "sticker"} />
            )}
          {r.source === "strava" && <PoweredByStrava text={t.poweredBy} />}
        </div>
      </div>
    </div>
  );
}
