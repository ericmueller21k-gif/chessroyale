import { useLayoutEffect, useState } from "preact/hooks";
import { CONFIRM_EMAIL_LINES as L, PASSWORD_CARD_LINES, SIGN_IN, SIGN_UP_LINES } from "@chessroyale/core";
import { account, askForEmailCode, confirmEmail, sendEmailCode, signOut } from "../account.ts";
import { useAccount } from "../screens/Profile.tsx";
import { FdButton } from "./FrontDoor.tsx";
import { CodeInput, looksLikeEmail, useCodeField } from "./SignIn.tsx";
import { TurnstileCheck } from "./TurnstileCheck.tsx";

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
  // (Asked for the account's password, unless it was just made: `was`. The server says when that's too long ago.)
  const [ask, setAsk] = useState(has && !was);
  const [now, setNow] = useState("");
  const [address, setAddress] = useState(first);
  const [msg, setMsg] = useState<{ text: string; good?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  /** This browser signed in too long ago for an account with no password: the button signs out instead. */
  const [again, setAgain] = useState(false);
  const [check, setCheck] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const siteKey = account().config?.turnstile ?? null;
  const code = useCodeField(was);
  const close = () => askForEmailCode(null);
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      if ((e as { long?: boolean }).long) code.setLong(true);
      if ((e as { needsNow?: boolean }).needsNow) setAsk(true);
      if ((e as { signAgain?: boolean }).signAgain) setAgain(true);
      setMsg({ text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };
  const send = () => {
    if (!looksLikeEmail(address)) return setMsg({ text: SIGN_UP_LINES.badEmail });
    void run(async () => {
      try {
        const r = await sendEmailCode(address.trim(), check);
        code.sent(r.long);
        setMsg({ text: r.kept ?? L.sent, good: true });
      } finally {
        if (siteKey) setRound((n) => n + 1);
      }
    });
  };
  return (
    <div class="fd-sheet-scrim su-scrim" onClick={(e) => e.target === e.currentTarget && close()}>
      <form
        class="fd-sheet su-card confirm-email"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ce-title"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (again) {
            close();
            return void signOut();
          }
          if (!code.ready || busy) return;
          if (ask && !now) return setMsg({ text: SIGN_UP_LINES.noNow });
          void run(() => confirmEmail(address.trim(), code.value, ask ? now : null).then(close));
        }}
      >
        <button type="button" class="fd-icon-btn su-close" aria-label="Close" onClick={close}>
          ✕
        </button>
        <h2 id="ce-title" class="su-title">
          {L.title}
        </h2>
        <p class="fd-sub su-body">{L.why}</p>
        <input class="signin-field" type="email" autoComplete="email" placeholder="Email" aria-label="Email" value={address} onInput={(e) => setAddress(e.currentTarget.value)} />
        <FdButton disabled={busy || code.inGap || (!!siteKey && !check)} onClick={send}>
          {code.wasSent ? "Send a new code" : "Email me a code"}
        </FdButton>
        <CodeInput code={code} class="signin-field" />
        {ask && (
          <input class="signin-field" type="password" autoComplete="current-password" placeholder={PASSWORD_CARD_LINES.now} aria-label={PASSWORD_CARD_LINES.now} value={now} onInput={(e) => setNow(e.currentTarget.value)} />
        )}
        {siteKey && <TurnstileCheck siteKey={siteKey} round={round} onToken={setCheck} />}
        <p class={`signin-line${msg && !msg.good ? " bad" : ""}`} role="status">
          {msg?.text ?? (code.wasSent ? L.sent : `A code works for ${SIGN_IN.codeMinutes} minutes.`)}
        </p>
        <button type="submit" class="fd-btn primary" disabled={busy || (!code.ready && !again)}>
          {again ? "Sign out" : "Confirm"}
        </button>
      </form>
    </div>
  );
}
