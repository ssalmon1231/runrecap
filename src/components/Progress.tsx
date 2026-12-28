// Home dashboard: yearly goal, week streak and the trophy cabinet.
import { useMemo } from "react";
import { openRecap, setState, useApp } from "../lib/store";
import { fmtUnits } from "../lib/format";
import { detectPRs, goalProgress, isNewPR, weekStreak, type PR } from "../studio/progress";
import { prValue } from "../studio/recaps";
import { RECAP } from "../studio/recap-text";
import { ITrophy } from "./Icons";
import { fmt } from "../i18n";

export function usePRs(): PR[] {
  const { records, routes } = useApp();
  return useMemo(() => detectPRs(records, routes), [records, routes]);
}

export function GoalCard() {
  const { lang, mi, records, goals } = useApp(), s = RECAP[lang], u = fmtUnits(mi, lang), year = new Date().getFullYear(), target = goals[year];
  const g = useMemo(() => (target ? goalProgress(records, target, year) : null), [records, target, year]);
  const open = () => setState({ sheet: "goal" });
  if (!g) return (
    <section className="card goal-empty"><div><h3>{fmt(s.goalTitle, { year })}</h3><p className="muted">{s.goalLead}</p></div><button className="btn ghost sm" onClick={open}>{s.goalSet}</button></section>
  );
  const km = (m: number) => `${u.d(Math.abs(m), Math.abs(m) / u.k < 10 ? 1 : 0)} ${u.short}`, pct = Math.floor(g.share * 100);
  const state = g.share >= 1 ? s.goalDone : g.ahead >= 0 ? fmt(s.goalAhead, { d: km(g.ahead) }) : g.perWeek > 120000 ? fmt(s.goalLeft, { d: km(g.target - g.done) }) // too late in the year for a weekly figure to help
    : fmt(s.goalBehind, { d: km(g.ahead), w: km(g.perWeek) });
  const finish = g.finish && g.finish.getFullYear() === year ? fmt(s.goalFinish, { date: g.finish.toLocaleDateString(u.loc, { day: "numeric", month: "long" }) }) : "";
  return (
    <section className="card goal">
      <div className="goal-head"><h3>{fmt(s.goalTitle, { year })}</h3><button className="link-btn" onClick={open}>{s.goalEdit}</button></div>
      <div className="goal-nums"><b>{pct}%</b><span>{u.d(g.done, 0)} / {u.d(g.target, 0)} {u.short}</span></div>
      <div className="goal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, pct)} aria-label={fmt(s.goalTitle, { year })}><i style={{ width: `${Math.min(100, g.share * 100)}%` }} /></div>
      <p className="muted">{[state, finish].filter(Boolean).join(". ")}</p>
    </section>
  );
}

export function StreakCard() {
  const { lang, records } = useApp(), s = RECAP[lang], k = useMemo(() => weekStreak(records), [records]);
  return (
    <section className="card streak">
      <h3>{s.streak}</h3>
      <p>{k.weeks ? <b>{fmt(s.streakN, { n: k.weeks })}</b> : <span className="muted">{s.streakNone}</span>}</p>
      {k.weeks > 0 && !k.thisWeek && <p className="muted">{s.streakKeep}</p>}
    </section>
  );
}

export function Cabinet({ prs }: { prs: PR[] }) {
  const { lang, mi } = useApp(), s = RECAP[lang];
  if (!prs.length) return null;
  return (
    <section>
      <h3 className="sec-title">{s.cabinet}</h3>
      <div className="cabinet">
        {prs.map(p => (
          <button key={p.key} className="pr" onClick={() => openRecap("pr", p.key)}>
            <ITrophy /><span>{s.pr[p.key]}</span><b>{prValue(p, mi, lang)}</b>{isNewPR(p) && <em className="new-pr">{s.newPR}</em>}
          </button>
        ))}
      </div>
    </section>
  );
}
