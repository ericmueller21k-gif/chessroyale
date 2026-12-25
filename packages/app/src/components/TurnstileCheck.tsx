import { useEffect, useRef, useState } from "preact/hooks";

/**
 * Cloudflare Turnstile's check before an account is made or a code is sent (Dec 3; docs/decisions/2026-12-03-signin-codes.md), there
 * only while the server has it on (`/api/auth/config`'s `turnstile`: its public site key, once Eric adds both keys). Its script loads the
 * first time the check shows, never before. A token works once: `round` changes after each try, and the check starts again.
 * It runs unseen, and takes no room (Dec 25: its row took the opening screen's board from 228 px to 154). Only someone it asks to tap sees it,
 * over the main button until it has passed (.signin-say in styles.css), so nothing moves.
 * `onToken`'s `stuck`: it couldn't run (a blocker, or no connection to Cloudflare), so the page says why its button stays greyed.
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

export function TurnstileCheck({ siteKey, onToken, round }: { siteKey: string; onToken: (token: string | null, stuck?: boolean) => void; round: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [asks, setAsks] = useState(false);
  useEffect(() => {
    let id: string | null = null;
    let gone = false;
    onToken(null);
    setAsks(false);
    load()
      .then(() => {
        const t = turnstile();
        if (gone || !box.current || !t) return;
        id = t.render(box.current, {
          sitekey: siteKey,
          size: "flexible",
          theme: document.documentElement.dataset.theme === "light" ? "light" : "dark",
          appearance: "interaction-only",
          callback: (token: string) => {
            setAsks(false);
            onToken(token);
          },
          "before-interactive-callback": () => setAsks(true),
          "after-interactive-callback": () => setAsks(false),
          "expired-callback": () => onToken(null),
          "error-callback": () => {
            setAsks(false);
            onToken(null, true);
          },
        });
      })
      .catch(() => onToken(null, true));
    return () => {
      gone = true;
      if (id) turnstile()?.remove(id);
    };
  }, [siteKey, round]);
  return <div class={`signin-turnstile${asks ? " asks" : ""}`} ref={box} />;
}
