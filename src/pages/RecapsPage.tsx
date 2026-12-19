import { useEffect, useRef } from "react";
import { RECAP_VIEWS, setState, useApp } from "../lib/store";
import { RecapMaker } from "../components/RecapMaker";
import { ChallengeMaker } from "../components/ChallengeMaker";
import { YearRecap } from "../components/YearRecap";
import { RECAP } from "../studio/recap-text";

export function RecapsPage() {
  const { t, lang, records, recapView } = useApp(), nav = useRef<HTMLDivElement>(null);
  useEffect(() => { nav.current?.querySelector('[aria-checked="true"]')?.scrollIntoView({ block: "nearest", inline: "center" }); }, [recapView]);
  return (
    <div className="page recaps">
      <header className="page-head"><h1>{t.tabs.recaps}</h1></header>
      {!records.length && recapView !== "challenge" ? <p className="muted">{t.noActs}</p> : <>
        <div className="seg views" role="radiogroup" aria-label={t.tabs.recaps} ref={nav}>
          {RECAP_VIEWS.map(v => <button key={v} role="radio" aria-checked={v === recapView} onClick={() => setState({ recapView: v })}>{RECAP[lang].views[v]}</button>)}
        </div>
        {recapView === "year" ? <YearRecap /> : recapView === "challenge" ? <ChallengeMaker /> : <RecapMaker view={recapView} />}
      </>}
    </div>
  );
}
