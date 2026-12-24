# The support code on the ban screen (waiting for Eric's yes)

For `claude/signup-password`, or main once it's in: `git apply --3way` on the diff below. It puts the code back under the ban line, for
10 minutes after a sign-in that proves the account is the player's, and the policy's sentence on another browser.

- **Changed check, `e2e/fairplay.spec.ts` "a ban means you can't sign in"** (guards docs/rules/eric.md). Old: the screen's whole text is the
  ban line. New: the same everywhere, but right after a proven sign-in to the banned account it's the ban line, `SUPPORT_CODE_LINE` and the
  code. Still no button, menu or board. Passed on phone and computer on Dec 24.
- **Changed check, `support-code.test.ts`:** a banned account's right password, emailed code and Google sign-in each show a code, as a closed one's.
- **Also needs:** the ban rule in `docs/rules/eric.md` worded to match.
- **Pictures:** `stills/ban-code-phone.png` and `stills/ban-code-computer.png` on `stills/signup-password`.

```diff
diff --git a/docs/areas/accounts.md b/docs/areas/accounts.md
index 6246a09b3..5456b4e9d 100644
--- a/docs/areas/accounts.md
+++ b/docs/areas/accounts.md
@@ -43,8 +43,7 @@ Lane: `hub`. What a profile shows is on [hub.md](hub.md).
   (`opensByName`: two old accounts may share one), else it's picked first, for free. A name's key counts every dash as one and every
   apostrophe as one; other marks count, so "Magnus." may sit beside "Magnus". No "@" in one. Wrong passwords have one count an account
   (`PASSWORD.wrongPerHour`; Turnstile's check, where it's on, allows `wrongPerHourChecked`). Without `PASSWORD_KEY` passwords are off, said in the box.
-  A closed account's proven sign-in shows a support code (`support-code.ts`), checked on its admin pages. A banned player with no email writes
-  to support with their username, and a person asks for what only the owner would know.
+  A closed or banned account's proven sign-in shows a support code (`support-code.ts`), checked on its admin pages, for owners with no email.
 - **Signing in by a code** (Resend), for a forgotten password and accounts with none. A code works for 10 minutes and once, needs 30 s
   between resends and 5 sends an hour per address (`SIGN_IN`). One statement checks a code and uses a right one up, so checks at once
   can't share a code or get extra guesses. Likewise one statement checks the resend gap and the hour's count and records the send, so
diff --git a/packages/app/src/components/FairPlay.tsx b/packages/app/src/components/FairPlay.tsx
index 613800be8..4a3288279 100644
--- a/packages/app/src/components/FairPlay.tsx
+++ b/packages/app/src/components/FairPlay.tsx
@@ -1,6 +1,8 @@
 import { useEffect, useState } from "preact/hooks";
 import { BANNED_LINE, SUPPORT_EMAIL } from "@chessroyale/core";
 import { enterBan, isBanned, onBanChange } from "../ban.ts";
+import { supportCode } from "../support-code.ts";
+import { SupportCode } from "./SupportCode.tsx";
 
 /**
  * Fair play's ban screen (Eric, Nov 13: "If you try to sign in, it would say your account has been banned. For more information,
@@ -33,6 +35,7 @@ export function BanScreen() {
         <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
         {AFTER}
       </p>
+      <SupportCode code={supportCode()} />
     </main>
   );
 }
diff --git a/packages/app/src/components/SupportCode.tsx b/packages/app/src/components/SupportCode.tsx
index 973f5cecf..6ea5da772 100644
--- a/packages/app/src/components/SupportCode.tsx
+++ b/packages/app/src/components/SupportCode.tsx
@@ -1,6 +1,6 @@
 import { t } from "../i18n/index.ts";
 
-/** The support code under a closed account's line, selectable to copy (support-code.ts). Nothing without one. */
+/** The support code under a closed or banned account's line, selectable to copy (support-code.ts). Nothing without one. */
 export function SupportCode({ code }: { code: string | null }) {
   return code ? (
     <p class="support-code">
diff --git a/packages/app/src/screens/Legal.tsx b/packages/app/src/screens/Legal.tsx
index dbc45f20c..a287fa24d 100644
--- a/packages/app/src/screens/Legal.tsx
+++ b/packages/app/src/screens/Legal.tsx
@@ -380,7 +380,7 @@ export function Privacy() {
           username. It lasts {SIGN_IN.claimMinutes} minutes, or until you sign in.
         </li>
         <li>
-          <strong>hc_support</strong> holds the code we show you when you sign in to a closed account, for {PASSWORD.supportCode.showMinutes} minutes.
+          <strong>hc_support</strong> holds the code we show you when you sign in to a closed or banned account, for {PASSWORD.supportCode.showMinutes} minutes.
         </li>
         <li>
           <strong>hc_young</strong> is set when an account is closed because its player is too young for one. No new account can be made on
@@ -447,8 +447,9 @@ export function Privacy() {
         </li>
         <li>
           <strong>If your account is closed or banned,</strong> you can't sign in to Settings, so email <Mail /> from the account's email
-          address to get a copy of its data or to delete it, and a person answers. If your account has no email, send us your username. A
-          closed account shows you a code when you sign in, so send that too. Never send us your password. We may ask you something else about the account before we send its data.
+          address to get a copy of its data or to delete it, and a person answers. If your account has no email, sign in and send us your
+          username and the code you see. If your account is banned, sign in from another browser or a private window to see the code. Never send us
+          your password. We may ask you something else about the account before we send its data.
         </li>
         <li>
           <strong>Object or restrict:</strong> ask us to stop or limit a use of your data, such as one based on our legitimate interest.
diff --git a/packages/app/src/styles.css b/packages/app/src/styles.css
index 602155c14..811c0649d 100644
--- a/packages/app/src/styles.css
+++ b/packages/app/src/styles.css
@@ -18468,7 +18468,11 @@ img.qicon {
   user-select: text;
   -webkit-user-select: text;
 }
-/* (The code to send support, on the closed card: components/SupportCode.tsx.) */
+/* (The code to send support, on the ban screen and the closed card: components/SupportCode.tsx.) */
+.ban-screen {
+  flex-direction: column;
+  gap: 16px;
+}
 .support-code {
   margin: 0;
   max-width: 28em;
diff --git a/packages/app/src/support-code.ts b/packages/app/src/support-code.ts
index edc7ecced..88e0e8f24 100644
--- a/packages/app/src/support-code.ts
+++ b/packages/app/src/support-code.ts
@@ -1,5 +1,5 @@
 /**
- * The code a closed account's player can send support to show it's theirs (server support-code.ts), after they proved it by signing
+ * The code a closed or banned account's player can send support to show it's theirs (server support-code.ts), after they proved it by signing
  * in: a cookie the server leaves for a few minutes, or null.
  */
 export function supportCode(): string | null {
diff --git a/packages/core/src/settings.ts b/packages/core/src/settings.ts
index f2c37eaa1..cb22badfb 100644
--- a/packages/core/src/settings.ts
+++ b/packages/core/src/settings.ts
@@ -6413,7 +6413,7 @@ export const PASSWORD = {
   wrongPerHourChecked: 100,
   /** A browser that signed in this long ago or less may set a new password or add an email without the password the account has, or with none. */
   freshMinutes: 15,
-  /** The code a closed account's player emails to show it's theirs (server support-code.ts): its letters, and the days it's good. */
+  /** The code a closed or banned account's player emails to show it's theirs (server support-code.ts): its letters, and the days it's good. */
   supportCode: { letters: 10, days: 7, showMinutes: 10 },
 } as const;
 
diff --git a/packages/core/src/sign-up.ts b/packages/core/src/sign-up.ts
index 9873c76ba..856fa322a 100644
--- a/packages/core/src/sign-up.ts
+++ b/packages/core/src/sign-up.ts
@@ -95,5 +95,5 @@ export const PASSWORD_CARD_LINES = {
 /** Ranked 1 v 1 without a confirmed email (Eric, Dec 24): the greyed button's line and the server's refusal. */
 export const RANKED_EMAIL_LINE = "Confirm your email to play ranked 1 v 1.";
 
-/** Beside the code a closed account's player sees after signing in (server support-code.ts). */
+/** Beside the code a closed or banned account's player sees after signing in (server support-code.ts). */
 export const SUPPORT_CODE_LINE = "If you email us about it, send your username and this code, and never your password:";
diff --git a/packages/server/src/api.ts b/packages/server/src/api.ts
index 5a5ac7fec..a3807fb95 100644
--- a/packages/server/src/api.ts
+++ b/packages/server/src/api.ts
@@ -243,7 +243,7 @@ const CLAIM_COOKIE = "hc_claim";
 const YOUNG_COOKIE = "hc_young";
 const youngMark = (request: Request): number | null => Number(/^\d{2}$/.exec(readCookie(request, YOUNG_COOKIE) ?? "")?.[0] ?? 0) || null;
 
-/** The code a closed account's player emails support (support-code.ts), for PASSWORD.supportCode.showMinutes: the closed card reads it, so it's the one cookie that isn't HttpOnly. */
+/** The code a closed or banned account's player emails support (support-code.ts), for PASSWORD.supportCode.showMinutes: the closed card and the ban screen read it, so it's the one cookie that isn't HttpOnly. */
 const SUPPORT_COOKIE = "hc_support";
 const supportCookie = (code: string) => `${SUPPORT_COOKIE}=${code}; Path=/; Secure; SameSite=Lax; Max-Age=${code ? PASSWORD.supportCode.showMinutes * 60 : 0}`;
 
@@ -681,13 +681,13 @@ export async function handleAccountApi(request: Request, env: AccountEnv, fetche
     const age = ageClosed(closed, now);
     return supportFor(closed, json({ message: age ? ageClosedLine(age) : BUY_LINES.closed, closed: true }, 403));
   };
-  /** Adds an account's support code to its closed answer, only for who just proved it's theirs (a password, a code, or Google); a ban's has none (null). */
+  /** Adds an account's support code to its closed or banned answer. Only for who just proved it's theirs: a password, a code, or Google. */
   const supportFor = async (who: { id: string; pass_at: number | null } | null, res: Response): Promise<Response> => {
     const code = who && (await supportCode(env, who, now));
     if (code || readCookie(request, SUPPORT_COOKIE) !== null) res.headers.append("set-cookie", supportCookie(code ?? ""));
     return res;
   };
-  const bannedAnswer = async (id: string) => supportFor(null, await banAnswer(sql, token, id));
+  const bannedAnswer = async (id: string) => supportFor(await getUser(sql, id), await banAnswer(sql, token, id));
 
   /**
    * Emails a sign-in code to an address, by its limits (accounts.ts startEmailCode): what the page is told, the same whether or not an
@@ -981,7 +981,7 @@ export async function handleAccountApi(request: Request, env: AccountEnv, fetche
     // (The code for support only where Google proves the account is theirs: its own Google account, or an address Google vouches for.)
     const theirs = <T extends { google_sub: string | null }>(u: T | null) => (u && (u.google_sub === claims.sub || extra.link) ? u : null);
     const refuse = async (id: string) => {
-      const refused = await supportFor(null, await banRedirect(sql, token, id, `${back}?signin=banned`));
+      const refused = await supportFor(theirs(await getUser(sql, id)), await banRedirect(sql, token, id, `${back}?signin=banned`));
       refused.headers.append("set-cookie", cookie(STATE_COOKIE, "", 0));
       refused.headers.append("set-cookie", cookie(NEXT_COOKIE, "", 0));
       return refused;
diff --git a/packages/server/src/payments-admin.ts b/packages/server/src/payments-admin.ts
index 7ae7e20e5..d2cffe979 100644
--- a/packages/server/src/payments-admin.ts
+++ b/packages/server/src/payments-admin.ts
@@ -60,7 +60,6 @@ export const PAY_LINES = {
   unknown: "Choose an action on this page.",
   dataOpen: "Only for a closed or banned account, which can't sign in. An open account downloads and deletes its own data in Settings.",
   dataGone: "The account was deleted: nothing of it is left to download or erase.",
-  codeBanned: "A banned account shows no code. Its player writes with their username: ask something only they would know.",
   codeWrong: "That isn't this account's support code, or it's too old.",
   codeRight: (at: number) => `That's this account's support code, shown on ${day(at)}.`,
   codeMeans: "It only shows someone can sign in to it: ask something else only the player would know before sending data to a new address.",
@@ -259,7 +258,6 @@ export async function eraseAccount(sql: Sql, by: string, userId: string, now: nu
 export async function dataActions(sql: Sql, userId: string, from: "payments" | "fairplay"): Promise<string> {
   const s = await dataState(sql, userId);
   const why = dataRefusal(s);
-  const noCode = codeRefusal(s);
   const name = s.user?.name ?? DELETED_NAME;
   const back = `<input type="hidden" name="from" value="${from}">`;
   const keeps = s.banned ? " Fair play's file on it stays while the ban stands." : "";
@@ -283,16 +281,13 @@ ${action(
   `Erases it now, as Delete account does.${s.closedAt !== null ? " It can't be reopened after." : ""}${keeps}`,
   back,
 )}
-<form class="row" method="post" action="/admin/payments/account/${esc(userId)}" autocomplete="off"><input type="hidden" name="action" value="support-code">${back}<button disabled hidden></button><input type="text" name="code" placeholder="Support code" aria-label="Support code" required maxlength="20"${noCode ? " disabled" : ""}><button${noCode ? " disabled" : ""}>Check</button><span class="muted">${esc(noCode ?? PAY_LINES.codeMeans)}</span></form>`;
+<form class="row" method="post" action="/admin/payments/account/${esc(userId)}" autocomplete="off"><input type="hidden" name="action" value="support-code">${back}<button disabled hidden></button><input type="text" name="code" placeholder="Support code" aria-label="Support code" required maxlength="20"${why ? " disabled" : ""}><button${why ? " disabled" : ""}>Check</button><span class="muted">${esc(why ?? PAY_LINES.codeMeans)}</span></form>`;
 }
 
-/** Why there's no support code to check for an account, or null: only a closed one shows its player a code. */
-const codeRefusal = (s: Awaited<ReturnType<typeof dataState>>): string | null => dataRefusal(s) ?? (s.closedAt === null ? PAY_LINES.codeBanned : null);
-
 /** Checks a support code for the account open on the page (support-code.ts): whether it's right, and the day it was shown. Never logged. */
 export async function checkSupportCode(sql: Sql, env: Parameters<typeof supportCodeDay>[0], userId: string, typed: string, now: number): Promise<string> {
   const s = await dataState(sql, userId);
-  const why = codeRefusal(s);
+  const why = dataRefusal(s);
   if (why) return why;
   const shown = await supportCodeDay(env, s.user!, typed, now);
   return shown === null ? PAY_LINES.codeWrong : `${PAY_LINES.codeRight(shown)} ${PAY_LINES.codeMeans}`;
diff --git a/packages/server/src/support-code.ts b/packages/server/src/support-code.ts
index 4f36fb9fc..90ca34f4c 100644
--- a/packages/server/src/support-code.ts
+++ b/packages/server/src/support-code.ts
@@ -3,8 +3,8 @@ import { hmac } from "./accounts.ts";
 import { passwordKeys } from "./passwords.ts";
 
 /**
- * Support codes (Dec 24; docs/areas/accounts.md): what a closed account's player emails to show it's theirs, as an account with a
- * username has no email to write from. Shown with the closed message (a ban shows only its line: docs/rules/eric.md), only after a proven sign-in (api.ts), and checked by an admin
+ * Support codes (Dec 24; docs/areas/accounts.md): what a closed or banned account's player emails to show it's theirs, as an account with a
+ * username has no email to write from. Shown with the closed or banned message, only after a proven sign-in (api.ts), and checked by an admin
  * on that account's own page (payments-admin.ts). A code is worked out from the account, the day and when its password was set, under
  * PASSWORD_KEY: nothing is stored, it opens nothing, and a new password ends the old ones.
  */
diff --git a/packages/server/test/support-code.test.ts b/packages/server/test/support-code.test.ts
index 220083845..ce36e08cc 100644
--- a/packages/server/test/support-code.test.ts
+++ b/packages/server/test/support-code.test.ts
@@ -8,7 +8,7 @@ import { supportCode } from "../src/support-code.ts";
 import { memoryDb } from "./memory-db.ts";
 
 /**
- * The code a closed account's player emails to show it's theirs (Dec 24; support-code.ts, docs/areas/accounts.md): shown only after
+ * The code a closed or banned account's player emails to show it's theirs (Dec 24; support-code.ts, docs/areas/accounts.md): shown only after
  * a proven sign-in, checked only by an admin on that account's page, kept nowhere.
  */
 
@@ -89,7 +89,7 @@ afterEach(() => {
 });
 
 describe("a support code is shown only after a proven sign-in", () => {
-  it("to a closed account's right password, never a banned one's; a wrong one answers as for any account, with no code", async () => {
+  it("to a closed or banned account's right password; a wrong one answers as for any account, with no code", async () => {
     const w = await world();
     const ids = { Ann: await w.browser().signUp("Ann"), Bo: await w.browser().signUp("Bo") };
     await w.browser().signUp("Cy");
@@ -105,11 +105,6 @@ describe("a support code is shown only after a proven sign-in", () => {
       const answer = await b.signIn(who);
       expect(answer.status).toBe(403);
       expect(b.jar.has("hc_session")).toBe(false);
-      if (who === "Bo") {
-        expect(b.code()).toBeUndefined();
-        expect(await w.check(ids.Bo, (await supportCode(w.env, (await w.sql.first<{ id: string; pass_at: number }>("SELECT id, pass_at FROM users WHERE id = ?", ids.Bo))!, Date.now()))!)).toBe(PAY_LINES.codeBanned);
-        continue;
-      }
       expect(b.code(), who).toMatch(CODE);
       expect(answer.text).not.toContain(b.code()!);
       expect(await w.check(ids[who], b.code()!)).toContain(right());
@@ -148,12 +143,12 @@ describe("a support code is shown only after a proven sign-in", () => {
     const b = w.browser();
     await b.byCode("pia@gmail.com");
     expect(b.code()).toMatch(CODE);
-    await w.ban(mail.id);
+    delete w.env.PASSWORD_KEY;
     expect((await b.byCode("pia@gmail.com")).status).toBe(403);
     expect(b.code()).toBeUndefined();
   });
 
-  it("by an emailed code, and by Google: its own account, or an address Google vouches for, never one it doesn't; a ban's answer has none", async () => {
+  it("by an emailed code, and by Google: its own account, or an address Google vouches for, never one it doesn't", async () => {
     const w = await world();
     const mail = await signInWithIdentity(w.sql, null, "email", "pia@gmail.com", {}, T0);
     const own = await signInWithIdentity(w.sql, null, "google", "g-own", {}, T0);
@@ -162,17 +157,13 @@ describe("a support code is shown only after a proven sign-in", () => {
       for (const u of [mail, own, far]) await w[act](u.id);
       const b = w.browser();
       expect((await b.byCode("pia@gmail.com")).status).toBe(403);
-      if (act === "ban") expect(b.code()).toBeUndefined();
-      else expect(await w.check(mail.id, b.code()!)).toContain(right());
+      expect(await w.check(mail.id, b.code()!), act).toContain(right());
       for (const [sub, email, u] of [["g-own", "other@example.com", own], ["g-new", "pia@gmail.com", mail]] as const) {
         Object.assign(w.google, { sub, email });
         const g = w.browser();
         await g.google();
         expect(g.jar.has("hc_session")).toBe(false);
-        if (act === "ban") {
-          expect(g.code(), sub).toBeUndefined();
-          continue;
-        }
+        // (A Google account new to us with a banned address makes its own banned account: the code is that one's.)
         const its = (await w.sql.first<{ id: string }>("SELECT id FROM users WHERE google_sub = ?", sub))?.id ?? u.id;
         expect(await w.check(its, g.code() ?? ""), `${act} ${sub}`).toContain(right());
       }
diff --git a/e2e/fairplay.spec.ts b/e2e/fairplay.spec.ts
index cbd5b2f8a..467b76f70 100644
--- a/e2e/fairplay.spec.ts
+++ b/e2e/fairplay.spec.ts
@@ -1,6 +1,6 @@
 import { createHash, createHmac } from "node:crypto";
 import { devices, expect, type Page } from "@playwright/test";
-import { BANNED_LINE, SUPPORT_EMAIL } from "@chessroyale/core";
+import { BANNED_LINE, SUPPORT_CODE_LINE, SUPPORT_EMAIL } from "@chessroyale/core";
 import { START_FEN, applyMove, legalMoves } from "@chessroyale/chess";
 import { duelJudgePlies, duelJudgeVersion, duelPositions } from "@chessroyale/chess/duel";
 import { asServerAdmin, asSignedIn, localSql, named, test, pickMode, pageAccountId } from "./helpers.ts";
@@ -14,12 +14,15 @@ const REVIEW = { authorization: "Bearer e2e-review-token-0123456789" };
  */
 const myId = pageAccountId;
 
-/** The ban screen and nothing else (Eric, Nov 13): only the line, its address a mailto link; no button, menu or board; no sideways scroll. */
-async function onlyTheBan(page: Page) {
+/** The ban screen and nothing else (Eric, Nov 13): only the line, its address a mailto link; no button, menu or board; no sideways scroll.
+ * `code`: who just proved the account is theirs also sees its support code under the line (Dec 24). */
+async function onlyTheBan(page: Page, code = false) {
   await expect(page.locator(".ban-screen")).toBeVisible();
   await expect(page.locator(".ban-line")).toHaveText(BANNED_LINE);
   await expect(page.getByRole("link", { name: SUPPORT_EMAIL })).toHaveAttribute("href", `mailto:${SUPPORT_EMAIL}`);
-  expect((await page.evaluate(() => document.body.innerText)).trim()).toBe(BANNED_LINE);
+  const words = (await page.evaluate(() => document.body.innerText)).trim().replace(/\s+/g, " ");
+  if (code) expect(words.replace(/ [0-9A-Z]{5}-[0-9A-Z]{5}$/, " (code)")).toBe(`${BANNED_LINE} ${SUPPORT_CODE_LINE} (code)`);
+  else expect(words).toBe(BANNED_LINE);
   await expect(page.getByRole("button")).toHaveCount(0);
   await expect(page.locator("canvas, .fd-home, .landing, .board-wrap")).toHaveCount(0);
   expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
@@ -144,11 +147,11 @@ test("a ban means you can't sign in (Eric, Nov 13): a tab open drops to the ban
   await page.close();
   const fresh = await (await browser.newContext({ ...test.info().project.use })).newPage();
   await emailSignIn(fresh, email, "424242");
-  await onlyTheBan(fresh);
+  await onlyTheBan(fresh, true);
   expect(await localSql(fresh, "SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?", id)).toEqual([{ n: 0 }]);
   await fresh.unrouteAll();
   await fresh.goto("/town");
-  await onlyTheBan(fresh);
+  await onlyTheBan(fresh, true);
 
   // Lifted (an appeal by email, answered by a person): the next load is the game again, and the account signs in as before.
   expect(await (await decide("clear")).json()).toMatchObject({ ok: true, status: "cleared" });
```
