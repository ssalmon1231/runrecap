// Week, month, wallpaper, record and heatmap pictures: choices on one side, live preview on the other.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast, useApp, type RecapView } from "../lib/store";
import { fmtUnits, groupName } from "../lib/format";
import { decodePolyline } from "../../polyline.js";
import { dayKey } from "../../stats.js";
import { ImageActions, useFonts } from "./ImageActions";
import { VideoPanel } from "./VideoPanel";
import { PoweredByStrava } from "./StravaButton";
import { usePRs } from "./Progress";
import { loadPhoto, PALETTES, type Photo } from "../studio/draw";
import { RATIOS, type Ratio } from "../studio/photos";
import { VH, VW } from "../studio/route-video";
import { areasOf, trimPrivacy } from "../studio/geo";
import { goalProgress, isNewPR, monthStats, weekStartOf, weekStats } from "../studio/progress";
import { drawWeek, prValue, renderHeatmap, renderMonth, renderPR, renderWallpaper, renderWeek, weekLabel, type RecapOpts } from "../studio/recaps";
import { RECAP } from "../studio/recap-text";
import { STUDIO } from "../studio/text";
import { fmt } from "../i18n";
import type { ActivityRecord, Pt } from "../lib/types";

type View = Exclude<RecapView, "year" | "challenge">;
const PRIVACY = [0, 200, 500] as const, WEEK_VIDEO = 7, PHOTOS_MAX = 6;
interface Prefs { ratio: Ratio; pal: string; privacy: number; music: boolean; musicStart: number }
function loadPrefs(): Prefs {
  let p: Partial<Prefs> = {};
  try { p = (JSON.parse(localStorage.getItem("rr-recap") || "{}") as Partial<Prefs>) || {}; } catch { /* defaults */ }
  return {
    ratio: p.ratio && p.ratio in RATIOS ? p.ratio : "9:16", pal: PALETTES.some(x => x.id === p.pal) ? p.pal! : "orange",
    privacy: PRIVACY.includes(p.privacy as 0) ? p.privacy! : 200, music: p.music ?? true, musicStart: Number(p.musicStart) || 0,
  };
}

const decoded = new WeakMap<ActivityRecord, Pt[]>();
const NONE: Pt[] = [];

