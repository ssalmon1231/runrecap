import { setLang, setState, setUnits, useApp } from "../lib/store";
import { clearDevice, deleteAccount, disconnectStrava, signOut, syncStrava } from "../lib/actions";
import { cloudEnabled } from "../lib/supabase";
import { isNative, SITE_URL } from "../lib/platform";
import { ImportButton } from "../components/ImportButton";
import { PoweredByStrava, StravaButton } from "../components/StravaButton";
import { toast } from "../lib/store";
import { fmt } from "../i18n";

export function ProfilePage() {
  const { t, lang, mi, records, session, profile, syncing } = useApp();
  const connected = !!profile?.strava_connected;
  const last = profile?.strava_last_synced_at ? new Date(profile.strava_last_synced_at).toLocaleString(lang === "vi" ? "vi-VN" : "en-US") : t.never;
  const email = session?.user.email || "";
  const shownEmail = /@users\.runrecap\.site$/.test(email) ? "Strava" : email;
  const site = isNative ? SITE_URL : "..";

  return (
    <div className="page">
      <header className="page-head"><h1>{t.tabs.profile}</h1></header>

      <section className="card">
        <h3>{t.account}</h3>
        {!cloudEnabled ? <p className="muted">{t.cloudOff}</p> : session ? (
          <div className="who">
            {profile?.avatar_url ? <img src={profile.avatar_url} alt="" /> : <span className="avatar">{(profile?.display_name || "R")[0]}</span>}
            <div><b>{profile?.display_name || shownEmail}</b><small className="muted">{t.signedInAs} · {shownEmail}</small></div>
          </div>
        ) : (
          <>
            <p className="muted">{t.signInText}</p>
            <button className="btn primary wide" onClick={() => setState({ sheet: "auth" })}>{t.signIn}</button>
          </>
        )}
      </section>

      {cloudEnabled && session && (
        <section className="card">
          <h3>{t.stravaTitle}</h3>
          {connected ? (
            <>
              <p><span className="dot-on" /> {t.stravaOn}</p>
              <small className="muted">{fmt(t.lastSync, { t: last })}</small>
              <div className="stack">
                <button className="btn ghost wide" disabled={syncing} onClick={() => void syncStrava()}>{syncing ? t.syncing : t.syncNow}</button>
                <button className="btn ghost wide" disabled={syncing} onClick={() => void syncStrava({ older: true })}>{t.loadOlder}</button>
                <button className="btn danger-ghost wide" onClick={() => { if (confirm(t.disconnectConfirm)) void disconnectStrava(confirm(t.purgeConfirm)); }}>{t.disconnect}</button>
              </div>
            </>
          ) : (
            <>
              <p className="muted">{t.stravaOff}</p>
              <StravaButton label={t.connectStrava} mode="link" wide />
            </>
          )}
          <PoweredByStrava text={t.poweredBy} />
        </section>
      )}

      <section className="card">
        <h3>{t.dataTitle}</h3>
        <p className="muted">{fmt(t.localCount, { n: records.length })}</p>
        <div className="stack">
          <ImportButton className="btn ghost wide" />
          <button className="btn danger-ghost wide" disabled={!records.length} onClick={async () => { if (confirm(t.clearConfirm)) { await clearDevice(); toast(t.cleared); } }}>{t.clearLocal}</button>
        </div>
      </section>

      <section className="card">
        <h3>{t.settings}</h3>
        <div className="field">{t.language}
          <div className="seg">{(["vi", "en"] as const).map(l => <button key={l} aria-checked={lang === l} onClick={() => setLang(l)}>{l === "vi" ? "Tiếng Việt" : "English"}</button>)}</div>
        </div>
        <div className="field">{t.units}
          <div className="seg">{[false, true].map(v => <button key={String(v)} aria-checked={mi === v} onClick={() => setUnits(v)}>{v ? t.mi : t.km}</button>)}</div>
        </div>
      </section>

      {cloudEnabled && session && (
        <section className="card">
          <div className="stack">
            <button className="btn ghost wide" onClick={() => void signOut(confirm(t.signOutClear))}>{t.signOut}</button>
            <button className="btn danger wide" onClick={() => { if (confirm(t.deleteConfirm)) void deleteAccount(); }}>{t.deleteAccount}</button>
          </div>
        </section>
      )}

      <footer className="links">
        <a href={`${site}/privacy.html`} target={isNative ? "_blank" : undefined} rel="noopener">{t.privacy}</a>
        {!isNative && <a href="..">{t.oldSite}</a>}
        <span>RunRecap 2.0 alpha</span>
      </footer>
    </div>
  );
}
