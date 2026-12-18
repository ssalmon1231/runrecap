import { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "../lib/store";
import { isNative } from "../lib/platform";
import { groupName } from "../lib/format";
import { toRecapData } from "../../vault.js";
import { yearStats, years } from "../../stats.js";
import { available, renderCard, units } from "../../cards.js";
import { createStory } from "../../story.js";
import { THEMES, solid } from "../../themes.js";
import { fmt } from "../i18n";
import type { LegacyActivity } from "../lib/records";
import type { Pt } from "../lib/types";

type Story = ReturnType<typeof createStory>;

// The year recap, built straight from the workouts on this device (Strava sync, files or manual entries).
// The 10 animated cards come from the original recap engine (cards.js + story.js).
export function RecapsPage() {
  const { t, lang, mi, records, routes, firstName, profile } = useApp();
  const data = useMemo(() => toRecapData(records, routes) as { activities: LegacyActivity[]; routes: Map<string, Pt[]> }, [records, routes]);
  const ys: number[] = useMemo(() => years(data.activities), [data]);
  const [year, setYear] = useState<number>(() => ys[0] || new Date().getFullYear());
  const [sport, setSport] = useState("All");
  const [theme, setTheme] = useState(() => Math.max(0, THEMES.findIndex(x => x.id === localStorage.getItem("yr-theme"))));
  const host = useRef<HTMLDivElement>(null), story = useRef<Story | null>(null);
  const name = firstName || profile?.display_name?.split(" ").pop() || "";

  useEffect(() => { if (ys.length && !ys.includes(year)) setYear(ys[0]); }, [ys, year]);
  const groups: string[] = useMemo(() => ["All", ...new Set(data.activities.filter(a => a.date.getFullYear() === year).map(a => a.group))], [data, year]);
  useEffect(() => { if (!groups.includes(sport)) setSport("All"); }, [groups, sport]);

  const cards = useMemo(() => {
    if (!data.activities.length) return [];
    const s = yearStats(data.activities, year, sport);
    const o = { u: units(mi, lang), lang, name, year, routes: data.routes, theme: THEMES[theme], photo: "" };
    return available(s).map((kind: string) => ({ kind, html: renderCard(kind, s, o) }));
  }, [data, year, sport, theme, mi, lang, name]);

  useEffect(() => {
    if (!host.current) return;
    story.current ??= createStory(host.current, { duration: 5200 });
    let live = true;
    document.fonts.ready.then(() => { if (live && cards.length) story.current!.set(cards); });
    return () => { live = false; };
  }, [cards]);

  if (!records.length) return <div className="page"><header className="page-head"><h1>{t.recapsTitle}</h1></header><p className="muted">{t.noActs}</p></div>;

  return (
    <div className="page recaps">
      <header className="page-head"><h1>{t.recapsTitle}</h1></header>
      <div className="recap-layout">
        <div className="phone">
          <div className="story" ref={host} />
          {!cards.length && <p className="story-empty">{fmt(t.noYear, { year })}</p>}
        </div>
        <div className="recap-controls">
          <label className="field">{t.year}
            <select value={year} onChange={e => setYear(+e.target.value)}>{ys.map(y => <option key={y} value={y}>{y}</option>)}</select>
          </label>
          <div className="field">{t.sport}
            <div className="chips">{groups.map(g => <button key={g} role="radio" aria-checked={g === sport} onClick={() => setSport(g)}>{g === "All" ? t.allSports : groupName(g, lang)}</button>)}</div>
          </div>
          <div className="field">{t.theme}
            <div className="chips">{THEMES.map((th, i) => (
              <button key={th.id} role="radio" aria-checked={i === theme} onClick={() => { setTheme(i); localStorage.setItem("yr-theme", th.id); }}>
                <span className="sw">{(["a", "b", "c", "d"] as const).map(k => <i key={k} style={{ background: solid(th, k) }} />)}</span>{(th as Record<string, unknown>)[lang] as string}
              </button>
            ))}</div>
          </div>
          {!isNative && (
            <div className="field">
              <a className="btn primary wide" href={`../?vault=1&year=${year}&sport=${encodeURIComponent(sport)}`}>{t.fullStudio}</a>
              <small className="muted">{t.fullStudioHint}</small>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