export function RecapMaker({ view }: { view: View }) {
  const { t, lang, mi, records, routes, profile, goals, prKey } = useApp();
  const s = RECAP[lang], st = STUDIO[lang], u = fmtUnits(mi, lang), fonts = useFonts(), prs = usePRs();
  const [prefs, setPrefs] = useState(loadPrefs);
  const set = (p: Partial<Prefs>) => setPrefs(old => { const next = { ...old, ...p }; localStorage.setItem("rr-recap", JSON.stringify(next)); return next; });
  const [weekAt, setWeekAt] = useState(() => weekStartOf(new Date()).getTime()), [monthAt, setMonthAt] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); });
  const [photos, setPhotos] = useState<Photo[]>([]), [prPhoto, setPrPhoto] = useState<Photo | null>(null), [grid, setGrid] = useState<"month" | "year">("month");
  const [prPick, setPrPick] = useState(prKey), [areaId, setAreaId] = useState(""), [year, setYear] = useState(0), [sport, setSport] = useState("All"), [title, setTitle] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null), files = useRef<HTMLInputElement>(null);
  useEffect(() => { if (prKey) setPrPick(prKey); }, [prKey]);

  const routeOf = useCallback((r: ActivityRecord): Pt[] => {
    const own = routes.get(r.uid); if (own) return own;
    if (!r.polyline) return NONE;
    let d = decoded.get(r); if (!d) decoded.set(r, (d = decodePolyline(r.polyline) as Pt[]));
    return d;
  }, [routes]);
  const routesOf = useCallback((list: ActivityRecord[]) => [...list].sort((a, b) => a.dateMs - b.dateMs).map(routeOf).filter(p => p.length > 1), [routeOf]);

  // periods that have workouts, plus the current one
  const weeks = useMemo(() => [...new Set([weekStartOf(new Date()).getTime(), ...records.map(r => weekStartOf(new Date(r.dateMs)).getTime())])].sort((a, b) => b - a), [records]);
  const months = useMemo(() => { const at = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1).getTime(); return [...new Set([at(new Date()), ...records.map(r => at(new Date(r.dateMs)))])].sort((a, b) => b - a); }, [records]);
  const week = useMemo(() => weekStats(records, new Date(weekAt)), [records, weekAt]);
  const month = useMemo(() => { const d = new Date(monthAt); return monthStats(records, d.getFullYear(), d.getMonth()); }, [records, monthAt]);
  const years = useMemo(() => [...new Set(records.map(r => new Date(r.dateMs).getFullYear()))].sort((a, b) => b - a), [records]);

  // heatmap: filter, group by area, then cut the privacy zones
  const heat = view === "heatmap";
  const withRoute = useMemo(() => (heat ? records.filter(r => routeOf(r).length > 1) : []), [heat, records, routeOf]);
  const sports = useMemo(() => ["All", ...new Set(withRoute.map(r => r.group))], [withRoute]);
  const areas = useMemo(() => areasOf(withRoute.filter(r => (!year || new Date(r.dateMs).getFullYear() === year) && (sport === "All" || r.group === sport)).map((r): [string, Pt[]] => [r.uid, routeOf(r)])), [withRoute, routeOf, year, sport]);
  const area = areas.find(a => a.id === areaId) || areas[0];
  const areaName = (a: (typeof areas)[number]) => a.name || fmt(s.areaN, { n: areas.indexOf(a) + 1 });
  const segs = useMemo(() => { if (!area) return []; const ids = new Set(area.uids); return withRoute.filter(r => ids.has(r.uid)).flatMap(r => trimPrivacy(routeOf(r), prefs.privacy)); }, [area, withRoute, routeOf, prefs.privacy]);

  const pr = prs.find(p => p.key === prPick) || [...prs].sort((a, b) => Number(isNewPR(b)) - Number(isNewPR(a)))[0];
  const prRecord = pr && records.find(r => r.uid === pr.uid);
  const pal = PALETTES.find(p => p.id === prefs.pal)!, [W, H] = RATIOS[prefs.ratio];
  const opts = useMemo<RecapOpts>(() => ({ pal, lang, mi, watermark: !profile?.is_pro }), [pal, lang, mi, profile?.is_pro]);

  const ready = view === "week" ? week.total.n > 0 : view === "month" || view === "wallpaper" ? month.total.n > 0 || view === "wallpaper" : view === "pr" ? !!prRecord : segs.length > 0;
  const paint = useCallback((c: HTMLCanvasElement) => {
    if (view === "week") renderWeek(c, W, H, week, routesOf(week.records), opts);
    else if (view === "month") renderMonth(c, W, H, month, routesOf(month.records), photos, opts);
    else if (view === "wallpaper") {
      const Y = month.start.getFullYear(); let map: Map<string, number> | null = null;
      if (grid === "year") { map = new Map(); for (const r of records) { const d = new Date(r.dateMs); if (d.getFullYear() === Y) { const k = `${d.getMonth()}-${d.getDate()}`; map.set(k, (map.get(k) || 0) + r.moving); } } }
      renderWallpaper(c, month, map, goals[Y] ? goalProgress(records, goals[Y], Y) : null, opts);
    } else if (view === "pr" && pr && prRecord) { const rt = routeOf(prRecord); renderPR(c, W, H, pr, prRecord, isNewPR(pr), rt.length > 1 ? rt : null, prPhoto, opts); }
    else if (view === "heatmap" && area) {
      const ids = new Set(area.uids), list = withRoute.filter(r => ids.has(r.uid)), dist = list.reduce((a, r) => a + r.dist, 0);
      renderHeatmap(c, W, H, segs, title.trim() || areaName(area), [fmt(s.d.heat, { n: list.length, d: `${u.d(dist, 0)} ${u.short}` }), year || ""].filter(Boolean).join(" · "), opts);
    }
  }, [view, W, H, week, month, routesOf, routeOf, photos, prPhoto, grid, records, goals, pr, prRecord, area, withRoute, segs, title, year, opts]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !fonts || !ready) return;
    const id = requestAnimationFrame(() => paint(c));
    return () => cancelAnimationFrame(id);
  }, [paint, fonts, ready]);

  const pick = async (list: FileList | null) => {
    const chosen = [...(list || [])].slice(0, view === "pr" ? 1 : PHOTOS_MAX); if (!chosen.length) return;
    const got = (await Promise.allSettled(chosen.map(f => loadPhoto(f)))).flatMap(x => (x.status === "fulfilled" ? [x.value] : []));
    if (got.length < chosen.length) toast(st.photoFail, "err");
    if (!got.length) return;
    if (view === "pr") setPrPhoto(got[0]); else setPhotos(got);
  };
  const monthName = (ms: number) => { const x = new Date(ms).toLocaleDateString(u.loc, { month: "long", year: "numeric" }); return x[0].toUpperCase() + x.slice(1); };
  const hasPhoto = view === "pr" ? !!prPhoto : photos.length > 0;
  const strava = (view === "week" ? week.records : view === "heatmap" ? withRoute : view === "pr" ? (prRecord ? [prRecord] : []) : month.records).some(r => r.source === "strava");
  const name = `runrecap-${view}-${view === "week" ? dayKey(week.start) : view === "pr" ? pr?.key : view === "heatmap" ? year || "all" : dayKey(month.start).slice(0, 7)}`;
  const radio = <T extends string | number>(list: readonly T[], value: T, label: (k: T) => string, on: (k: T) => void, aria: string) => (
    <div className="chips" role="radiogroup" aria-label={aria}>{list.map(k => <button key={k} role="radio" aria-checked={k === value} onClick={() => on(k)}>{label(k)}</button>)}</div>
  );

  if (view === "pr" && !prs.length) return <section className="card"><p className="muted">{s.noPR}</p></section>;
  if (heat && !withRoute.length) return <section className="card"><p className="muted">{s.noRoutes}</p></section>;

  return (
    <div className="studio-layout">
      <div className="stage">{ready ? <canvas ref={canvas} role="img" aria-label={s.views[view]} /> : <p className="card muted">{s.emptyPeriod}</p>}</div>
      <div className="studio-controls">
        {view === "week" && <label className="field">{s.week}
          <select value={weekAt} onChange={e => setWeekAt(+e.target.value)}>{weeks.map((w, i) => <option key={w} value={w}>{i || w !== weekStartOf(new Date()).getTime() ? `${weekLabel(weekStats([], new Date(w)), lang)}, ${new Date(w).getFullYear()}` : s.thisWeek}</option>)}</select></label>}
        {(view === "month" || view === "wallpaper") && <label className="field">{s.month}
          <select value={monthAt} onChange={e => setMonthAt(+e.target.value)}>{months.map(m => <option key={m} value={m}>{monthName(m)}</option>)}</select></label>}
        {view === "wallpaper" && <div className="field">{s.wallMode}{radio(["month", "year"] as const, grid, k => (k === "month" ? s.wallMonth : s.wallYear), setGrid, s.wallMode)}</div>}
        {view === "pr" && pr && <div className="field">{s.record}{radio(prs.map(p => p.key), pr.key, k => `${s.pr[k]} · ${prValue(prs.find(p => p.key === k)!, mi, lang)}`, setPrPick, s.record)}{pr.effort && <small className="muted">{s.estimate}</small>}</div>}

        {heat && <>
          {area && <label className="field">{s.area}<select value={area.id} onChange={e => setAreaId(e.target.value)}>{areas.map(a => <option key={a.id} value={a.id}>{areaName(a)} · {a.uids.length} {t.acts}</option>)}</select></label>}
          <label className="field">{s.period}<select value={year} onChange={e => setYear(+e.target.value)}><option value={0}>{s.allTime}</option>{years.map(y => <option key={y} value={y}>{y}</option>)}</select></label>
          {sports.length > 2 && <div className="field">{s.sport}{radio(sports, sport, k => (k === "All" ? t.allSports : groupName(k, lang)), setSport, s.sport)}</div>}
          <div className="field">{s.privacy}{radio(PRIVACY, prefs.privacy as 0, k => (k ? `${k} m` : s.privacyOff), k => set({ privacy: k }), s.privacy)}
            <small className="muted">{prefs.privacy ? s.privacyHint : s.privacyWarn}</small></div>
          <label className="field">{s.posterTitle}<input maxLength={40} placeholder={area ? areaName(area) : ""} value={title} onChange={e => setTitle(e.target.value)} /></label>
        </>}

        {(view === "month" || view === "pr") && (
          <div className="field">{view === "month" && s.photos}
            <div className="row-btns">
              <button className="btn ghost" onClick={() => files.current?.click()}>{view === "month" ? s.addPhotos : prPhoto ? st.changePhoto : s.addPhoto}</button>
              {hasPhoto && <button className="btn danger-ghost" onClick={() => (view === "pr" ? setPrPhoto(null) : setPhotos([]))}>{view === "pr" ? st.removePhoto : s.clearPhotos}</button>}
            </div>
            <input ref={files} type="file" accept="image/*" multiple={view === "month"} hidden onChange={e => { const l = e.target.files; void pick(l).finally(() => { if (files.current) files.current.value = ""; }); }} />
            <small className="muted">{s.photosHint}</small>
          </div>
        )}

        {view !== "wallpaper" && <div className="field">{st.ratio}{radio(Object.keys(RATIOS) as Ratio[], prefs.ratio, k => k, k => set({ ratio: k }), st.ratio)}</div>}
        <div className="field">{st.color}
          <div className="swatches" role="radiogroup" aria-label={st.color}>
            {PALETTES.map(p => <button key={p.id} role="radio" aria-checked={p.id === prefs.pal} aria-label={st.colors[p.id as keyof typeof st.colors]} title={st.colors[p.id as keyof typeof st.colors]} onClick={() => set({ pal: p.id })}><i style={{ background: p.ac }} /></button>)}
          </div>
        </div>

        {ready && view === "week" && <div className="field">{st.mode.video}
          <VideoPanel name={name} seconds={WEEK_VIDEO} music={prefs.music} musicStart={prefs.musicStart} onMusic={set} version={paint}
            prepare={() => { const list = routesOf(week.records); return (ctx, sec) => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; drawWeek(ctx, VW, VH, week, list, opts, Math.min(1, sec / 4)); }; }} /></div>}
        {ready && <ImageActions paint={paint} name={name} />}
        {strava && <PoweredByStrava text={t.poweredBy} />}
      </div>
    </div>
  );
}
