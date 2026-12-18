import { useState } from "react";
import { Sheet } from "./Sheet";
import { StravaButton } from "./StravaButton";
import { IApple, IGoogle, IMail } from "./Icons";
import { setState, useApp } from "../lib/store";
import { sendEmailCode, signInOAuth, verifyEmailCode } from "../lib/actions";
import { appleEnabled } from "../lib/supabase";
import { platform } from "../lib/platform";
import { fmt } from "../i18n";

export function AuthSheet() {
  const { t } = useApp();
  const [email, setEmail] = useState(""), [sent, setSent] = useState(false), [code, setCode] = useState(""), [busy, setBusy] = useState(false);
  const close = () => setState({ sheet: null });
  // Apple requires "Sign in with Apple" next to other social logins in the iOS app.
  const showApple = appleEnabled || platform === "ios";
  return (
    <Sheet title={t.signInTitle} onClose={close}>
      <p className="muted">{t.signInText}</p>
      <div className="stack">
        <StravaButton label={t.withStrava} mode="login" wide />
        <button className="btn light wide" onClick={() => void signInOAuth("google")}><IGoogle />{t.withGoogle}</button>
        {showApple && <button className="btn light wide" onClick={() => void signInOAuth("apple")}><IApple />{t.withApple}</button>}
      </div>
      <div className="or"><span>{t.or}</span></div>
      {!sent ? (
        <form className="stack" onSubmit={async e => { e.preventDefault(); setBusy(true); setSent(await sendEmailCode(email.trim())); setBusy(false); }}>
          <input type="email" required autoComplete="email" inputMode="email" placeholder={t.emailPh} value={email} onChange={e => setEmail(e.target.value)} />
          <button className="btn ghost wide" disabled={busy}><IMail />{t.sendCode}</button>
        </form>
      ) : (
        <form className="stack" onSubmit={async e => { e.preventDefault(); setBusy(true); await verifyEmailCode(email.trim(), code.trim()); setBusy(false); }}>
          <p className="muted">{fmt(t.codeSent, { email })}</p>
          <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,8}" placeholder={t.codePh} value={code} onChange={e => setCode(e.target.value)} />
          <button className="btn primary wide" disabled={busy}>{t.verify}</button>
        </form>
      )}
    </Sheet>
  );
}
