import { useEffect, useState } from "react";
import { goTab, setState, useApp } from "./lib/store";
import { importFiles } from "./lib/actions";
import type { Tab } from "./lib/types";
import { HomePage } from "./pages/HomePage";
import { StudioPage } from "./pages/StudioPage";
import { RecapsPage } from "./pages/RecapsPage";
import { ProfilePage } from "./pages/ProfilePage";
import { AuthSheet } from "./components/AuthSheet";
import { GoalSheet } from "./components/GoalSheet";
import { QuickAddSheet } from "./components/QuickAddSheet";
import { IHome, IRecap, IStudio, IUser } from "./components/Icons";

const TABS: [Tab, () => React.JSX.Element][] = [["home", IHome], ["studio", IStudio], ["recaps", IRecap], ["profile", IUser]];

const Logo = () => <img src="./icon.svg" alt="" width="32" height="32" />;

export function App() {
  const { t, tab, ready, sheet, toast, busy } = useApp();
  const [drag, setDrag] = useState(false);

  // drop workout files anywhere
  useEffect(() => {
    let depth = 0;
    const has = (e: DragEvent) => [...(e.dataTransfer?.types || [])].includes("Files");
    const enter = (e: DragEvent) => { if (has(e)) { e.preventDefault(); if (++depth === 1) setDrag(true); } };
    const over = (e: DragEvent) => { if (has(e)) e.preventDefault(); };
    const leave = (e: DragEvent) => { if (has(e) && --depth <= 0) { depth = 0; setDrag(false); } };
    const drop = (e: DragEvent) => { if (!has(e)) return; e.preventDefault(); depth = 0; setDrag(false); void importFiles([...(e.dataTransfer?.files || [])]); };
    addEventListener("dragenter", enter); addEventListener("dragover", over); addEventListener("dragleave", leave); addEventListener("drop", drop);
    return () => { removeEventListener("dragenter", enter); removeEventListener("dragover", over); removeEventListener("dragleave", leave); removeEventListener("drop", drop); };
  }, []);

  return (
    <div className="shell">
      <nav className="tabbar" aria-label="Main">
        <a className="side-brand" href="#/home" onClick={e => { e.preventDefault(); goTab("home"); }}><Logo /><span>RunRecap</span></a>
        {TABS.map(([k, Icon]) => (
          <button key={k} className={k === tab ? "on" : ""} aria-current={k === tab ? "page" : undefined} onClick={() => goTab(k)}>
            <Icon /><span>{t.tabs[k]}</span>
          </button>
        ))}
      </nav>
      <main className="content">
        {!ready ? <div className="loading" aria-busy="true" /> :
          tab === "home" ? <HomePage /> : tab === "studio" ? <StudioPage /> : tab === "recaps" ? <RecapsPage /> : <ProfilePage />}
      </main>
      {sheet === "auth" && <AuthSheet />}
      {sheet === "quick" && <QuickAddSheet />}
      {sheet === "goal" && <GoalSheet />}
      {busy && <div className="busy" role="status">{busy}</div>}
      {toast && <div key={toast.id} className={`toast ${toast.kind}`} role="status" onClick={() => setState({ toast: null })}>{toast.text}</div>}
      {drag && <div className="dropall"><span>{t.importHint}</span></div>}
    </div>
  );
}
