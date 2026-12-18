import { useEffect, useRef } from "preact/hooks";

/**
 * Cloudflare Turnstile's check over the emailed code's start (Dec 3, the accounts audit; docs/decisions/2026-12-03-signin-codes.md), shown
 * only while the server has it on (`/api/auth/config`'s `turnstile`: its public site key, once Eric adds both keys). Its script loads the
 * first time the check shows, never before. A token works once: `round` changes after each try, and the check starts again.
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

export function TurnstileCheck({ siteKey, onToken, round }: { siteKey: string; onToken: (token: string | null) => void; round: number }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let id: string | null = null;
    let gone = false;
    onToken(null);
    load()
      .then(() => {
        const t = turnstile();
        if (gone || !box.current || !t) return;
        id = t.render(box.current, {
          sitekey: siteKey,
          size: "flexible",
          callback: (token: string) => onToken(token),
          "expired-callback": () => onToken(null),
          "error-callback": () => onToken(null),
        });
      })
      .catch(() => onToken(null));
    return () => {
      gone = true;
      if (id) turnstile()?.remove(id);
    };
  }, [siteKey, round]);
  // (Its room is kept from the first frame, so the check arriving moves nothing: .signin-turnstile in styles.css.)
  return <div class="signin-turnstile" ref={box} />;
}
