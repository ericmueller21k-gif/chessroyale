From aee0557310fa2e2692ddfbe23e4a072299840fb4 Mon Sep 17 00:00:00 2001
From: Claude <noreply@anthropic.com>
Date: Fri, 25 Dec 2026 19:03:44 +0000
Subject: [PATCH] Turnstile's check takes no room on the sign-up box, and says
 so when it can't run

Claude-Session: https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
---
 DEPLOY.md                                     |  3 +-
 docs/areas/accounts.md                        |  2 +-
 docs/areas/hub.md                             |  2 +-
 docs/decisions/2026-12-25-turnstile-room.md   | 10 ++++
 e2e/landing.spec.ts                           | 49 ++++++++++++++++++-
 packages/app/src/components/ConfirmEmail.tsx  | 11 +++--
 packages/app/src/components/SignIn.tsx        | 21 +++++---
 .../app/src/components/TurnstileCheck.tsx     | 30 +++++++++---
 packages/app/src/i18n/signin/en.json          |  2 +
 packages/app/src/styles.css                   | 49 +++++++++----------
 10 files changed, 128 insertions(+), 51 deletions(-)
 create mode 100644 docs/decisions/2026-12-25-turnstile-room.md

diff --git a/DEPLOY.md b/DEPLOY.md
index a0e20d8a2..c43cd8241 100644
--- a/DEPLOY.md
+++ b/DEPLOY.md
@@ -146,7 +146,8 @@ either is deleted. Turnstile is free (up to 20 widgets on the Free plan); nothin
 2. Copy the **Site key** (public) and the **Secret key** (secret).
 3. Workers & Pages → **chessroyale** → **Settings** → **Variables and Secrets** → **Add**: name `TURNSTILE_SITE_KEY`, type **Text**,
    the site key. **Add** again: name `TURNSTILE_SECRET_KEY`, type **Secret**, the secret key. **Deploy**.
