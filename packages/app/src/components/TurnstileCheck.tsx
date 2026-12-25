import { SIGN_IN } from "@chessroyale/core";
import { useEffect, useRef, useState } from "preact/hooks";

/**
 * Cloudflare Turnstile's check before an account is made or a code is sent (Dec 3; docs/decisions/2026-12-03-signin-codes.md), there
 * only while the server has it on (`/api/auth/config`'s `turnstile`: its public site key, once Eric adds both keys). Its script loads the
 * first time the check shows, never before. A token works once: `round` changes after each try, and the check starts again.
 * It runs unseen, and takes no room (Dec 25: its row took the opening screen's board from 228 px to 154). Only someone it asks to tap sees it,
 * over the main button until it has passed (.signin-say in styles.css), so nothing moves; and only where `covers` says that button can't be
 * used without it. `onToken`'s `stuck`: it can't run (a blocker, a browser it doesn't know, no answer in SIGN_IN.checkWaitMs), so the page
 * says why its button stays greyed. An answer after that still counts.
 */
type Turnstile = { render(el: HTMLElement, o: Record<string, unknown>): string; remove(id: string): void };
const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<void> | null = null;
const turnstile = () => (window as unknown as { turnstile?: Turnstile }).turnstile;

function load(): Promise<void> {
  if (turnstile()) return Promise.resolve();
  loading ??= new Promise<void>((ok, fail) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => {
      loading = null;
      fail(new Error("The check didn't load."));
    };
    document.head.appendChild(s);
  });
  return loading;
}

/** The line in a sign-in box. `own`: a refusal of the code or the password typed, which the check has no part in. */
export type SignInMsg = { text: string; good?: boolean; own?: boolean } | null;
/**
 * Where a code is emailed, only sending one needs the check. So it may cover the main button while a new code is what would help (none typed,
 * or the one typed was refused, until they type again), and "it can't run" is said where that's why none can be sent: never over a code
 * typed whole, which works without it, or in place of what a code's refusal says.
 */
export const codeCheck = (code: { inGap: boolean; ready: boolean }, msg: SignInMsg) => ({
  covers: !code.inGap && (!code.ready || (!!msg && !msg.good)),
  said: !code.inGap && !code.ready && !msg?.own,
});

export function TurnstileCheck({ siteKey, onToken, round, covers }: { siteKey: string; onToken: (token: string | null, stuck?: boolean) => void; round: number; covers: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [asks, setAsks] = useState(false);
  useEffect(() => {
    let id: string | null = null;
    let gone = false;
    let passed = false;
    onToken(null);
    setAsks(false);
    const says = (token: string | null, stuck = false) => {
      if (gone) return;
      clearTimeout(slow);
      passed = !!token;
      setAsks(false);
      onToken(token, stuck);
    };
    let slow: ReturnType<typeof setTimeout>;
    const waits = () => {
      clearTimeout(slow);
      slow = setTimeout(() => says(null, true), SIGN_IN.checkWaitMs);
    };
    waits();
    load()
      .then(() => {
        if (gone || !box.current) return;
        // (No `turnstile` once the script has loaded: something else came in its place, and this throws.)
        id = turnstile()!.render(box.current, {
          sitekey: siteKey,
          size: "flexible",
          theme: document.documentElement.dataset.theme === "light" ? "light" : "dark",
          appearance: "interaction-only",
          callback: (token: string) => says(token),
          "before-interactive-callback": () => {
            says(null);
            setAsks(true);
          },
          // (Tapped, or its token ran out: an answer follows, and is waited for as the first one is. After a tap it may have come already.)
          "after-interactive-callback": () => {
            setAsks(false);
            if (!passed) waits();
          },
          "expired-callback": () => {
            says(null);
            waits();
          },
          "error-callback": () => says(null, true),
          "unsupported-callback": () => says(null, true),
        });
      })
      .catch(() => says(null, true));
    return () => {
      gone = true;
      clearTimeout(slow);
      if (id) turnstile()?.remove(id);
    };
  }, [siteKey, round]);
  return <div class={`signin-turnstile${asks && covers ? " asks" : ""}`} ref={box} />;
}
