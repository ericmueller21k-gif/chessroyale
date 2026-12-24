import { mkdirSync, writeFileSync } from "node:fs";
import { createHmac } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { localSql, pickMode, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext, type Viewport } from "./nine.ts";
import { facts } from "./probe.ts";
/**
 * Making an account and signing in (claude/signup-password, Dec 24), for real on the local server, each code put into the database: SU_PARTS=forms (the landing's box in its views, every error line, the longest things typed), claim (Get back in: plain,
 * empty, wrong, too many), pick (the username step), account (Settings' rows, the password card, "Confirm your email", home's ranked 1 v 1 greyed), band (the birthday, "Is that right?", the closed account). Of each stop: a picture, what probe.ts finds, and
 * the box of every row, the page's scroll and the main button's foot. signup-report.py says what moves between two stops and what isn't in the window.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
const PARTS = (process.env.SU_PARTS ?? "forms,claim,pick,account,band").split(","), PASS = "seven green lanterns", WIDE = "WWWWWWWWWWWWWWWW", tag = () => `${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 5)}`;
const LONGMAIL = "maximiliana.wolfeschlegelsteinhausenbergerdorff.of.the.northern.league@correspondence-chess-federation.example.com";
const rows = (p: Page) => p.evaluate(() => {
  const vis = (e: Element) => (e as HTMLElement).checkVisibility({ visibilityProperty: true, opacityProperty: true }), r = (e: Element) => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map((n) => Math.round(n * 10) / 10); };
  const root = [...document.querySelectorAll<HTMLElement>('[role="alertdialog"], [role="dialog"]')].filter(vis).at(-1) ?? document.querySelector<HTMLElement>(".signin-box, .pick-name") ?? document.body, out: Record<string, number[]> = { root: r(root) }, seen: Record<string, number> = {};
  for (const e of root.querySelectorAll<HTMLElement>("h1, h2, h3, input:not([type=hidden]), select, button, p, a")) { if (!vis(e) || e.closest("[hidden]")) continue; const k0 = (e.getAttribute("aria-label") || e.innerText || e.className || e.tagName).trim().replace(/\s+/g, " ").slice(0, 34), k = e.matches(".signin-line, .edit-name-line") ? "(line)" : e.matches(".btn-primary, .primary") ? "(main)" : k0; seen[k] = (seen[k] ?? 0) + 1; out[seen[k]! > 1 ? `${k}#${seen[k]}` : k] = r(e); }
  for (const s of [".lp-logo", ".lp-slides", ".lp-dots", ".lp-guest", ".landing-note", ".lp-foot"]) { const e = document.querySelector(s); if (e && vis(e)) out[s] = r(e); }
  const d = document.scrollingElement!, line = root.querySelector<HTMLElement>(".signin-line, .edit-name-line"), lb = line && (() => { const g = document.createRange(); g.selectNodeContents(line); return r({ getBoundingClientRect: () => g.getBoundingClientRect() } as any); })();
  return { rows: out, down: d.scrollHeight - innerHeight, across: d.scrollWidth - innerWidth, at: scrollY, tall: innerHeight, words: line?.innerText ?? "", wordsBox: lb, inside: [root.scrollWidth - root.clientWidth, root.scrollHeight - root.clientHeight], off: [...root.querySelectorAll<HTMLElement>("button, input, select")].filter((e) => vis(e) && (() => { const q = e.getBoundingClientRect(); return q.left < 0 || q.right > innerWidth || (root.matches('[role]') && (q.top < 0 || q.bottom > innerHeight)); })()).map((e) => e.innerText || e.getAttribute("aria-label")) };
});
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id))) for (const part of PARTS)
  test(`signup ${part} on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(400_000); const all: Record<string, unknown> = {}, bad: string[] = [];
    const open = async (vp: Viewport = v) => { const p = await (await viewportContext(browser, vp)).newPage(); p.setDefaultTimeout(12_000); await p.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME); p.on("pageerror", (e) => bad.push(`page error: ${e.message}`));
      await p.route("**/api/auth/config", async (r) => { const real = await (await r.fetch()).json(); await r.fulfill({ json: { ...real, google: true, email: true, onlineNeedsSignIn: true } }); }); await p.route("**/api/auth/email/start", (r) => r.fulfill({ json: { ok: true } })); return p; };
    const snap = async (p: Page, n: string, wait = 350) => { await p.waitForTimeout(wait); all[n] = { ...(await rows(p)), probe: await facts(p) }; await p.screenshot({ path: `${OUT}/${n}--${v.id}.png`, scale: "css" }); };
    const step = async (p: Page, n: string, f: () => Promise<unknown>) => { try { await f(); await snap(p, n); } catch (e) { bad.push(`${n}: ${String(e).replace(/\s+/g, " ").slice(0, 260)}`); await p.screenshot({ path: `${OUT}/${n}-failed--${v.id}.png`, scale: "css" }).catch(() => undefined); } };
    const code = (p: Page, email: string, c: string) => { const at = Date.now(), h = createHmac("sha256", process.env.E2E_SIGNIN_KEY ?? "").update(`code:${email}:${c}`).digest("hex"); return localSql(p, "INSERT OR REPLACE INTO email_codes (email, code_hash, code_seed, expires_at, attempts, sent_at, hour_start, sends_this_hour) VALUES (?, ?, 'e2e', ?, 0, ?, ?, 1)", email, h, at + 600_000, at, at); };
    const F = (p: Page, l: string) => p.getByLabel(l, { exact: true }), B = (p: Page, l: string | RegExp) => p.getByRole("button", { name: l, exact: true }), box = (p: Page) => p.locator(".signin-box");
    const says = async (p: Page, path: string, error: string, go: () => Promise<unknown>, extra = {}) => { await p.route(`**${path}`, (r) => r.fulfill({ status: 400, json: { message: error, ...extra } })); await go(); await p.waitForTimeout(500); await p.unroute(`**${path}`); };
    const signUp = async (p: Page, name: string, email?: string) => { await p.goto("/"); await F(p, "Username").fill(name); await F(p, "Password (8 or more characters)").fill(PASS); if (email) await F(p, "Email (optional)").fill(email); for (let i = 0; i < 6; i++) { await B(p, "Play").click(); /* (The server lets one address make only so many accounts a minute, and all these pages share one.) */ if (await p.getByRole("button", { name: "PLAY", exact: true }).waitFor({ timeout: 9000 }).then(() => true, () => false)) break; await p.waitForTimeout(15_000); } await expect(p.getByRole("button", { name: "PLAY", exact: true })).toBeVisible(); await p.waitForTimeout(800); };
    const p = await open();
    if (part === "forms") {
      await p.goto("/"); await expect(p.getByRole("heading", { name: "Create your account" })).toBeVisible(); await snap(p, "up", 1500);
      const play = () => box(p).getByRole("button", { name: "Play", exact: true }).click(), signin = () => box(p).getByRole("button", { name: "Sign in", exact: true }).click();
      await step(p, "up-noname", play);
      await step(p, "up-short", async () => { await F(p, "Username").fill(WIDE); await F(p, "Password (8 or more characters)").fill("abc"); await play(); });
      await step(p, "up-bademail", async () => { await F(p, "Password (8 or more characters)").fill("p".repeat(120)); await F(p, "Email (optional)").fill(LONGMAIL.replace("@", " ")); await play(); });
      await F(p, "Email (optional)").fill(LONGMAIL);
      for (const [n, t] of [["taken", "That username is taken. Try another."], ["staff", "That name is kept for HunChess staff. Pick another one."], ["hidden", "That name has an invisible character in it. Please type it again."], ["young", "Accounts are for players 13 and older. You can still play as a guest."], ["common", "Too many people use that password. Pick another."], ["fromhere", "Too many tries from here. Wait a minute and try again."]] as const) await step(p, `up-${n}`, () => says(p, "/api/auth/signup", t, play));
      await step(p, "in", () => B(p, "I already have an account").click());
      await step(p, "in-nopass", async () => { await F(p, "Username or email").fill(LONGMAIL); await signin(); });
      await F(p, "Password").fill("x".repeat(90));
      for (const [n, t] of [["wrong", "That username and password don't match."], ["toomany", "Too many wrong passwords. Try again in an hour, or get a code by email."]] as const) await step(p, `in-${n}`, () => says(p, "/api/auth/password", t, signin).catch(() => undefined));
      await step(p, "code", () => box(p).getByRole("button", { name: "Email me a code" }).click());
      await step(p, "code-bademail", async () => { await F(p, "Email").fill("nobody"); await box(p).getByRole("button", { name: "Email me a code" }).click(); });
      await step(p, "code-sent-long", async () => { await F(p, "Email").fill(LONGMAIL); await box(p).getByRole("button", { name: "Email me a code" }).click(); });
      // (The shortest address that pushes something: a made-up one a letter longer each time, in the line as the page writes it.)
all.shortest = await p.evaluate(() => { const l = document.querySelector<HTMLElement>(".signin-line")!.cloneNode(true) as HTMLElement, was = document.querySelector<HTMLElement>(".signin-line")!; was.after(l); was.style.display = "none"; const at = l.querySelector("span") ?? l, d = document.scrollingElement!, m = () => l.nextElementSibling!.getBoundingClientRect(), o: Record<string, number> = {}; at.textContent = "We'll email you a code to sign in with."; const y = m().top, w = m().right; for (let n = 14; n < 90; n++) { at.textContent = `We sent a code to ${"maximilian.wolfeschlegelsteinhausenbergerdorffofthenorthernleagueandsouth".slice(0, n - 10)}@gmail.com. It works for 10 minutes.`; if (!o.cut && at.scrollHeight > at.clientHeight + 1) o.cut = n; if (!o.taller && m().top > y + 1) o.taller = n; if (!o.wider && (m().right > w + 1 || d.scrollWidth > innerWidth)) o.wider = n; } l.remove(); was.style.display = ""; return o; });
      await step(p, "code-wrong", async () => { await F(p, "6-digit code").fill("123456"); await signin(); });
      await step(p, "code-back-in", () => B(p, "Use my password").click()); await step(p, "back-up", () => B(p, "Create an account").click());
      if (v.phone) for (const [n, to, field, main] of [["up", null, "Username", "Play"], ["up2", null, "Password (8 or more characters)", "Play"], ["up3", null, "Email (optional)", "Play"], ["in", "I already have an account", "Username or email", "Sign in"], ["in2", null, "Password", "Sign in"]] as const) {
        // (The keyboard: the window that much shorter once the field has the focus, as a phone that resizes the page does it; and `kb`: what's between the field's top and the button's foot, for one that slides the page up instead.)
        if (to) await B(p, to).click(); await F(p, field).click(); await p.setViewportSize({ width: v.width, height: v.height - (v.height < 700 ? 260 : 335) }); await p.waitForTimeout(500); await F(p, field).evaluate((e) => e.scrollIntoView({ block: "nearest" }));
        const gap = [(await F(p, field).boundingBox())!, (await box(p).getByRole("button", { name: main, exact: true }).boundingBox())!]; await snap(p, `keys-${n}`); (all[`keys-${n}`] as any).kb = { need: Math.round(gap[1]!.y + gap[1]!.height - gap[0]!.y), have: v.height - (v.height < 700 ? 260 : 335), field: Math.round(gap[0]!.y), main: Math.round(gap[1]!.y + gap[1]!.height) }; await p.setViewportSize({ width: v.width, height: v.height }); await p.waitForTimeout(300);
      }
    }
    if (part === "claim") {
      const name = `Bea${tag()}`, email = `${name.toLowerCase()}@example.com`; await signUp(p, name, email); const q = await open();
      await q.goto("/"); await B(q, "I already have an account").click(); await box(q).getByRole("button", { name: "Email me a code" }).click(); await F(q, "Email").fill(email); await box(q).getByRole("button", { name: "Email me a code" }).click(); await q.waitForTimeout(400); await code(q, email, "246810"); await F(q, "6-digit code").fill("246810"); await snap(q, "c-before");
      const go = () => box(q).getByRole("button", { name: "Sign in", exact: true }).click();
      await step(q, "c-claim", async () => { await go(); await expect(q.getByRole("heading", { name: "Get back in" })).toBeVisible(); });
      await step(q, "c-empty", go); await step(q, "c-wrong", async () => { await F(q, "Username").fill(WIDE); await go(); await q.waitForTimeout(600); });
      if (v.phone) await step(q, "c-keys", async () => { await F(q, "Username").click(); await q.setViewportSize({ width: v.width, height: v.height - (v.height < 700 ? 260 : 335) }); await q.waitForTimeout(400); await F(q, "Username").evaluate((e) => e.scrollIntoView({ block: "nearest" })); }), await q.setViewportSize({ width: v.width, height: v.height });
      await step(q, "c-capped", async () => { await F(q, "Username").fill(WIDE); await says(q, "/api/auth/claim", "Too many wrong usernames today. Email support@hunchess.com, or make a new account.", go, { capped: true }); await expect(F(q, "Username")).toBeDisabled(); });
      await step(q, "c-out", () => B(q, "Use my password").click()); await q.context().close();
      const n = await open(); await n.goto("/"); await B(n, "I already have an account").click(); await box(n).getByRole("button", { name: "Email me a code" }).click(); await F(n, "Email").fill(email); await box(n).getByRole("button", { name: "Email me a code" }).click(); await n.waitForTimeout(400); await code(n, email, "135791"); await F(n, "6-digit code").fill("135791"); await box(n).getByRole("button", { name: "Sign in", exact: true }).click(); await expect(n.getByRole("heading", { name: "Get back in" })).toBeVisible();
      await step(n, "c-new", async () => { await B(n, "Make a new account").click(); await n.waitForTimeout(2500); }); await n.context().close();
    }
    if (part === "pick") {
      await p.goto("/?scene=pick-name"); await expect(p.getByRole("heading", { name: "Pick your username" })).toBeVisible({ timeout: 20_000 }); await snap(p, "k-pick", 1000); const go = () => p.locator(".pick-name .btn-primary").click();
      await step(p, "k-none", go); await F(p, "Username").fill(WIDE); for (const [n, t] of [["taken", "That username is taken. Try another."], ["hidden", "That name has an invisible character in it. Please type it again."]] as const) await step(p, `k-${n}`, async () => { await p.route("**/api/me**", (r) => (r.request().method() === "GET" ? r.fallback() : r.fulfill({ status: 400, json: { message: t } }))); await p.route("**/api/me/name", (r) => r.fulfill({ status: 400, json: { message: t } })); await go(); await p.waitForTimeout(400); });
      for (const s of ["edit-name", "edit-name-used", "trial-ended"]) await step(p, `k-${s}`, async () => { await p.goto(`/?scene=${s}`); await p.waitForTimeout(1200); });
    }
    if (part === "account") {
      const name = `W${tag().toUpperCase()}WWWWWWWWWWWWWW`.slice(0, 16), email = `${name.toLowerCase()}.${LONGMAIL}`, dlg = p.locator('[role="dialog"]').last(); await signUp(p, name, email);
      await step(p, "a-card", async () => expect(p.getByRole("dialog", { name: "Confirm your email" })).toBeVisible());
      await step(p, "a-card-wrong", async () => { await F(p, "6-digit code").fill("000000"); await B(p, "Confirm").click(); await p.waitForTimeout(600); });
      await step(p, "a-card-others", () => says(p, "/api/me/email", "Another HunChess account uses that email. Sign in with it to play there, or use a different email here.", () => B(p, "Confirm").click()));
      await p.getByRole("button", { name: "Close" }).last().click(); await step(p, "a-home", async () => p.waitForTimeout(600));
      await step(p, "a-ranked", async () => { const ok = p.getByRole("dialog", { name: /Welcome Crate/ }).getByRole("button", { name: "OK" }); await ok.click({ timeout: 2500 }).catch(() => undefined); await pickMode(p, "1 v 1"); await p.waitForTimeout(500); });
      await step(p, "a-ranked-tap", () => p.getByRole("button", { name: "PLAY", exact: true }).click());
      await p.goto("/settings"); const row = (t: string) => p.locator(".settings-row", { hasText: t }).first();
      await step(p, "a-set-password", () => row("Password").evaluate((e) => e.scrollIntoView({ block: "center" }))); await step(p, "a-set-email", () => row("Your email").evaluate((e) => e.scrollIntoView({ block: "center" })));
      await step(p, "a-set-out", () => p.getByRole("button", { name: /^Sign out everywhere/ }).evaluate((e) => e.scrollIntoView({ block: "center" }))); all.shortestRow = await p.evaluate(() => { const r = [...document.querySelectorAll<HTMLElement>(".settings-row")].find((e) => /Your email/.test(e.innerText))!, t = r.querySelector<HTMLElement>(".fd-toggle-text span:last-child, .fd-toggle-text > span")!, b = r.querySelector("button")!, was = t.textContent; let n = 14; for (; n < 90; n++) { t.textContent = `${"maximilian.wolfeschlegelsteinhausenbergerdorffofthenorthernleagueandsouth".slice(0, n - 10)}@gmail.com. Not confirmed.`; const g = document.createRange(); g.selectNodeContents(t); if (g.getBoundingClientRect().right > b.getBoundingClientRect().left) break; } t.textContent = was; return n; });
      await step(p, "a-email-card", () => row("Your email").getByRole("button").click()); await step(p, "a-email-nopass", async () => { await dlg.getByRole("button", { name: "Email me a code" }).click(); await p.waitForTimeout(300); await F(p, "6-digit code").fill("111111"); await dlg.getByRole("button", { name: "Confirm", exact: true }).click(); });
      if (v.phone) await step(p, "a-email-keys", async () => { await F(p, "The password you have now").click(); await p.setViewportSize({ width: v.width, height: v.height - (v.height < 700 ? 260 : 335) }); await p.waitForTimeout(400); }), await p.setViewportSize({ width: v.width, height: v.height });
      await p.getByRole("button", { name: "Close" }).last().click(); await step(p, "a-pw", () => row("Password").getByRole("button").click());
      await step(p, "a-pw-none", () => B(p, "Save password").click()); await step(p, "a-pw-wrong", async () => { await F(p, "The password you have now").fill("not the one at all"); await F(p, "New password (8 or more characters)").fill("n".repeat(100)); await B(p, "Save password").click(); await p.waitForTimeout(700); });
      if (v.phone) await step(p, "a-pw-keys", async () => { await F(p, "New password (8 or more characters)").click(); await p.setViewportSize({ width: v.width, height: v.height - (v.height < 700 ? 260 : 335) }); await p.waitForTimeout(400); }), await p.setViewportSize({ width: v.width, height: v.height });
    }
    if (part === "band") {
      const who = `Sam${tag()}`; await signUp(p, who); await p.goto("/shop"); await p.locator(".shop-coins-buy").click(); await step(p, "b-headsup", async () => p.waitForTimeout(300)); await p.locator(".coin-heads-up").getByRole("button", { name: "Continue" }).click(); await p.waitForTimeout(400);
      await step(p, "b-ask", () => p.locator(".coins-pack .coins-buy").first().click()); const ask = p.locator(".coin-band"), y = String(new Date().getFullYear() - 10);
      await step(p, "b-picked", async () => { await ask.getByLabel("Birth month", { exact: true }).selectOption("9"); await ask.getByLabel("Birth year", { exact: true }).selectOption(y); });
      await step(p, "b-sure", () => ask.getByRole("button", { name: "Continue" }).click()); await step(p, "b-change", () => ask.getByRole("button", { name: "Change" }).click());
      await step(p, "b-closed", async () => { await ask.getByRole("button", { name: "Continue" }).click(); await p.waitForTimeout(700); await ask.getByRole("button", { name: "Yes" }).click(); await expect(p.getByRole("alertdialog", { name: "Your account is closed" })).toBeVisible(); });
      await step(p, "b-after", () => p.getByRole("alertdialog").getByRole("button", { name: "OK" }).click());
      await step(p, "b-code", async () => { await B(p, "I already have an account").click(); await F(p, "Username or email").fill(who); await F(p, "Password").fill(PASS); await box(p).getByRole("button", { name: "Sign in", exact: true }).click(); await expect(p.getByRole("alertdialog").locator(".support-code")).toBeVisible(); });
    }
    writeFileSync(`${OUT}/signup-${part}--${v.id}.json`, JSON.stringify({ all, bad }, null, 1)); for (const b of bad) console.log(`${part} ${v.id}: ${b}`); await p.context().close();
  });
