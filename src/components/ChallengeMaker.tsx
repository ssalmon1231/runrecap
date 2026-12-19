// Challenge a friend: a card and a link with the target, plus the invitation and progress shown on Home.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { setChallenge, setState, toast, useApp } from "../lib/store";
import { CH_SPORTS, encodeChallenge, isOver, type Challenge } from "../lib/challenge";
import { isNative, SITE_URL } from "../lib/platform";
import { fmtUnits } from "../lib/format";
import { ImageActions, useFonts } from "./ImageActions";
import { PALETTES } from "../studio/draw";
import { RATIOS, type Ratio } from "../studio/photos";
import { renderChallenge } from "../studio/recaps";
import { monthStats } from "../studio/progress";
import { RECAP } from "../studio/recap-text";
import { STUDIO } from "../studio/text";
import { fmt, type Lang } from "../i18n";

const monthOf = (c: Challenge, lang: Lang) => new Date(c.year, c.month, 1).toLocaleDateString(lang === "vi" ? "vi-VN" : "en-US", { month: "long" }).replace(/^T/, lang === "vi" ? "t" : "T");
const whatOf = (c: Challenge, lang: Lang) => fmt(RECAP[lang].ch.what, { km: c.km, sport: RECAP[lang].ch.sports[c.sport], month: monthOf(c, lang) });
const linkOf = (c: Challenge) => { const u = new URL(isNative ? `${SITE_URL}/app/` : location.origin + location.pathname); u.searchParams.set("c", encodeChallenge(c)); return u.href; };

export function ChallengeMaker() {
  const { lang, mi, profile } = useApp(), s = RECAP[lang], c = s.ch, st = STUDIO[lang], fonts = useFonts(), canvas = useRef<HTMLCanvasElement>(null);
  const now = new Date(), next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const [km, setKm] = useState("100"), [sport, setSport] = useState<Challenge["sport"]>("Run"), [later, setLater] = useState(now.getDate() > 20), [ratio, setRatio] = useState<Ratio>("9:16"), [palId, setPal] = useState("orange");
  const n = /^\d{1,4}$/.test(km.trim()) ? +km : 0, ok = n >= 1 && n <= 3000, when = later ? next : now;
  const ch = useMemo<Challenge>(() => ({ year: when.getFullYear(), month: when.getMonth(), km: ok ? n : 100, sport }), [later, n, ok, sport]);
  const [W, H] = RATIOS[ratio], name = c.sports[sport];
  const paint = useCallback((el: HTMLCanvasElement) => renderChallenge(el, W, H, ch.km, name[0].toUpperCase() + name.slice(1), monthOf(ch, lang), { pal: PALETTES.find(p => p.id === palId)!, lang, mi, watermark: !profile?.is_pro }), [W, H, ch, name, palId, lang, mi, profile?.is_pro]);
  useEffect(() => { if (canvas.current && fonts) paint(canvas.current); }, [paint, fonts]);

  const send = async () => {
    if (!ok) return toast(c.invalid, "err");
    const text = fmt(c.text, { what: whatOf(ch, lang) }), url = linkOf(ch);
    if (navigator.share && matchMedia("(pointer:coarse)").matches) { try { await navigator.share({ text, url }); return; } catch (e) { if ((e as Error)?.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(`${text} ${url}`); toast(c.copied); } catch { prompt("", `${text} ${url}`); }
  };
  const radio = <T extends string>(list: readonly T[], v: T, label: (k: T) => string, on: (k: T) => void, aria: string) => <div className="chips" role="radiogroup" aria-label={aria}>{list.map(k => <button key={k} role="radio" aria-checked={k === v} onClick={() => on(k)}>{label(k)}</button>)}</div>;
  const title = (d: Date) => { const x = d.toLocaleDateString(lang === "vi" ? "vi-VN" : "en-US", { month: "long", year: "numeric" }); return x[0].toUpperCase() + x.slice(1); };

  return (
    <div className="studio-layout">
      <div className="stage"><canvas ref={canvas} role="img" aria-label={whatOf(ch, lang)} /></div>
      <div className="studio-controls">
        <label className="field">{c.target}<input inputMode="numeric" maxLength={4} value={km} aria-invalid={!ok} onChange={e => setKm(e.target.value)} />{!ok && <small className="muted">{c.invalid}</small>}</label>
        <div className="field">{s.sport}{radio(CH_SPORTS, sport, k => c.sports[k][0].toUpperCase() + c.sports[k].slice(1), setSport, s.sport)}</div>
        <div className="field">{s.month}{radio(["now", "next"] as const, later ? "next" : "now", k => title(k === "now" ? now : next), k => setLater(k === "next"), s.month)}</div>
        <div className="field">{st.ratio}{radio(Object.keys(RATIOS) as Ratio[], ratio, k => k, setRatio, st.ratio)}</div>
        <div className="field">{st.color}<div className="swatches" role="radiogroup" aria-label={st.color}>{PALETTES.map(p => <button key={p.id} role="radio" aria-checked={p.id === palId} aria-label={st.colors[p.id as keyof typeof st.colors]} onClick={() => setPal(p.id)}><i style={{ background: p.ac }} /></button>)}</div></div>
        <div className="field">
          <button className="btn primary wide" onClick={() => void send()}>{c.send}</button>
          <small className="muted">{c.hint}</small>
          <button className="btn ghost wide" disabled={!ok} onClick={() => { setChallenge(ch); toast(fmt(c.title, { month: monthOf(ch, lang) })); }}>{c.join}</button>
        </div>
        <ImageActions paint={paint} name={`runrecap-challenge-${encodeChallenge(ch).replace(/\./g, "-")}`} />
      </div>
    </div>
  );
}

export function InviteCard() {
  const { lang, invite } = useApp(), c = RECAP[lang].ch;
  if (!invite) return null;
  const over = isOver(invite);
  return (
    <section className="card invite">
      <p className="kicker">{c.invited}</p>
      <h2>{whatOf(invite, lang)}</h2>
      {over && <p className="muted">{c.ended}</p>}
      <div className="row-btns">
        {!over && <button className="btn primary" onClick={() => setChallenge(invite)}>{c.accept}</button>}
        <button className="btn ghost" onClick={() => setState({ invite: null })}>{c.no}</button>
      </div>
    </section>
  );
}

export function ChallengeCard() {
  const { lang, mi, records, challenge: ch } = useApp(), c = RECAP[lang].ch, u = fmtUnits(mi, lang);
  const done = useMemo(() => (ch ? monthStats(records, ch.year, ch.month, ch.sport).total.dist : 0), [records, ch]);
  if (!ch) return null;
  const goal = ch.km * 1000, pct = Math.min(100, Math.floor((done / goal) * 100));
  return (
    <section className="card goal">
      <div className="goal-head"><h3>{fmt(c.title, { month: monthOf(ch, lang) })}</h3><button className="link-btn" onClick={() => setChallenge(null)}>{c.drop}</button></div>
      <div className="goal-nums"><b>{pct}%</b><span>{u.d(done, 1)} / {u.d(goal, mi ? 1 : 0)} {u.short}</span></div>
      <div className="goal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={whatOf(ch, lang)}><i style={{ width: `${pct}%` }} /></div>
      <p className="muted">{whatOf(ch, lang)}. {done >= goal ? c.done : isOver(ch) ? c.ended : fmt(c.left, { d: `${u.d(goal - done, 1)} ${u.short}` })}</p>
    </section>
  );
}
