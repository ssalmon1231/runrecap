import { useRef, useState } from "react";
import { Sheet } from "./Sheet";
import { setState, toast, useApp } from "../lib/store";
import { addManual } from "../lib/actions";
import { groupName } from "../lib/format";
import { fmt } from "../i18n";

const SPORTS = ["Run", "Ride", "Walk", "Hike", "Swim", "Workout"];
const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

// Log a workout in a few taps, no file needed.
export function QuickAddSheet() {
  const { t, lang, mi } = useApp();
  const [type, setType] = useState("Run"), [dist, setDist] = useState(""), [h, setH] = useState(""), [m, setM] = useState(""), [s, setS] = useState("");
  const [elev, setElev] = useState(""), [name, setName] = useState(""), [at, setAt] = useState(localInput(new Date()));
  const close = () => setState({ sheet: null });
  const num = (v: string) => Math.max(0, parseFloat(v.replace(",", ".")) || 0);

  const shot = useRef<HTMLInputElement>(null), [scan, setScan] = useState<number | null>(null), [found, setFound] = useState(false);
  const read = async (file?: File) => {
    if (!file) return;
    setScan(0); setFound(false);
    try {
      const { scanScreenshot } = await import("../lib/ocr"), r = await scanScreenshot(file, setScan);
      if (!r.dist && !r.moving) return toast(t.scanNone, "err");
      if (type === "Workout" && r.dist) setType("Run");
      setDist(r.dist ? String(Math.round((r.dist / (mi ? 1609.344 : 1000)) * 100) / 100) : "");
      const pad = (v: number) => String(v).padStart(2, "0");
      setH(r.moving >= 3600 ? String(Math.floor(r.moving / 3600)) : ""); setM(r.moving ? pad(Math.floor((r.moving % 3600) / 60)) : ""); setS(r.moving ? pad(r.moving % 60) : "");
      setFound(true);
    } catch (e) { console.error(e); toast(t.scanFail, "err"); }
    finally { setScan(null); }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const distM = num(dist) * (mi ? 1609.344 : 1000), moving = num(h) * 3600 + num(m) * 60 + num(s);
    if (!distM && !moving) return toast(t.quickInvalid, "err");
    const dateMs = new Date(at).getTime() || Date.now();
    await addManual({ type, dist: distM, moving, elev: num(elev) / (mi ? 3.28084 : 1), name: name.trim(), dateMs });
    close();
  };

  return (
    <Sheet title={t.quickTitle} onClose={close}>
      <form className="form" onSubmit={submit}>
        <button type="button" className="btn ghost wide" disabled={scan !== null} onClick={() => shot.current?.click()}>{scan === null ? t.scan : fmt(t.scanning, { p: Math.round(scan * 100) })}</button>
        <input ref={shot} type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; void read(f); }} />
        <p className={found ? "note" : "muted"} role="status">{found ? t.scanCheck : t.scanHint}</p>
        <div className="chips" role="radiogroup" aria-label={t.sport}>
          {SPORTS.map(x => <button type="button" key={x} role="radio" aria-checked={x === type} onClick={() => setType(x)}>{groupName(x, lang)}</button>)}
        </div>
        {type !== "Workout" && (
          <label>{fmt(t.distance, { u: mi ? "mi" : "km" })}
            <input inputMode="decimal" autoFocus placeholder="5.0" value={dist} onChange={e => setDist(e.target.value)} />
          </label>
        )}
        <label>{t.duration}
          <span className="hms">
            <input inputMode="numeric" placeholder="h" aria-label="hours" value={h} onChange={e => setH(e.target.value)} />:
            <input inputMode="numeric" placeholder="mm" aria-label="minutes" value={m} onChange={e => setM(e.target.value)} />:
            <input inputMode="numeric" placeholder="ss" aria-label="seconds" value={s} onChange={e => setS(e.target.value)} />
          </span>
        </label>
        <div className="row2">
          <label>{fmt(t.elev, { u: mi ? "ft" : "m" })} <em>({t.optional})</em>
            <input inputMode="numeric" value={elev} onChange={e => setElev(e.target.value)} />
          </label>
          <label>{t.when}
            <input type="datetime-local" value={at} onChange={e => setAt(e.target.value)} />
          </label>
        </div>
        <label>{t.name} <em>({t.optional})</em>
          <input maxLength={80} value={name} onChange={e => setName(e.target.value)} />
        </label>
        <button className="btn primary wide">{t.save}</button>
      </form>
    </Sheet>
  );
}