-4. Check: open the site signed out, Sign in → the email box shows the check above "Email me a code". To turn it off, delete either one.
+4. Check: `/api/auth/config` shows `turnstile` with the site key. The page looks as it did: the check runs unseen, and only someone Cloudflare wants
+   to tap a box sees it, where the main button is. To turn it off, delete either one.
 
 (Optional, any time: a Worker secret `SIGNIN_KEY`, a long random string, makes the key sign-in codes are hashed with its own instead of
 the email key `RESEND_API_KEY`. Setting or changing it ends the live codes at that moment (whoever was about to type one asks for a new
diff --git a/docs/areas/accounts.md b/docs/areas/accounts.md
index a3f205c82..e8121fa3d 100644
--- a/docs/areas/accounts.md
+++ b/docs/areas/accounts.md
@@ -61,7 +61,7 @@ Lane: `hub`. What a profile shows is on [hub.md](hub.md).
   `longCodeRefused`). The code field takes either form (a letter, or more than 6 characters, reads as long), a refused check answers
   `long: true` while the live code is long, and the code view has "Send a new code" (greyed for `resendSeconds` after a send). 5 requests a minute per caller's address at the
   edge (`SIGNIN_LIMIT`, never stored; staging has no sign-in, so none there); Turnstile on the start once `TURNSTILE_SITE_KEY` and
-  `TURNSTILE_SECRET_KEY` are set (off until then; DEPLOY.md), its token solved on this site (siteverify's `hostname`); `PAUSE_SIGNIN`
+  `TURNSTILE_SECRET_KEY` are set (off until then; DEPLOY.md), its token solved on this site (siteverify's `hostname`); the check runs unseen and takes no room, and only someone it asks to tap sees it, over the main button ([note](../decisions/2026-12-25-turnstile-room.md)); `PAUSE_SIGNIN`
   rests every way in. **Throwaway addresses** (Dec 17; [note](../decisions/2026-12-17-throwaway-emails.md); `throwaway-emails.ts`): an
   address at a domain on the bundled disposable-email-domains list (`throwaway-domains.ts`, 11,752 domains, written by
   `scripts/throwaway-domains.mjs`), or under one, that no account has yet gets no code: the start answers 400 with "We don't accept
diff --git a/docs/areas/hub.md b/docs/areas/hub.md
index 0cf5c1b58..347bf1538 100644
--- a/docs/areas/hub.md
+++ b/docs/areas/hub.md
@@ -96,7 +96,7 @@ Lane: `hub`. Accounts and sign-in are on [accounts.md](accounts.md); matchmaking
   bought (following `PAYMENTS.live`), and the emails we send (Settings' two switches, as the privacy policy says). Check: `landing.spec.ts`.
   Its box (Dec 24, [note](../decisions/2026-12-24-sign-up.md)): **Create your account** (Google; username, password, optional email; Play; the age and
   terms under it), "I already have an account" and "Email me a code" in its place, all the same height, an error in a line that's always there. On a phone the
-  carousel shrinks so all of it fits (`--lp-rest`, `--lp-least`). Under 900 px tall the mode's name and the dots share one row and its sentence is for screen readers alone ([2026-12-25-bigger-board.md](../decisions/2026-12-25-bigger-board.md)). [accounts.md](accounts.md), "Making an account".
+  carousel shrinks so all of it fits (`--lp-rest`). Under 900 px tall the mode's name and the dots share one row and its sentence is for screen readers alone ([2026-12-25-bigger-board.md](../decisions/2026-12-25-bigger-board.md)). [accounts.md](accounts.md), "Making an account".
   **The page (Dec 3; [-overhaul](../decisions/2026-12-03-landing-overhaul.md), [-one-way-in](../decisions/2026-12-03-landing-one-way-in.md), [-guest-quiet](../decisions/2026-12-03-landing-guest-quiet.md)):** the wordmark, the mode carousel, one sign-up box (a quiet "Play as a guest" inside it, `after`, that opens the guest pop-up first (Dec 15: only its "I understand" takes a guest in; Escape or a tap outside closes it and sends nothing: `screens/Landing.tsx`, the words in `GUEST_LINES.popup`); taps and sign-ups counted per day on `/admin/ops`, server `funnel.ts`), then Chess first, HunChess AntiCheat and Rank Protection on the tan ground, three points each and Read more to their Handbook headings (text: `handbook/chess-first.ts`), the links and the sound credit. A computer (from 900 px wide since Dec 22, so a small window shows a way in without scrolling): the 16:9 demo left, the wordmark level with its top and the sign-in under it, the promises just under the caption and never on the links and credit (`fitComputer` measures `--lp-top`, `--lp-lift`); no page scroll down to the height it needs (`--lp-h`, about 706 px at 1280 wide, 760 at 1024), and a shorter window scrolls the page, laid out as at that height (Dec 4, [-review-fixes](../decisions/2026-12-04-landing-review-fixes.md)). The sign-in box asks the age question when a way in is tapped on a device that hasn't answered, before anything is sent ([accounts.md](accounts.md), "The age gate"); the box keeps one size through every step, a too-young answer and a returning device's email boxes included (`landing.spec.ts`, "Sign in's age question …").
   **The carousel** (`landing-slides.ts`): 50 v 50, 1 v 1, Squads, Boss Battle, Chess Town, muted loops in the page's theme (`/media/landing/<id>-<theme>[-wide].*`: square on a phone, 16:9 on a computer), one blurb box; dots, a swipe, every `FRONT_DOOR.landingSlideMs` until a tap; only the slide on show loads, in view. A clip asked to play that hasn't started when its slide's time is up is dropped and the slides after it show stills (a slow connection), until a tap on a dot or a swipe. Remake: `scripts/reel/landing.config.ts` (`LP_WIDE=1` for a computer's), then `scripts/encode-landing.sh`.
 - **Home** (built from the approved mockups in `docs/mockups/front-door/`; the RANKED row and the Boss raid card, Eric,
diff --git a/docs/decisions/2026-12-25-turnstile-room.md b/docs/decisions/2026-12-25-turnstile-room.md
new file mode 100644
index 000000000..d0fcf9e59
--- /dev/null
+++ b/docs/decisions/2026-12-25-turnstile-room.md
@@ -0,0 +1,10 @@
+# Turnstile's check takes no room (Dec 25, 2026)
+
+Eric wants the board on the phone's opening screen bigger. Turnstile's row in the sign-up box would have taken it from 228 px back to 154 at
+his size, for a box most people never need to touch.
+
+- The check runs unseen (`appearance: "interaction-only"`). Someone Cloudflare asks to tap a box sees it where the main button is, and the
+  button comes back once it has passed. Nothing moves.
+- It has the page's own theme.
+- If it can't run (an ad blocker, no connection to Cloudflare), the box says so. Before, Play stayed greyed with no reason. Google still works.
+- The server asks for the same token as before.
diff --git a/e2e/landing.spec.ts b/e2e/landing.spec.ts
index 6208e50e6..4d7564569 100644
--- a/e2e/landing.spec.ts
+++ b/e2e/landing.spec.ts
@@ -1,5 +1,5 @@
 import { expect, type Page } from "@playwright/test";
-import { test, readsProfile } from "./helpers.ts";
+import { test, readsProfile, settled } from "./helpers.ts";
 import { asSignedIn, openSoloBoss, pickMode, playAsGuest, submitMove } from "./helpers.ts";
 import { FRONT_DOOR, GUEST, GUEST_LINES, SIGN_IN, SIGN_UP_LINES, SIGN_UP_PROMPT, TRIAL_ENDED, guestBosses, guestMayCall, playableBosses } from "@chessroyale/core";
 import { CHESS_FIRST } from "../packages/app/src/handbook/chess-first.ts";
@@ -833,3 +833,50 @@ test("Play as a guest opens a pop-up first (Dec 15): it says the trial's minutes
   await expect.poll(() => sent).toEqual(["POST"]);
 });
 
+
+test("Turnstile's check takes no room: unseen when it passes by itself, over Play when it asks for a tap, and a line says so when it can't run", async ({ page }) => {
+  // Cloudflare's script stood in for: it keeps what the page gave it, and the test says what happens next.
+  await page.route("https://challenges.cloudflare.com/turnstile/**", (r) =>
+    r.fulfill({
+      contentType: "text/javascript",
+      body: `window.turnstile = { render(el, o) { window.__check = o; const d = document.createElement("div"); d.style.cssText = "height:65px;background:#888"; d.hidden = true; el.append(d); window.__box = d; return "1"; }, remove() { window.__box.remove(); } };`,
+    }),
+  );
+  await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
+  await page.goto("/");
+  const box = page.locator(".signin-box");
+  const play = box.getByRole("button", { name: "Play", exact: true });
+  await expect(play).toBeEnabled();
+  const places = () => page.evaluate(() => [".lp-slides", ".signin-box", ".signin-box > *", ".signin-age"].flatMap((s) => [...document.querySelectorAll(s)].map((e) => { const r = e.getBoundingClientRect(); return [r.top, r.height].map(Math.round); })));
+  const without = await settled(page, places);
+
+  await page.unroute("**/api/auth/config");
+  await page.route("**/api/auth/config", (r) => r.fulfill({ json: { ...signInOn, turnstile: "a-site-key" } }));
+  await page.reload();
+  const call = (name: string, arg?: string) => page.evaluate(([n, a]) => (window as any).__check[n!](a), [name, arg]);
+  const shows = (on: boolean) => page.evaluate((v) => void ((window as any).__box.hidden = !v), on);
+  await page.waitForFunction(() => (window as any).__check);
+  await expect(play, "greyed until the check has passed").toBeDisabled();
+  expect(await settled(page, places), "the check takes no room").toEqual(without);
+
+  await shows(true);
+  await call("before-interactive-callback");
+  await expect(play, "the check is where Play was").toBeHidden();
+  expect(await settled(page, places), "nothing moves as it asks").toEqual(without);
+  const over = await page.evaluate(() => {
+    const c = (window as any).__box.getBoundingClientRect(), a = document.querySelector(".signin-age")!.getBoundingClientRect(), f = [...document.querySelectorAll(".signin-box .signin-field")].at(-1)!.getBoundingClientRect();
+    return { field: c.top - f.bottom, age: a.top - c.bottom };
+  });
+  expect(over.field, "clear of the last field").toBeGreaterThanOrEqual(0);
+  expect(over.age, "clear of the age line").toBeGreaterThanOrEqual(0);
+
+  await call("after-interactive-callback");
+  await shows(false);
+  await call("callback", "a-token");
+  await expect(play, "passed: Play is back").toBeEnabled();
+
+  await call("error-callback");
+  await expect(play).toBeDisabled();
+  await expect(box.locator(".signin-line")).toHaveText("We couldn't check your browser. Reload the page, or continue with Google.");
+  expect(await settled(page, places), "nothing moves for the line").toEqual(without);
+});
diff --git a/packages/app/src/components/ConfirmEmail.tsx b/packages/app/src/components/ConfirmEmail.tsx
index 346af894b..abdf280af 100644
--- a/packages/app/src/components/ConfirmEmail.tsx
+++ b/packages/app/src/components/ConfirmEmail.tsx
@@ -29,6 +29,7 @@ function Card({ first, was, has }: { first: string; was: boolean; has: boolean }
   /** This browser signed in too long ago for an account with no password: the button signs out instead. */
   const [again, setAgain] = useState(false);
   const [check, setCheck] = useState<string | null>(null);
+  const [stuck, setStuck] = useState(false);
   const [round, setRound] = useState(0);
   const siteKey = account().config?.turnstile ?? null;
   const code = useCodeField(was);
@@ -101,10 +102,12 @@ function Card({ first, was, has }: { first: string; was: boolean; has: boolean }
         {ask && (
           <input class="signin-field" type="password" autoComplete="current-password" placeholder={t("signin.card.now")} aria-label={t("signin.card.now")} value={now} onInput={(e) => setNow(e.currentTarget.value)} />
         )}
-        {siteKey && <TurnstileCheck siteKey={siteKey} round={round} onToken={setCheck} />}
-        <p class={`signin-line${msg && !msg.good ? " bad" : ""}`} role="status">
-          {msg?.text ?? (code.wasSent ? t("signin.confirm.sent") : t("signin.confirm.minutes", { n: SIGN_IN.codeMinutes }))}
-        </p>
+        <div class="signin-say">
+          {siteKey && <TurnstileCheck siteKey={siteKey} round={round} onToken={(token, failed) => (setCheck(token), setStuck(!!failed))} />}
+          <p class={`signin-line${(msg ? !msg.good : stuck) ? " bad" : ""}`} role="status">
+            {msg?.text ?? (stuck ? t("signin.confirm.checkStuck") : null) ?? (code.wasSent ? t("signin.confirm.sent") : t("signin.confirm.minutes", { n: SIGN_IN.codeMinutes }))}
+          </p>
+        </div>
         <button type="submit" class="fd-btn primary" disabled={busy || (!code.ready && !again)}>
           <Fit k={again ? "signin.signOut" : "signin.confirm.go"} />
         </button>
diff --git a/packages/app/src/components/SignIn.tsx b/packages/app/src/components/SignIn.tsx
index e973d7c43..22ace9685 100644
--- a/packages/app/src/components/SignIn.tsx
+++ b/packages/app/src/components/SignIn.tsx
@@ -66,6 +66,7 @@ export function SignIn({ google, email, next, failed, lobby, start, after }: Sig
   const off = !!config && !config.passwords && (view === "up" || view === "in");
   const siteKey = config?.turnstile ?? null;
   const [check, setCheck] = useState<string | null>(null);
+  const [stuck, setStuck] = useState(false);
   const [round, setRound] = useState(0);
   const code = useCodeField();
   const go = (v: View) => {
@@ -150,7 +151,9 @@ export function SignIn({ google, email, next, failed, lobby, start, after }: Sig
             ? "signin.up.joinCode"
             : "signin.up.codeTitle";
   const waitsForCheck = !!siteKey && !check;
-  const line = (claiming?.capped ? t("signin.up.claimCapped") : msg?.text) ?? (view === "claim" ? "" : off ? t("signin.up.off") : view === "up" ? t("signin.up.emailWhy") : view === "in" ? "" : t("signin.up.codeHow"));
+  // (A password signs in without the check.)
+  const stopped = stuck && waitsForCheck && (view === "up" || view === "code");
+  const line = (claiming?.capped ? t("signin.up.claimCapped") : msg?.text) ?? (stopped ? t("signin.up.checkStuck") : null) ?? (view === "claim" ? "" : off ? t("signin.up.off") : view === "up" ? t("signin.up.emailWhy") : view === "in" ? "" : t("signin.up.codeHow"));
   return (
     <form
       ref={box}
@@ -171,7 +174,7 @@ export function SignIn({ google, email, next, failed, lobby, start, after }: Sig
       )}
       {view === "claim" ? (
         <>
-          <p class={`signin-how${google ? "" : " short"}${siteKey ? " checked" : ""}`}>{t("signin.up.claimHow")}</p>
+          <p class={`signin-how${google ? "" : " short"}`}>{t("signin.up.claimHow")}</p>
           <input
             key="claim"
             class="signin-field"
@@ -251,12 +254,14 @@ export function SignIn({ google, email, next, failed, lobby, start, after }: Sig
           </button>
         </div>
       )}
-      {siteKey && view !== "claim" && <TurnstileCheck siteKey={siteKey} round={round} onToken={setCheck} />}
-      <p class={`signin-line${claiming?.capped || (msg && !msg.good) ? " bad" : ""}`} role="status">
-        <span class={!paused && !inLine && msg?.good ? "signin-sent" : undefined} title={msg?.good ? msg.text : undefined}>
-          {paused ? restLine("signin") : inLine ? t("signin.busy") : line}
-        </span>
-      </p>
+      <div class="signin-say">
+        {siteKey && view !== "claim" && <TurnstileCheck siteKey={siteKey} round={round} onToken={(token, failed) => (setCheck(token), setStuck(!!failed))} />}
+        <p class={`signin-line${claiming?.capped || (msg ? !msg.good : stopped) ? " bad" : ""}`} role="status">
+          <span class={!paused && !inLine && msg?.good ? "signin-sent" : undefined} title={msg?.good ? msg.text : undefined}>
+            {paused ? restLine("signin") : inLine ? t("signin.busy") : line}
+          </span>
+        </p>
+      </div>
       <button type="submit" class="btn btn-primary" disabled={busy || paused || off || (view === "up" && waitsForCheck) || (view === "code" && !code.ready) || (view === "claim" && !!claiming?.capped)}>
         <Fit k={view === "up" ? "signin.up.play" : "common.signIn"} />
       </button>
diff --git a/packages/app/src/components/TurnstileCheck.tsx b/packages/app/src/components/TurnstileCheck.tsx
index adc1c28be..c5aa3c87a 100644
--- a/packages/app/src/components/TurnstileCheck.tsx
+++ b/packages/app/src/components/TurnstileCheck.tsx
@@ -1,9 +1,12 @@
-import { useEffect, useRef } from "preact/hooks";
+import { useEffect, useRef, useState } from "preact/hooks";
 
 /**
- * Cloudflare Turnstile's check over the emailed code's start (Dec 3, the accounts audit; docs/decisions/2026-12-03-signin-codes.md), shown
+ * Cloudflare Turnstile's check before an account is made or a code is sent (Dec 3; docs/decisions/2026-12-03-signin-codes.md), there
  * only while the server has it on (`/api/auth/config`'s `turnstile`: its public site key, once Eric adds both keys). Its script loads the
  * first time the check shows, never before. A token works once: `round` changes after each try, and the check starts again.
+ * It runs unseen, and takes no room (Dec 25: its row took the opening screen's board from 228 px to 154). Only someone it asks to tap sees it,
+ * over the main button until it has passed (.signin-say in styles.css), so nothing moves.
+ * `onToken`'s `stuck`: it couldn't run (a blocker, or no connection to Cloudflare), so the page says why its button stays greyed.
  */
 type Turnstile = { render(el: HTMLElement, o: Record<string, unknown>): string; remove(id: string): void };
 const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
@@ -26,12 +29,14 @@ function load(): Promise<void> {
   return loading;
 }
 
-export function TurnstileCheck({ siteKey, onToken, round }: { siteKey: string; onToken: (token: string | null) => void; round: number }) {
+export function TurnstileCheck({ siteKey, onToken, round }: { siteKey: string; onToken: (token: string | null, stuck?: boolean) => void; round: number }) {
   const box = useRef<HTMLDivElement>(null);
+  const [asks, setAsks] = useState(false);
   useEffect(() => {
     let id: string | null = null;
     let gone = false;
     onToken(null);
+    setAsks(false);
     load()
       .then(() => {
         const t = turnstile();
@@ -39,17 +44,26 @@ export function TurnstileCheck({ siteKey, onToken, round }: { siteKey: string; o
         id = t.render(box.current, {
           sitekey: siteKey,
           size: "flexible",
-          callback: (token: string) => onToken(token),
+          theme: document.documentElement.dataset.theme === "light" ? "light" : "dark",
+          appearance: "interaction-only",
+          callback: (token: string) => {
+            setAsks(false);
+            onToken(token);
+          },
+          "before-interactive-callback": () => setAsks(true),
+          "after-interactive-callback": () => setAsks(false),
           "expired-callback": () => onToken(null),
-          "error-callback": () => onToken(null),
+          "error-callback": () => {
+            setAsks(false);
+            onToken(null, true);
+          },
         });
       })
-      .catch(() => onToken(null));
+      .catch(() => onToken(null, true));
     return () => {
       gone = true;
       if (id) turnstile()?.remove(id);
     };
   }, [siteKey, round]);
-  // (Its room is kept from the first frame, so the check arriving moves nothing: .signin-turnstile in styles.css.)
-  return <div class="signin-turnstile" ref={box} />;
+  return <div class={`signin-turnstile${asks ? " asks" : ""}`} ref={box} />;
 }
diff --git a/packages/app/src/i18n/signin/en.json b/packages/app/src/i18n/signin/en.json
index 51bc59bd8..250c6110b 100644
--- a/packages/app/src/i18n/signin/en.json
+++ b/packages/app/src/i18n/signin/en.json
@@ -45,6 +45,7 @@
   "signin.up.badEmail": "That doesn't look like an email address.",
   "signin.up.wrong": "That username and password don't match.",
   "signin.up.off": "Usernames and passwords aren't working right now. Continue with Google or get a code by email.",
+  "signin.up.checkStuck": "We couldn't check your browser. Reload the page, or continue with Google.",
   "signin.up.noNow": "Enter the password you have now.",
   "signin.up.wrongNow": "That isn't the password you have now.",
   "signin.up.tooMany": "Too many wrong passwords. Try again in an hour, or get a code if your account has an email.",
@@ -63,6 +64,7 @@
   "signin.up.pickFirst": "Pick a username to sign in with. Your name now can't be used for that.",
   "signin.confirm.title": "Confirm your email",
   "signin.confirm.why": "A confirmed email gets you back in if you forget your password, and lets you play ranked 1 v 1.",
+  "signin.confirm.checkStuck": "We couldn't check your browser. Reload the page and try again.",
   "signin.confirm.sent": "We sent you a code. Enter it here.",
   "signin.confirm.has": "This account already has a confirmed email.",
   "signin.confirm.others": "Another HunChess account uses that email. Sign in with it to play there, or use a different email here.",
diff --git a/packages/app/src/styles.css b/packages/app/src/styles.css
index eb7b17227..8f44eea87 100644
--- a/packages/app/src/styles.css
+++ b/packages/app/src/styles.css
@@ -4904,11 +4904,6 @@ button.history-label {
   font-size: 13px;
   line-height: 16px;
 }
-/* (And Turnstile's, where it's on: this view has no check.) */
-.signin-how.checked {
-  padding-bottom: calc(65px + var(--field-gap));
-  box-sizing: content-box;
-}
 .signin-title {
   margin: 0;
   font-size: 16px;
@@ -4931,10 +4926,27 @@ button.history-label {
   justify-content: center;
   gap: 10px;
 }
-/* Turnstile's check over the emailed code's start (components/TurnstileCheck.tsx), only while the server has it on: its room kept from the
-   first frame, so the check arriving moves nothing. */
+/* Turnstile's check (components/TurnstileCheck.tsx), only while the server has it on. It lies over the line and the main button under it and
+   takes no room; where it asks for a tap, they step aside until it has passed, so nothing moves. */
+.signin-say {
+  position: relative;
+  display: grid;
+}
 .signin-turnstile {
-  min-height: 65px;
+  position: absolute;
+  z-index: 1;
+  inset: -4px 0 auto;
+  height: calc(30px + var(--field-gap, 12px) + var(--field-h, 50px));
+  display: grid;
+  align-content: center;
+  pointer-events: none;
+}
+.signin-turnstile.asks {
+  pointer-events: auto;
+}
+.signin-say:has(.asks) > .signin-line,
+.signin-say:has(.asks) + button {
+  visibility: hidden;
 }
 .landing-note {
   margin: -4px 0 0;
@@ -36863,19 +36875,15 @@ body:has(.lp) {
   color: var(--lp-gold-link, var(--lp-gold));
 }
 /* A phone or a small tablet (Eric, Dec 24): the slides as big as leaves Play, the age and terms under it and "I already have an account" in the
-   window without scrolling (`--lp-rest`: everything else down to that link's foot), never under 104 px
-   (64 on a short window with Turnstile's check in the box). Short windows have closer rows too. */
+   window without scrolling (`--lp-rest`: everything else down to that link's foot), never under 104 px. Short windows have closer rows too. */
 @media (max-width: 899.98px) {
   .lp {
     --lp-rest: 630px;
   }
   .lp-slides {
-    width: min(100%, max(var(--lp-least, 104px), var(--app-h) - var(--lp-rest)));
+    width: min(100%, max(104px, var(--app-h) - var(--lp-rest)));
     justify-self: center;
   }
-  .lp:has(.signin-turnstile, .signin-how.checked) {
-    --lp-rest: 704px;
-  }
 }
 /* A phone's window (Eric, Dec 25: "This board looks like, this looks too small"): the mode's name and the dots share one row, and its sentence
    is for screen readers alone, so the slide has their room. The name's place is the longest name's: the dots never move. */
@@ -36883,9 +36891,6 @@ body:has(.lp) {
   .lp {
     --lp-rest: 558px;
   }
-  .lp:has(.signin-turnstile, .signin-how.checked) {
-    --lp-rest: 632px;
-  }
   .lp-carousel {
     grid-template-columns: 1fr auto auto 1fr;
     align-items: center;
@@ -36917,19 +36922,12 @@ body:has(.lp) {
   .lp {
     --lp-rest: 574px;
   }
-  .lp:has(.signin-turnstile, .signin-how.checked) {
-    --lp-rest: 647px;
-  }
 }
 @media (max-width: 899.98px) and (max-height: 760px) {
   .lp {
     --lp-rest: 504px;
     gap: 8px;
   }
-  .lp:has(.signin-turnstile, .signin-how.checked) {
-    --lp-rest: 557px;
-    --lp-least: 64px;
-  }
   .lp-logo {
     margin-top: 0;
   }
@@ -36940,9 +36938,6 @@ body:has(.lp) {
     --field-h: 44px;
     --field-gap: 7px;
   }
-  .lp .signin-box:has(.signin-turnstile, .signin-how.checked) {
-    --field-h: 40px;
-  }
 }
 /* A computer, 1024 px and up (Eric's pick of the layouts, Dec 3): everything in the window, no page scroll, down to the height it all
    needs (about 720 px); a shorter window scrolls the page, laid out as at that height. The demo's 16:9 slides on the
-- 
2.43.0

