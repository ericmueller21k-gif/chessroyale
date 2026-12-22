import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { AGE_STEP_LINE, MONTHS, SIGN_IN, TOO_YOUNG_LINE, birthYears, cleanCode, pausedLine } from "@chessroyale/core";
import { account, answerAge, dropPendingSignIn, onAccountChange, sendEmailCode, signInWithGoogle, takeSignInNote, verifyEmailCode, type EmailChoices } from "../account.ts";
import { BUSY_STEP } from "../loadbar.ts";
import { useServerStatus } from "../status.ts";
import { TurnstileCheck } from "./TurnstileCheck.tsx";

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
  failed?: boolean;
  /** What signing in is for, in the box's heading ("play online": "Sign in to play online"); none: a plain "Sign in" (Settings, the profile). */
  title?: string;
  /** The view it opens at: Sign in, or Sign up (the sign-up prompt's Sign up, Dec 2). */
  start?: "in" | "up";
  /**
   * Every view the same size (the landing, where the guest button sits below): the box keeps room for its tallest view, Sign in's age
   * question with the email boxes (`Reserve`), so the question coming up moves nothing (eric.md, "nothing shifts"; the #1130 delta review).
   */
  steady?: boolean;
  /**
   * One way in (the landing, Eric, Dec 3: "why is there 2 sign in buttons"): no Sign in / Sign up switch, the heading "Sign in or sign up".
   * Google and the emailed code already make an account for someone new. On a device that hasn't answered the age question, a tap on
   * either asks it before anything is sent (AGE_STEP_LINE; Dec 4, the review of #1225, S5), so a too-young answer leaves us no email.
   * "I already have an account" under the question goes on without it, as Sign in has since Nov 12; the server then asks only if the
   * email or Google account turns out to have no account. docs/decisions/2026-12-04-landing-review-fixes.md.
   */
  oneWay?: boolean;
  /**
   * Under the ways in, inside the view (the landing's "Play as a guest", Dec 3): it shares the kept room with the age question, so the
   * box has no empty space under the ways in and the step after moves nothing. Shown on every step, the question's and a too-young device's too.
   */
  after?: () => ComponentChildren;
};

/**
 * The two email boxes (Dec 2; docs/decisions/2026-12-02-email-choices.md), shown wherever the next step can make an account: under the ways
 * in once the age question is answered (Sign up's, and Sign in's too then), and with the question a sign-in waits on (an email or Google
 * account new to us, from the Sign in view: the #1130 review's 2). The first starts ticked only in the US (the server's `updatesTicked`), the
 * second never.
 */
export const EMAIL_BOXES = {
  updates: "Email me about my account, fair play (like points returned after a cheater is caught) and game updates.",
  offers: "Email me about events, sponsors and offers.",
} as const;

/** The Sign up view's heading: the age question itself, as neutral as before (no age mentioned). */
export const SIGN_UP_ASK = "Sign up: when were you born?";

/**
 * Signing in, wherever it's offered (Eric, Nov 12: "put a sign in already [first], and then below that... a sign up button, and
 * then... your age thing"). Sign in comes first, with no question: Google, or a 6-digit code sent to your email. Below it, Sign
 * up asks "when were you born?" before the account is made, then offers the same two ways. A sign-in the server can't finish
 * without the answer (an email or Google account with no account yet, or an account from before the question) asks it then
 * (AGE_STEP_LINE), and the answer finishes it. A device that answered "too young" gets a friendly line instead, Sign in included.
 * Both views are the same height (the question's rows wrap as the email's do), so switching moves nothing; `steady` keeps the
 * question a sign-in waits on (with the email boxes) the same height too. `next` is where Google sends you back to. See docs/decisions/2026-11-12-signin-without-age.md and 2026-10-16-age-gate-and-real-money.md.
 */
