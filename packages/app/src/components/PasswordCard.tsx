import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { BackStep } from "../back-steps.ts";
import { PASSWORD, passwordLengthProblem } from "@chessroyale/core";
import { t, told } from "../i18n/index.ts";
import { useKeyboardRoom } from "../keyboard-room.ts";
import { account, askForPassword, savePassword, signOut } from "../account.ts";
import { useAccount } from "../screens/Profile.tsx";
import { Fit } from "./Fit.tsx";

/**
 * Setting or changing the account's password (Eric, Dec 24): from Settings, and offered after signing in with an emailed code, which is how
 * a forgotten one is replaced (the server takes a new one without the old for PASSWORD.freshMinutes after a sign-in). Every other browser
 * is signed out. Never over a game, and its X always closes it (Settings has the way back).
 */
export function PasswordCard() {
  const { passwording, profile } = useAccount();
  return passwording && profile?.user.signedIn ? <Card name={profile.user.name} has={!!profile.user.password} fresh={passwording === "fresh"} /> : null;
}

function Card({ name, has, fresh }: { name: string; has: boolean; fresh: boolean }) {
  /** The account it opened for, and saves to. */
  const [user] = useState(() => account().profile?.user.id);
  const [old, setOld] = useState(has && !fresh);
  const [now, setNow] = useState("");
  const [next, setNext] = useState("");
  const [bad, setBad] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** This browser signed in too long ago for an account with no password: the button signs out instead. */
  const [again, setAgain] = useState(false);
  const close = () => askForPassword(null);
  const box = useRef<HTMLFormElement>(null);
  useKeyboardRoom(box);
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  const save = async () => {
    if (busy) return;
    // (Open till it's signed out, its button greyed: Dec 30.)
    if (again) {
      setBusy(true);
      return signOut()
        .then(close, (e: Error) => setBad(told("signin", e.message)))
        .finally(() => setBusy(false));
    }
    const short = passwordLengthProblem(next);
    if (old && !now) return setBad(t("signin.up.noNow"));
    if (short) return setBad(told("signin", short));
    setBusy(true);
    setBad(null);
    try {
      await savePassword(user, next, old ? now : null);
      close();
    } catch (e) {
      // (The code's 15 minutes are over: the password it has is needed after all.)
      if ((e as { needsNow?: boolean }).needsNow) setOld(true);
      if ((e as { signAgain?: boolean }).signAgain) setAgain(true);
      setBad(told("signin", (e as Error).message));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div class="fd-sheet-scrim su-scrim" onClick={(e) => e.target === e.currentTarget && close()}>
      <BackStep onClose={close} />
      <form
        ref={box}
        class="fd-sheet su-card confirm-email password-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pw-title"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <button type="button" class="fd-icon-btn su-close" aria-label={t("common.close")} onClick={close}>
          ✕
        </button>
        <h2 id="pw-title" class="su-title">
          <Fit k={has ? "signin.card.change" : "signin.card.set"} />
        </h2>
        <p class="fd-sub su-body">{t("signin.card.why")}</p>
        {/* (For the browser's password manager: which account the password is for.) */}
        <input type="text" name="username" autoComplete="username" value={name} readOnly hidden />
        {old && (
          <input class="signin-field" type="password" autoComplete="current-password" placeholder={t("signin.card.now")} aria-label={t("signin.card.now")} value={now} onInput={(e) => setNow(e.currentTarget.value)} />
        )}
        <input class="signin-field" type="password" autoComplete="new-password" placeholder={t("signin.card.next", { n: PASSWORD.min })} aria-label={t("signin.card.next", { n: PASSWORD.min })} value={next} onInput={(e) => setNext(e.currentTarget.value)} />
        <p class={`signin-line${bad ? " bad" : ""}`} role="status">
          {bad ?? ""}
        </p>
        <button type="submit" class="fd-btn primary" disabled={busy}>
          <Fit k={again ? "signin.signOut" : "signin.card.save"} />
        </button>
      </form>
    </div>
  );
}
