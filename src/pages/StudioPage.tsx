import { goTab, useApp } from "../lib/store";
import { duration, fmtUnits, groupName, when } from "../lib/format";
import { useRoute } from "../components/ActivityRow";
import { RouteThumb } from "../components/RouteThumb";

// Phase 1: the entry point is in place; the post-workout studio (stickers, photo cards, route video) lands in Phase 2.
export function StudioPage() {
  const { t, lang, mi, records } = useApp();
  const r = records[0], pts = useRoute(r), u = fmtUnits(mi, lang);
  return (
    <div className="page">
      <header className="page-head"><div><p className="kicker">{t.studioLead}</p><h1>{t.studioTitle}</h1></div></header>
      <section className="card">
        <p className="kicker">{t.studioPick}</p>
        {r ? (
          <div className="latest-body">
            <RouteThumb pts={pts} size={96} stroke={4} />
            <div>
              <h2>{r.name || groupName(r.group, lang)}</h2>
              <small className="muted">{when(r.dateMs, lang)}</small>
              <div className="big-nums">{r.dist > 0 && <span><b>{u.d(r.dist, 2)}</b>{u.short}</span>}{r.moving > 0 && <span><b>{duration(r.moving)}</b></span>}</div>
            </div>
          </div>
        ) : <p className="muted">{t.noActs}</p>}
      </section>
      <section className="card soon">
        <p>{t.studioSoon}</p>
        <ul>{t.studioItems.map(x => <li key={x}>{x}</li>)}</ul>
      </section>
      <button className="btn primary wide" onClick={() => goTab("recaps")}>{t.studioRecap}</button>
    </div>
  );
}