export function SignIn(props: SignInProps) {
  const [, rerender] = useState(0);
  useEffect(() => onAccountChange(() => rerender((n) => n + 1)), []);
  const [view, setView] = useState<"in" | "up">(props.oneWay ? "in" : (props.start ?? "in"));
  // (The email boxes live here, so the question's and the ways in's are the same two.)
  const [emails, setEmails] = useState<EmailChoices>(() => ({ updates: !!account().config?.updatesTicked, offers: false }));
  const boxes = { value: emails, set: setEmails };
  const { age, pending, inLine } = account();
  // (One way in: the way tapped on a device that hasn't answered, held while the question shows; `skip`: "I already have an account";
  // `asked`: the question has shown here, with the email boxes under it, so the ways in don't show them again once it's answered.)
  const [first, setFirst] = useState<FirstWay | null>(null);
  const [skip, setSkip] = useState(false);
  const [asked, setAsked] = useState(false);
  const Heading = props.title || props.oneWay ? "h2" : "h3";
  // (`steady`: the box never gets shorter than it has been. The views on screen and the kept room take the tallest's height; with a
  // view's `after` (the landing's guest link) the first step can be the tallest, so its height is kept for the steps after it, a
  // too-young answer's line included.)
  const stack = useRef<HTMLDivElement>(null);
  const [floor, setFloor] = useState(0);
  useLayoutEffect(() => {
    const el = stack.current;
    if (!props.steady || !el) return;
    const ro = new ResizeObserver(() => setFloor((f) => Math.max(f, el.offsetHeight)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [props.steady]);
  const young = (
    <>
      {(props.title || props.oneWay) && <h2 class="signin-title">Online play needs an account</h2>}
      <p class="signin-young" role="status">
        {TOO_YOUNG_LINE}
      </p>
      {props.after?.()}
    </>
  );
  if (age === "under" && !props.steady) return young;
  const up = view === "up";
  // (A sign-in waiting for the answer asks first, whichever view; Sign up asks before anything else, until it's answered; one way in
  // asks as a way is tapped.)
  const waiting = age === "ok" ? null : first;
  const ask = pending || waiting ? AGE_STEP_LINE : up && age !== "ok" ? SIGN_UP_ASK : null;
  const verb = up ? "Sign up" : "Sign in";
  const heading = props.oneWay ? "Sign in or sign up" : verb;
  const title = `${heading}${props.title ? ` to ${props.title}` : ""}`;
  // (The way held goes on: Google with the boxes as they are now, or the email's send.)
  const goOn = (way: FirstWay, choices?: EmailChoices) => {
    setFirst(null);
    if (way.kind === "google") signInWithGoogle(props.next, choices);
    else way.send();
  };
  // (One way in's links under the question: the way out it lacked (the review of #1225, S1). Google's "pick your account again" sits
  // in the same row, so the question is no taller than the code's step and the box keeps the size Eric approved.)
  const links = props.oneWay && (
    <div class="signin-links">
      {pending?.kind === "google" && <span class="muted small">{GOOGLE_AGAIN}</span>}
      {waiting && !pending && (
        <button
          type="button"
          class="link-btn"
          onClick={() => {
            setSkip(true);
            goOn(waiting);
          }}
        >
          {HAVE_ACCOUNT}
        </button>
      )}
      <button
        type="button"
        class="link-btn"
        onClick={() => {
          dropPendingSignIn();
          setFirst(null);
        }}
      >
        {pending?.kind === "email" ? "Use a different email" : "Back"}
      </button>
    </div>
  );
  const switchRow = (
    <div class="signin-switch">
      <span class="muted">{up ? "Have an account?" : "New to HunChess?"}</span>
      <button
        type="button"
        class="btn btn-secondary"
        onClick={() => {
          dropPendingSignIn();
          setView(up ? "in" : "up");
        }}
      >
        {up ? "Sign in" : "Sign up"}
      </button>
    </div>
  );
  // (The ways in stay drawn, unseen, under the question a tapped way waits on, so the address typed is still there after the answer.)
  const options = !(ask && !waiting) && (
    <div key="ways" class={`signin-view${waiting ? " signin-reserve" : ""}`} aria-hidden={waiting ? "true" : undefined} inert={!!waiting}>
      <Heading class="signin-title">{title}</Heading>
      <SignInOptions
        {...props}
        verb={props.oneWay ? "Continue" : verb}
        emails={age === "ok" ? boxes : undefined}
        boxesShown={!asked}
        askFirst={props.oneWay && age !== "ok" && !skip ? (way) => (setAsked(true), setFirst(way)) : undefined}
      />
      {props.after?.()}
      {props.steady && !props.oneWay && switchRow}
    </div>
  );
  // (`steady`, the landing: the switch sits right under the view on screen, and each unseen view keeps a copy of it, so the room kept for
  // the tallest view falls below the switch, never between the ways in and it. Dec 3, Eric: no empty space inside the sign-in.)
  return (
    <div class="signin-box">
      <div class="signin-stack" ref={stack} style={floor ? { minHeight: `${floor}px` } : undefined}>
        {age === "under" ? (
          <div key="young" class="signin-view">
            {young}
          </div>
        ) : (
          <>
            {ask && (
              <div key="ask" class="signin-view">
                {/* (The account waited for: the line in the question's place, whose room stays.) */}
                <Heading class="signin-title">
                  <span class="signin-stack">
                    <span id="signin-ask" class={inLine ? "signin-reserve" : undefined}>
                      {ask}
                    </span>
                    {inLine && <InLine />}
                  </span>
                </Heading>
                <AgeQuestion
                  key={pending ? pending.kind : waiting ? "first" : "up"}
                  again={pending?.kind === "google" && !props.oneWay}
                  emails={pending || waiting ? boxes : undefined}
                  onOk={waiting && !pending ? () => goOn(waiting, emails) : undefined}
                />
                {links}
                {props.oneWay && props.after?.()}
                {props.steady && !props.oneWay && switchRow}
              </div>
            )}
            {options}
            {props.steady && <Reserve Heading={Heading} oneWay={props.oneWay} after={props.after} heading={title} boxes={age === "ok" && !asked} />}
          </>
        )}
      </div>
      {!props.steady && !props.oneWay && switchRow}
    </div>
  );
}

/** A sign-in that went through, its account waited for while the servers are busy: the loading screen's own words (account.ts `inLine`). */
const InLine = () => <span role="status">{BUSY_STEP[1]}</span>;

/** One way in's link under the question a tapped way waits on: on without the question, as Sign in (Nov 12). */
export const HAVE_ACCOUNT = "I already have an account";
/** Under the question a Google sign-in waits on: the answer goes back to Google. */
const GOOGLE_AGAIN = "Then pick your Google account again.";

/** The way in tapped on a device that hasn't answered the age question (one way in): Google, or the email's send, held until it has. */
type FirstWay = { kind: "google" } | { kind: "email"; send: () => void };

/**
 * The room the views need, in the same place as the view on screen and never seen (`steady`): Sign up's question (Sign in's height, as
 * the guard checks) and Sign in's age question for a Google account, with the email boxes and the line under them. Laid out as those
 * views are, so the box is the taller one's height at every width: Sign in's from 390 px wide (Continue in the month and year's row, the
 * boxes' words on four lines), the question's below that, where every view gets its room (measured: +15 px at 375, +73 at 360, +89 at
 * 320). Hidden from screen readers and taps; no labels, so nothing looks for them. `boxes`: the ways in show the email boxes (a device
 * that answered the question before this visit), so the code's step keeps their room too (the review of #1225, M3).
 */
function Reserve({ Heading, oneWay, after, heading, boxes }: { Heading: "h2" | "h3"; oneWay?: boolean; after?: () => ComponentChildren; heading: string; boxes: boolean }) {
  const none = { value: { updates: false, offers: false }, set: () => {} };
  return (
    <>
      {/* (The ways in with what's under them (`after`), at their tallest: so a step that's shorter keeps the box's size from the start,
          even on a load that opens at the question. No labels or names here, so nothing looks for it.) */}
      {after && (
        <div class="signin-view signin-reserve" aria-hidden="true" inert>
          <Heading class="signin-title">{heading}</Heading>
          {/* (As its tallest, the code's step: the code, its button, the two links and the line saying where it went.) */}
          <div class="signin-options">
            <button type="button" tabIndex={-1} class="btn btn-google">
              <GoogleG /> Continue with Google
            </button>
            <div class="signin-row">
              <input type="text" tabIndex={-1} placeholder="6-digit code" />
              <button type="button" tabIndex={-1} class="btn btn-primary">
                Continue
              </button>
            </div>
            <div class="signin-links">
              <button type="button" tabIndex={-1} class="link-btn">
                Send a new code
              </button>
              <button type="button" tabIndex={-1} class="link-btn">
                Use a different email
              </button>
            </div>
            {boxes && <EmailBoxes {...none} reserve />}
            <p class="muted small signin-msg">We sent a code to your.name@example.com. It works for {SIGN_IN.codeMinutes} minutes.</p>
          </div>
          {after()}
        </div>
      )}
      {/* (Sign up's question: never asked with one way in.) */}
      {!oneWay && (
        <div class="signin-view signin-reserve" aria-hidden="true" inert>
          <Heading class="signin-title">{SIGN_UP_ASK}</Heading>
          <AgeQuestion again={false} reserve />
          <ReserveSwitch />
        </div>
      )}
      <div class="signin-view signin-reserve" aria-hidden="true" inert>
        <Heading class="signin-title">{AGE_STEP_LINE}</Heading>
        <AgeQuestion again={!oneWay} reserve emails={none} />
        {/* (One way in: the question's row of links at its widest, Google's line and Back, and what's under the ways in, as on screen.) */}
        {oneWay && (
          <div class="signin-links">
            <span class="muted small">{GOOGLE_AGAIN}</span>
            <button type="button" tabIndex={-1} class="link-btn">
              Back
            </button>
          </div>
        )}
        {oneWay && after?.()}
        {!oneWay && <ReserveSwitch />}
      </div>
    </>
  );
}

/** The switch's room in an unseen view (its words and button, for their height; nothing to tap). */
function ReserveSwitch() {
  return (
    <div class="signin-switch">
      <span class="muted">Have an account?</span>
      <span class="btn btn-secondary">Sign in</span>
    </div>
  );
}

/** The email boxes' choices and their setter (SignIn keeps them). */
type Boxes = { value: EmailChoices; set: (c: EmailChoices) => void };

/** The two email boxes, under whatever can make an account next (EMAIL_BOXES). */
function EmailBoxes({ value, set, reserve }: Boxes & { reserve?: boolean }) {
  return (
    <div class="signin-emails">
      <label class="signin-check">
        <input type="checkbox" tabIndex={reserve ? -1 : undefined} checked={value.updates} onChange={(e) => set({ ...value, updates: e.currentTarget.checked })} />
        <span>{EMAIL_BOXES.updates}</span>
      </label>
      <label class="signin-check">
        <input type="checkbox" tabIndex={reserve ? -1 : undefined} checked={value.offers} onChange={(e) => set({ ...value, offers: e.currentTarget.checked })} />
        <span>{EMAIL_BOXES.offers}</span>
      </label>
    </div>
  );
}

/**
 * The age question: a birth month and year, nothing chosen to start with and no age mentioned, so the answer can't
 * be steered (the box's heading asks it). It's checked on this device; only the answer goes to the server, and "too young"
 * sticks. `again`: a Google sign-in waits for it, and goes back to Google once it's answered. `emails`: a sign-in waits for it,
 * which may make an account: the email boxes under it, sent as that sign-in goes again. `reserve`: the unseen copy that keeps its room
 * (no labels, no note). `onOk`: an "old enough" answer reached the server (one way in: the way tapped goes on).
 */
function AgeQuestion({ again, emails, reserve, onOk }: { again: boolean; emails?: Boxes; reserve?: boolean; onOk?: () => void }) {
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [busy, setBusy] = useState(false);
  // (Back after a refused sign-in: why, until it's answered.)
  const [msg, setMsg] = useState<string | null>(reserve ? null : account().ageNote);
  const answer = () => {
    setBusy(true);
    setMsg(null);
    answerAge(Number(month), Number(year), emails?.value)
      .then((age) => void (age === "ok" && onOk?.()))
      .catch((e: unknown) => setMsg((e as Error).message))
      .finally(() => setBusy(false));
  };
  const go = (
    <button type="button" class="btn btn-primary" disabled={busy || !month || !year} onClick={answer}>
      Continue
    </button>
  );
  // (With the boxes, Continue joins the month and the year in one row, so the view keeps Sign in's size: eric.md, "nothing shifts".)
  return (
    <div class="signin-options">
      <div class={`signin-row signin-born${emails ? " signin-born-go" : ""}`} role={reserve ? undefined : "group"} aria-labelledby={reserve ? undefined : "signin-ask"}>
        <select aria-label={reserve ? undefined : "Birth month"} value={month} onChange={(e) => setMonth(e.currentTarget.value)}>
          <option value="">Month</option>
          {MONTHS.map((m, i) => (
            <option key={m} value={String(i + 1)}>
              {m}
            </option>
          ))}
        </select>
        <select aria-label={reserve ? undefined : "Birth year"} value={year} onChange={(e) => setYear(e.currentTarget.value)}>
          <option value="">Year</option>
          {birthYears(new Date()).map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </select>
        {emails && go}
      </div>
      {!emails && go}
      {emails && <EmailBoxes {...emails} />}
      {again && <p class="muted small signin-msg">{GOOGLE_AGAIN}</p>}
      {msg && <p class="muted small signin-msg">{msg}</p>}
    </div>
  );
}

/**
 * Google, or a code sent to your email (6 digits, or a long one: `long`); `verb` names the code's button ("Sign in", "Sign up" in that view, "Continue" with
 * one way in, which is both). `emails`: the age question is answered, so either may make an account: the email boxes under them (`boxesShown`;
 * not again when they were just shown with the question), sent with the code's check or the trip to Google. `askFirst`: one way in on a
 * device that hasn't answered: a tap on Google or "Email me a code" hands the way over instead of going, and the box asks first.
 */
function SignInOptions({ google, email, next, failed, verb, emails, boxesShown, askFirst }: SignInProps & { verb: string; emails?: Boxes; boxesShown: boolean; askFirst?: (way: FirstWay) => void }) {
  // (A sign-in that waited for the age answer and didn't finish: why, with its address back in the box.)
  const [note] = useState(takeSignInNote);
  const [address, setAddress] = useState(note?.email ?? "");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  // (The emailed code is a long one: the server makes those past the address's wrong codes for the day, and says so as it sends one or
  // refuses a check. The field takes either form whatever it said (the delta review of #1193, S1: a stranger's wrong codes can turn the
  // owner's next code long while the 6-digit field is open): what's typed or pasted is read as long once it has a letter or more than 6
  // characters without the dash and spaces, and Sign in takes 6 digits or a long code's length. Typed or pasted, dash and all.)
  const [long, setLong] = useState(false);
  const codeName = long ? `${SIGN_IN.longLength}-character code` : "6-digit code";
  const readsLong = (typed: string) => long || /[a-z]/i.test(typed) || typed.replace(/[\s-]/g, "").length > 6;
  const codeReady = /^\d{6}$/.test(code) || code.length === SIGN_IN.longLength;
  // ("Send a new code" shows greyed for SIGN_IN.resendSeconds after a send, as the server refuses one sooner: eric.md, "nothing hidden".)
  const [sentAt, setSentAt] = useState<number | null>(null);
  const [, tick] = useState(0);
  const resendMs = SIGN_IN.resendSeconds * 1000;
  const inGap = sentAt !== null && Date.now() - sentAt < resendMs;
  useEffect(() => {
    if (sentAt === null) return;
    const t = setTimeout(() => tick((n) => n + 1), Math.max(0, sentAt + resendMs - Date.now()) + 50);
    return () => clearTimeout(t);
  }, [sentAt]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(note?.message ?? (failed ? "Google sign-in didn't work. Try again, or use your email." : null));
  // (PAUSE_SIGNIN, Dec 3: the ways in show greyed with the line, nothing hidden. Turnstile's check, while the server has it on: its
  // token goes with the code's start, and each try starts a new check.)
  const paused = useServerStatus().paused.includes("signin");
  const { inLine } = account();
  const siteKey = account().config?.turnstile ?? null;
  const [check, setCheck] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  // (`fn` may answer the line to show: the server's, when it sent nothing new; else `ok`. The last line keeps its room, unseen, while busy.)
  const run = async (fn: () => Promise<string | void>, ok?: string) => {
    setBusy(true);
    try {
      setMsg((await fn()) || ok || null);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  // (Email me a code, and the code view's Send a new code: the same request. A new code empties the field.)
  const send = () =>
    void run(async () => {
      try {
        const sent = await sendEmailCode(address, check);
        setLong(sent.long);
        setCode("");
        setCodeSent(true);
        setSentAt(Date.now());
        return sent.kept ?? undefined;
      } finally {
        if (siteKey) setRound((r) => r + 1);
      }
    }, `We sent a code to ${address}. It works for ${SIGN_IN.codeMinutes} minutes.`);
  const sendBlocked = busy || paused || (!!siteKey && !check);
  return (
    <div class="signin-options">
      {google && (
        <button type="button" class="btn btn-google" disabled={paused} onClick={() => (askFirst ? askFirst({ kind: "google" }) : signInWithGoogle(next, emails?.value))}>
          <GoogleG /> Continue with Google
        </button>
      )}
      {/* (Above both of the email's views, so a new code can be sent from the code view too and switching views moves nothing.) */}
      {email && siteKey && <TurnstileCheck siteKey={siteKey} round={round} onToken={setCheck} />}
      {email &&
        (codeSent ? (
          <>
            <div class="signin-row">
              <input
                inputMode={long || code.length > 6 || /\D/.test(code) ? "text" : "numeric"}
                autoComplete="one-time-code"
                autoCapitalize={long ? "characters" : undefined}
                spellcheck={false}
                placeholder={codeName}
                aria-label={codeName}
                value={code}
                onInput={(e) => {
                  // (Cleaned as the server reads it; set on the field too, as a character left out changes nothing to redraw.)
                  const clean = cleanCode(e.currentTarget.value, readsLong(e.currentTarget.value));
                  e.currentTarget.value = clean;
                  setCode(clean);
                }}
              />
              <button
                type="button"
                class="btn btn-primary"
                disabled={busy || paused || !codeReady}
                onClick={() =>
                  void run(async () => {
                    try {
                      await verifyEmailCode(address, code, emails?.value);
                    } catch (e) {
                      if ((e as { long?: boolean }).long) setLong(true);
                      throw e;
                    }
                  })
                }
              >
                {verb}
              </button>
            </div>
            <div class="signin-links">
              <button type="button" class="link-btn" disabled={sendBlocked || inGap} onClick={send}>
                Send a new code
              </button>
              <button type="button" class="link-btn" onClick={() => (setCodeSent(false), setCode(""), setMsg(null))}>
                Use a different email
              </button>
            </div>
          </>
        ) : (
          <>
            <div class="signin-row signin-email">
              <input type="email" autoComplete="email" placeholder="you@example.com" aria-label="Email" value={address} onInput={(e) => setAddress(e.currentTarget.value)} />
              <button
                type="button"
                class="btn btn-secondary"
                disabled={sendBlocked || !address.includes("@")}
                onClick={() => (askFirst ? askFirst({ kind: "email", send }) : send())}
              >
                Email me a code
              </button>
            </div>
          </>
        ))}
      {paused && <p class="muted small signin-msg">{pausedLine("signin")}</p>}
      {emails && boxesShown && <EmailBoxes {...emails} />}
      {(msg || inLine) && (
        <p class="muted small signin-msg signin-stack">
          {msg && <span class={busy || inLine ? "signin-reserve" : undefined}>{msg}</span>}
          {inLine && <InLine />}
        </p>
      )}
    </div>
  );
}
