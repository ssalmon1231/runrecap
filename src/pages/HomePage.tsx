import { useMemo, useState } from "react";
import { openRecap, openStudio, setState, useApp } from "../lib/store";
import { syncStrava } from "../lib/actions";
import { cloudEnabled } from "../lib/supabase";
import { duration, fmtUnits, groupName, pace, totals, weekStart, when } from "../lib/format";
import { ActivityRow, useRoute } from "../components/ActivityRow";
import { RouteThumb } from "../components/RouteThumb";
import { ImportButton } from "../components/ImportButton";
import { PoweredByStrava, StravaButton } from "../components/StravaButton";
import { IPlus, ISync } from "../components/Icons";
import { Cabinet, GoalCard, StreakCard, usePRs } from "../components/Progress";
import { ChallengeCard, InviteCard } from "../components/ChallengeMaker";
import { isNewPR } from "../studio/progress";
import { RECAP } from "../studio/recap-text";
import { fmt } from "../i18n";

export function HomePage() {
  const { t, lang, mi, records, session, profile, syncing, firstName } = useApp();
  const u = fmtUnits(mi, lang);
  const [shown, setShown] = useState(15);
  const latest = records[0];
  const latestRoute = useRoute(latest);
  const year = new Date().getFullYear();
  const week = useMemo(() => totals(records.filter(r => r.dateMs >= weekStart())), [records]);
  const yr = useMemo(() => totals(records.filter(r => new Date(r.dateMs).getFullYear() === year)), [records, year]);
  const connected = !!profile?.strava_connected;
  const prs = usePRs(), newPR = latest && prs.find(p => p.uid === latest.uid && isNewPR(p));
  const name = firstName || profile?.display_name?.split(" ").pop() || "";

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="kicker">{name ? fmt(t.hello, { name }) : t.helloAnon}</p>
          <h1>{t.tabs.home}</h1>
        </div>
        <div className="head-actions">
          {connected && <button className={`icon-btn${syncing ? " spin" : ""}`} aria-label={t.syncNow} onClick={() => void syncStrava()} disabled={syncing}><ISync /></button>}
          {cloudEnabled && !session && <button className="btn sm primary" onClick={() => setState({ sheet: "auth" })}>{t.signInShort}</button>}
        </div>
      </header>

      {cloudEnabled && !session && records.length > 0 && <p className="note">{t.guestNote}</p>}

      <InviteCard />
      <ChallengeCard />

      {!records.length ? (
        <section className="card hero-empty">
          <h2>{t.emptyTitle}</h2>
          <p className="muted">{t.emptyText}</p>
          <div className="stack">
            {cloudEnabled && <StravaButton label={t.connectStrava} mode={session ? "link" : "login"} wide />}
            <div className="row-btns">
              <ImportButton />
              <button className="btn ghost" onClick={() => setState({ sheet: "quick" })}><IPlus />{t.quickAdd}</button>
            </div>
            <small className="muted">{t.importHint}</small>
          </div>
          {cloudEnabled && <PoweredByStrava text={t.poweredBy} />}
        </section>
      ) : (
        <>
          <section className="stats">
            <div className="stat"><span>{t.thisWeek}</span><b>{u.d(week.dist, 1)} <em>{u.short}</em></b><small>{week.n} {t.acts} · {duration(week.moving)}</small></div>
            <div className="stat"><span>{fmt(t.thisYear, { year })}</span><b>{u.d(yr.dist, 0)} <em>{u.short}</em></b><small>{yr.n} {t.acts} · {u.h(yr.moving)} {t.hours}</small></div>
          </section>

          {latest && (
            <section className="card latest">
              <p className="kicker">{t.latest}{newPR && <em className="new-pr">{RECAP[lang].newPR} {RECAP[lang].pr[newPR.key]}</em>}</p>
              <div className="latest-body">
                <RouteThumb pts={latestRoute} size={112} stroke={4} />
                <div>
                  <h2>{latest.name || groupName(latest.group, lang)}</h2>
                  <small className="muted">{when(latest.dateMs, lang)}</small>
                  <div className="big-nums">
                    {latest.dist > 0 && <span><b>{u.d(latest.dist, 2)}</b>{u.short}</span>}
                    {latest.moving > 0 && <span><b>{duration(latest.moving)}</b></span>}
                    {pace(latest, mi) && <span><b>{pace(latest, mi)}</b></span>}
                  </div>
                </div>
              </div>
              <div className="row-btns">
                {newPR && <button className="btn primary" onClick={() => openRecap("pr", newPR.key)}>{RECAP[lang].showPR}</button>}
                <button className={`btn ${newPR ? "ghost" : "primary"}`} onClick={() => openStudio(latest.uid)}>{t.makeContent}</button>
              </div>
            </section>
          )}

          <div className="dash"><GoalCard /><StreakCard /></div>
          <Cabinet prs={prs} />

          <div className="row-btns">
            <button className="btn ghost" onClick={() => setState({ sheet: "quick" })}><IPlus />{t.quickAdd}</button>
            <ImportButton />
            {cloudEnabled && !connected && <StravaButton label={t.connectStrava} mode={session ? "link" : "login"} />}
          </div>

          <section>
            <h3 className="sec-title">{t.recent}</h3>
            <ul className="acts">{records.slice(0, shown).map(r => <ActivityRow key={r.uid} r={r} />)}</ul>
            {records.length > shown && <button className="btn ghost wide" onClick={() => setShown(shown + 30)}>{t.showMore}</button>}
          </section>
          {connected && <PoweredByStrava text={t.poweredBy} />}
        </>
      )}
    </div>
  );
}
