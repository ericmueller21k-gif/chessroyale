import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { PASSWORD, PLAYER_AGE, SIGN_IN, cleanCode, passwordLengthProblem } from "@chessroyale/core";
import { account, askWhose, claimAccount, onAccountChange, sendEmailCode, showClosed, signInWithGoogle, signInWithPassword, signUp, verifyEmailCode } from "../account.ts";
import { t, told, type Key } from "../i18n/index.ts";
import { rich } from "../i18n/rich.ts";
import { restLine } from "../rest-words.ts";
import { useRedrawOn } from "../hooks.ts";
import { useServerStatus } from "../status.ts";
import { useKeyboardRoom } from "../keyboard-room.ts";
import { Fit, useFitLines } from "./Fit.tsx";
import { TurnstileCheck, codeCheck, type SignInMsg } from "./TurnstileCheck.tsx";

const GoogleG = () => (
  <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

type SignInProps = {
  google: boolean;
  email: boolean;
  next?: string;
  /** Back from a Google sign-in that didn't work. */
  failed?: boolean;
  /** The lobby the account is for, in the heading ("Create your account to join lobby ABCDE"). */
  lobby?: string;
  /** The view it opens at: Create your account ("up", the default) or Sign in. */
  start?: "in" | "up";
  /** Under the box's own rows, on every view (the landing's "Play as a guest"). */
  after?: () => ComponentChildren;
};

/** Create your account; Sign in with a password; Sign in with an emailed code; whose the address just proven is (account.ts `claiming`). */
type View = "up" | "in" | "code" | "claim";

/** Whether a typed address can be one (the server decides: accounts.ts cleanEmail). */
export const looksLikeEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

/**
 * Making an account and signing in, wherever it's offered (Eric, Dec 24; docs/decisions/2026-12-24-sign-up.md): Continue with Google, or a
 * username and a password with an optional email. "I already have an account" is the same box for signing in: a username or email and its
 * password, Google, or a code by email, which is also the way back in for a forgotten password.
 *
 * Nothing shifts (eric.md): every view has the same rows, so the main button keeps its place (the director, Dec 24), and why something
 * didn't work takes the place of the line above it. The age and the terms are right under it, so they're on screen with it.
 */
export function SignIn({ google, email, next, failed, lobby, start, after }: SignInProps) {
  useRedrawOn(onAccountChange);
  const [chosen, setView] = useState<View>(start ?? "up");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [address, setAddress] = useState("");
  const [msg, setMsg] = useState<SignInMsg>(failed ? { text: t("signin.googleFailed") } : null);
  const [busy, setBusy] = useState(false);
  const bad = (text: string) => setMsg({ text });
  // (PAUSE_SIGNIN: every way in shows greyed, with the line. Turnstile's check, while the server has it on: its token goes with a sign-up,
  // a password and a code's start, and each try starts a new check.)
  const paused = useServerStatus().paused.includes("signin");
  const { inLine, config, claiming } = account();
  const view = claiming ? "claim" : chosen;
  // (No key to keep passwords with on this server: their fields show greyed, and Google and the emailed code still work.)
  const off = !!config && !config.passwords && (view === "up" || view === "in");
  const siteKey = config?.turnstile ?? null;
  const [check, setCheck] = useState<string | null>(null);
  const [stuck, setStuck] = useState(false);
  const [round, setRound] = useState(0);
  const code = useCodeField();
  const go = (v: View) => {
    askWhose(null);
    setView(v);
    setMsg(null);
    setPassword("");
    // (The email typed as the username comes along to the code's view.)
    if (v === "code" && !address && looksLikeEmail(name)) setAddress(name.trim());
  };
  const run = async (fn: () => Promise<void>, own = false) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      if ((e as { closed?: boolean }).closed) return showClosed((e as Error).message);
      if ((e as { long?: boolean }).long) code.setLong(true);
      // (The server's line, or a code's, in the language shown where it has words.)
      setMsg({ text: told("signin", (e as Error).message), own });
    } finally {
      setBusy(false);
    }
  };
  const checked = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } finally {
      if (siteKey) setRound((r) => r + 1);
    }
  };
  const send = () => {
    if (!looksLikeEmail(address)) return bad(t("signin.up.badEmail"));
    void run(() =>
      checked(async () => {
        const r = await sendEmailCode(address, check);
        code.sent(r.long);
        setMsg({ text: r.kept ?? t("signin.codeSent", { email: address.trim(), n: SIGN_IN.codeMinutes }), good: true });
      }),
    );
  };
  const submit = () => {
    if (busy || paused || off) return;
    if (view === "up") {
      if (!name.trim()) return bad(t("signin.up.noName"));
      const short = passwordLengthProblem(password);
      if (short) return bad(told("signin", short));
      if (address.trim() && !looksLikeEmail(address)) return bad(t("signin.up.badEmail"));
      return void run(() => checked(() => signUp({ name: name.trim(), password, email: address.trim() || null, turnstile: check })));
    }
    if (view === "in") {
      if (!name.trim()) return bad(t("signin.up.noWho"));
      if (!password) return bad(t("signin.up.noPassword"));
      return void run(() => checked(() => signInWithPassword(name.trim(), password, check)), true);
    }
    if (view === "claim") {
      if (claiming?.capped) return;
      if (!name.trim()) return bad(t("signin.up.claimEmpty"));
      return void run(() => claimAccount(name.trim()));
    }
    void run(() => verifyEmailCode(address, code.value), true);
  };
  // (An email typed as the username is no username: the field starts empty. One typed before the code was asked for comes along.)
  useEffect(() => {
    if (view === "claim" && looksLikeEmail(name)) setName("");
  }, [view]);
  const box = useRef<HTMLFormElement>(null);
  useKeyboardRoom(box);
  const Heading = lobby || after ? "h2" : "h3";
  const heading: Key =
    view === "claim"
      ? "signin.up.claimTitle"
      : view === "up"
        ? lobby
          ? "signin.up.join"
          : "signin.up.title"
        : view === "in"
          ? lobby
            ? "signin.up.joinIn"
            : "signin.up.signInTitle"
          : lobby
            ? "signin.up.joinCode"
            : "signin.up.codeTitle";
  // (In any language: smaller where the box is too narrow for it, and under 14 px two lines. Dec 26: with a lobby's code it was wider than a phone.)
  const title = t(heading, { code: lobby ?? "" });
  useFitLines(box, title, 14);
  const waitsForCheck = !!siteKey && !check;
  // (A password signs in without the check, but passing it allows more wrong tries an hour (server api.ts), so it shows once one is refused, until they type again.)
  const forCode = codeCheck(code, msg);
  const covers = view === "up" || (view === "code" ? forCode.covers : !!msg?.own);
  // (It says so over a refused sign-up too: nothing can be tried again until it has passed.)
  const stopped = stuck && waitsForCheck && (view === "up" || (view === "code" && forCode.said));
  const line = (claiming?.capped ? t("signin.up.claimCapped") : stopped ? t("signin.up.checkStuck") : msg?.text) ?? (view === "claim" ? "" : off ? t("signin.up.off") : view === "up" ? t("signin.up.emailWhy") : view === "in" ? "" : t("signin.up.codeHow"));
  return (
    <form
      ref={box}
      class="signin-box"
      noValidate
      // (Typed again after a refused password or code: the refusal goes, and with it the check over the button.)
      onInput={() => (view === "in" || view === "code") && msg && !msg.good && setMsg(null)}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Heading class="signin-title" data-fit="two">
        {title}
      </Heading>
      {google && view !== "claim" && (
        <button type="button" class="btn btn-google" disabled={paused} onClick={() => signInWithGoogle(next)}>
          <GoogleG /> <Fit k="signin.google" />
        </button>
      )}
      {view === "claim" ? (
        <>
          <p class={`signin-how${google ? "" : " short"}`}>{t("signin.up.claimHow")}</p>
          <input
            key="claim"
            class="signin-field"
            type="text"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellcheck={false}
            maxLength={16}
            placeholder={t("signin.up.username")}
            aria-label={t("signin.up.username")}
            disabled={claiming?.capped}
            value={name}
            onInput={(e) => setName(e.currentTarget.value)}
          />
        </>
      ) : view === "code" ? (
        <>
          <input key="code-email" class="signin-field" type="email" autoComplete="email" placeholder={t("signin.email")} aria-label={t("signin.email")} value={address} onInput={(e) => setAddress(e.currentTarget.value)} />
          <button type="button" class="btn btn-secondary" disabled={busy || paused || waitsForCheck || code.inGap} onClick={send}>
            <Fit k={code.wasSent ? "signin.newCode" : "signin.emailCode"} />
          </button>
          <CodeInput code={code} class="signin-field" />
        </>
      ) : (
        <>
          <input
            key="name"
            class="signin-field"
            type="text"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellcheck={false}
            maxLength={view === "up" ? 16 : 254}
            placeholder={view === "up" ? t("signin.up.username") : t("signin.up.who")}
            aria-label={view === "up" ? t("signin.up.username") : t("signin.up.who")}
            disabled={off}
            value={name}
            onInput={(e) => setName(e.currentTarget.value)}
          />
          <input
            key="password"
            class="signin-field"
            type="password"
            name="password"
            autoComplete={view === "up" ? "new-password" : "current-password"}
            placeholder={view === "up" ? t("signin.up.password", { n: PASSWORD.min }) : t("signin.passwordOnly")}
            aria-label={view === "up" ? t("signin.up.password", { n: PASSWORD.min }) : t("signin.passwordOnly")}
            disabled={off}
            value={password}
            onInput={(e) => setPassword(e.currentTarget.value)}
          />
          {view === "up" && email && (
            <input key="email" class="signin-field" type="email" name="email" autoComplete="email" placeholder={t("signin.up.email")} aria-label={t("signin.up.email")} disabled={off} value={address} onInput={(e) => setAddress(e.currentTarget.value)} />
          )}
        </>
      )}
      {/* (The row sign-up has its email's field in: the way back for a forgotten password, or out of another's.) */}
      {view === "in" && email && (
        <div class="signin-forgot">
          <span>
            <Fit k="signin.up.forgot" />
          </span>
          <button type="button" class="btn btn-secondary" disabled={paused} onClick={() => go("code")}>
            <Fit k="signin.emailCode" />
          </button>
        </div>
      )}
      {view === "claim" && (
        <div class="signin-forgot">
          <span>
            <Fit k="signin.up.claimNot" />
          </span>
          <button type="button" class="btn btn-secondary" disabled={busy || paused} onClick={() => void run(() => claimAccount(null))}>
            <Fit k="signin.up.claimNew" />
          </button>
        </div>
      )}
      <div class="signin-say">
        {siteKey && view !== "claim" && <TurnstileCheck siteKey={siteKey} round={round} covers={covers} onToken={(token, failed) => (setCheck(token), setStuck(!!failed))} />}
        <p class={`signin-line${claiming?.capped || stopped || (msg && !msg.good) ? " bad" : ""}`} role="status">
          <span class={!paused && !inLine && msg?.good ? "signin-sent" : undefined} title={msg?.good ? msg.text : undefined}>
            {paused ? restLine("signin") : inLine ? t("signin.busy") : line}
          </span>
        </p>
      </div>
      <button type="submit" class="btn btn-primary" disabled={busy || paused || off || (view === "up" && waitsForCheck) || (view === "code" && !code.ready) || (view === "claim" && !!claiming?.capped)}>
        <Fit k={view === "up" ? "signin.up.play" : "common.signIn"} />
      </button>
      <p class="signin-age">
        {rich("signin.up.agree", { terms: <a href="/terms">{t("signin.up.terms")}</a>, privacy: <a href="/privacy">{t("signin.up.privacy")}</a> }, { age: t("signin.up.age", { n: config?.minAge ?? PLAYER_AGE.min }) })}
      </p>
      <button type="button" class="link-btn signin-other" onClick={() => go(view === "in" ? "up" : "in")}>
        <Fit k={view === "up" ? "signin.up.have" : view === "in" ? "signin.up.none" : "signin.up.usePassword"} />
      </button>
      {after?.()}
    </form>
  );
}

