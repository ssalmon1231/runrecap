import { useState } from "react";
import { Sheet } from "./Sheet";
import { setGoal, setState, toast, useApp } from "../lib/store";
import { fmtUnits } from "../lib/format";
import { RECAP } from "../studio/recap-text";
import { fmt } from "../i18n";

const close = () => setState({ sheet: null });

// The distance to reach this calendar year.
export function GoalSheet() {
  const { t, lang, mi, goals } = useApp(), s = RECAP[lang], u = fmtUnits(mi, lang), year = new Date().getFullYear(), old = goals[year];
  const [km, setKm] = useState(old ? String(Math.round((old / u.k) * 10) / 10) : "");
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = Number(km.trim().replace(",", "."));
    if (!(v > 0) || v > 100000) return toast(s.goalInvalid, "err");
    setGoal(year, v * u.k); close();
  };
  return (
    <Sheet title={fmt(s.goalTitle, { year })} onClose={close}>
      <form className="form" onSubmit={submit}>
        <p className="muted">{s.goalLead}</p>
        <label>{fmt(s.goalKm, { u: u.short })}<input inputMode="decimal" autoFocus placeholder="1000" value={km} onChange={e => setKm(e.target.value)} /></label>
        <div className="chips">{[500, 1000, 1500, 2000].map(v => <button type="button" key={v} onClick={() => setKm(String(v))}>{u.n(v)} {u.short}</button>)}</div>
        <button className="btn primary wide">{t.save}</button>
        {old && <button type="button" className="btn danger-ghost wide" onClick={() => { setGoal(year, 0); close(); }}>{s.goalRemove}</button>}
      </form>
    </Sheet>
  );
}
