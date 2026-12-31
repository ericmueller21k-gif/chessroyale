import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { BackStep } from "../back-steps.ts";
import { SIGN_IN, TRADES } from "@chessroyale/core";
import { t, told } from "../i18n/index.ts";
import { useKeyboardRoom } from "../keyboard-room.ts";
import { account, askForEmailCode, confirmEmail, sendEmailCode, signOut } from "../account.ts";
import { useAccount } from "../screens/Profile.tsx";
import { FdButton } from "./FrontDoor.tsx";
import { CodeInput, looksLikeEmail, useCodeField } from "./SignIn.tsx";
import { TurnstileCheck, codeCheck, type SignInMsg } from "./TurnstileCheck.tsx";
import { Fit } from "./Fit.tsx";

/**
 * "Confirm your email" (Eric, Dec 24): a small card that takes the code sent to the address typed at sign-up, or adds an address from
 * Settings or ranked 1 v 1's line. Over the front door's pages and the town (FrontMenu.tsx), never a queue or a game, and its X always closes it (Settings has the way
 * back). The address joins the account only with its code.
 */
export function ConfirmEmail() {
  const { confirming, profile } = useAccount();
  return confirming ? <Card key={confirming.address} first={confirming.address} was={confirming.sent} has={!!profile?.user.password} /> : null;
}

function Card({ first, was, has }: { first: string; was: boolean; has: boolean }) {
  /** The account it opened for, and adds the address to. */
  const [user] = useState(() => account().profile?.user.id);
  // (Asked for the account's password, unless it was just made: `was`. The server says when that's too long ago.)
  const [ask, setAsk] = useState(has && !was);
  const [now, setNow] = useState("");
  const [address, setAddress] = useState(first);
  const [msg, setMsg] = useState<SignInMsg>(null);
  const [busy, setBusy] = useState(false);
  /** This browser signed in too long ago for an account with no password: the button signs out instead. */
  const [again, setAgain] = useState(false);
  const [check, setCheck] = useState<string | null>(null);
  const [stuck, setStuck] = useState(false);
  const [round, setRound] = useState(0);
  const siteKey = account().config?.turnstile ?? null;
  const code = useCodeField(was);
  const close = () => askForEmailCode(null);
  const box = useRef<HTMLFormElement>(null);
  useKeyboardRoom(box);
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  const run = async (fn: () => Promise<void>, own = false) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      if ((e as { long?: boolean }).long) code.setLong(true);
      if ((e as { needsNow?: boolean }).needsNow) setAsk(true);
      if ((e as { signAgain?: boolean }).signAgain) setAgain(true);
      setMsg({ text: told("signin", (e as Error).message), own });
    } finally {
      setBusy(false);
    }
  };
  const send = () => {
    if (!looksLikeEmail(address)) return setMsg({ text: t("signin.up.badEmail") });
    void run(async () => {
      try {
        const r = await sendEmailCode(address.trim(), check);
        code.sent(r.long);
        setMsg({ text: r.kept ?? t("signin.confirm.sent"), good: true });
      } finally {
        if (siteKey) setRound((n) => n + 1);
      }
    });
  };
  const forCode = codeCheck(code, msg);
  const stopped = stuck && forCode.said;
  return (
    <div class="fd-sheet-scrim su-scrim" onClick={(e) => e.target === e.currentTarget && close()}>
      <BackStep onClose={close} />
      <form
        ref={box}
        class="fd-sheet su-card confirm-email"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ce-title"
        noValidate
        // (Typed again after a refusal: it goes, and with it the check over the button. "Sign in again" stays.)
        onInput={() => msg && !msg.good && !again && setMsg(null)}
        onSubmit={(e) => {
          e.preventDefault();
          if (busy) return;
          // (Open till it's signed out, its button greyed: Dec 30.)
          if (again) {
            setBusy(true);
            return void signOut()
              .then(close, (e: Error) => setMsg({ text: told("signin", e.message) }))
              .finally(() => setBusy(false));
          }
          if (!code.ready) return;
          if (ask && !now) return setMsg({ text: t("signin.up.noNow"), own: true });
          void run(() => confirmEmail(user, address.trim(), code.value, ask ? now : null).then(close), true);
        }}
      >
        <button type="button" class="fd-icon-btn su-close" aria-label={t("common.close")} onClick={close}>
          ✕
        </button>
        <h2 id="ce-title" class="su-title">
          <Fit k="signin.confirm.title" />
        </h2>
        <p class="fd-sub su-body">{t(TRADES.enabled ? "signin.confirm.whyTrades" : "signin.confirm.why")}</p>
        <input class="signin-field" type="email" autoComplete="email" placeholder={t("signin.email")} aria-label={t("signin.email")} value={address} onInput={(e) => setAddress(e.currentTarget.value)} />
        <FdButton disabled={busy || code.inGap || (!!siteKey && !check)} onClick={send}>
          <Fit k={code.wasSent ? "signin.newCode" : "signin.emailCode"} />
        </FdButton>
        <CodeInput code={code} class="signin-field" />
        {ask && (
          <input class="signin-field" type="password" autoComplete="current-password" placeholder={t("signin.card.now")} aria-label={t("signin.card.now")} value={now} onInput={(e) => setNow(e.currentTarget.value)} />
        )}
        <div class="signin-say">
          {siteKey && <TurnstileCheck siteKey={siteKey} round={round} covers={forCode.covers && !again && !(code.ready && ask && !now)} onToken={(token, failed) => (setCheck(token), setStuck(!!failed))} />}
          <p class={`signin-line${stopped || (msg && !msg.good) ? " bad" : ""}`} role="status">
            {(stopped ? t("signin.confirm.checkStuck") : msg?.text) ?? (code.wasSent ? t("signin.confirm.sent") : t("signin.confirm.minutes", { n: SIGN_IN.codeMinutes }))}
          </p>
        </div>
        <button type="submit" class="fd-btn primary" disabled={busy || (!code.ready && !again)}>
          <Fit k={again ? "signin.signOut" : "signin.confirm.go"} />
        </button>
      </form>
    </div>
  );
}