/**
 * An emailed code's field: 6 digits, or a long code (SIGN_IN.longLength characters, past an address's wrong codes for the day), typed or
 * pasted with its dash and spaces. What's typed reads as long once it has a letter or more than 6 characters, whatever the server said
 * (the delta review of #1193, S1: a stranger's wrong codes can turn the owner's next code long while the field is open).
 */
export function useCodeField(sent: boolean | number = false, first = "", isLong = false) {
  const [value, setValue] = useState(first);
  const [long, setLong] = useState(isLong);
  // ("Send a new code" shows greyed for SIGN_IN.resendSeconds after a send, as the server refuses one sooner.)
  const [sentAt, setSentAt] = useState<number | null>(sent === false ? null : Date.now() - Number(sent === true ? 0 : sent));
  const [, tick] = useState(0);
  const resendMs = SIGN_IN.resendSeconds * 1000;
  useEffect(() => {
    if (sentAt === null) return;
    const t = setTimeout(() => tick((n) => n + 1), Math.max(0, sentAt + resendMs - Date.now()) + 50);
    return () => clearTimeout(t);
  }, [sentAt]);
  return {
    value,
    long,
    setLong,
    wasSent: sentAt !== null,
    inGap: sentAt !== null && Date.now() - sentAt < resendMs,
    ready: /^\d{6}$/.test(value) || value.length === SIGN_IN.longLength,
    /** A code is on its way (a new one empties the field). */
    sent: (isLong: boolean) => {
      setLong(isLong);
      setValue("");
      setSentAt(Date.now());
    },
    typed: (raw: string) => {
      const clean = cleanCode(raw, long || /[a-z]/i.test(raw) || raw.replace(/[\s-]/g, "").length > 6);
      setValue(clean);
      return clean;
    },
  };
}

/** The code's field, greyed until a code has been sent. */
export function CodeInput({ code, class: cls }: { code: ReturnType<typeof useCodeField>; class?: string }) {
  const label = code.long ? t("signin.codeLong", { n: SIGN_IN.longLength }) : t("signin.code6");
  return (
    <input
      key="code"
      class={cls}
      type="text"
      inputMode={code.long || code.value.length > 6 || /\D/.test(code.value) ? "text" : "numeric"}
      autoComplete="one-time-code"
      autoCapitalize={code.long ? "characters" : undefined}
      spellcheck={false}
      disabled={!code.wasSent}
      placeholder={label}
      aria-label={label}
      value={code.value}
      // (Set on the field too, as a character left out changes nothing to redraw.)
      onInput={(e) => (e.currentTarget.value = code.typed(e.currentTarget.value))}
    />
  );
}
