import { createHash, createHmac } from "node:crypto";
import { devices, expect, type Page } from "@playwright/test";
import { BANNED_LINE, RESIDENTS, SUPPORT_CODE_LINE, SUPPORT_EMAIL } from "@chessroyale/core";
import { START_FEN, applyMove, legalMoves } from "@chessroyale/chess";
import { duelJudgePlies, duelJudgeVersion, duelPositions } from "@chessroyale/chess/duel";
import { asServerAdmin, asSignedIn, localSql, named, test, pickMode, pageAccountId } from "./helpers.ts";

/** The automated reviewer's token in the local Worker (playwright.config.ts). */
const REVIEW = { authorization: "Bearer e2e-review-token-0123456789" };

/**
 * This page's account id, once the page's own first /api/me has made its account (helpers.ts pageAccountId). A `/api/me` of the test's
 * own right after a `goto` made a second guest, and when the app's answer landed last the page went on as the other one (#1204's CI run).
 */
const myId = pageAccountId;

/** The ban screen and nothing else (Eric, Nov 13): only the line, its address a mailto link; no button, menu or board; no sideways scroll.
 * `code`: who just proved the account is theirs also sees its support code under the line (Dec 24). */
async function onlyTheBan(page: Page, code = false) {
  await expect(page.locator(".ban-screen")).toBeVisible();
  await expect(page.locator(".ban-line")).toHaveText(BANNED_LINE);
  await expect(page.getByRole("link", { name: SUPPORT_EMAIL })).toHaveAttribute("href", `mailto:${SUPPORT_EMAIL}`);
  const words = (await page.evaluate(() => document.body.innerText)).trim().replace(/\s+/g, " ");
  if (code) expect(words.replace(/ [0-9A-Z]{5}-[0-9A-Z]{5}$/, " (code)")).toBe(`${BANNED_LINE} ${SUPPORT_CODE_LINE} (code)`);
  else expect(words).toBe(BANNED_LINE);
  await expect(page.getByRole("button")).toHaveCount(0);
  await expect(page.locator("canvas, .fd-home, .landing, .board-wrap")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
}

/**
 * Every answer the server gives this browser on these routes: the ban answer (403, the line, the app's header). The sign-in's own
 * routes too: the whole device is banned (Eric, Nov 13; ban-gate.ts).
 */
async function everyRouteBanned(page: Page) {
  const routes: [string, "GET" | "POST"][] = [
    ["/api/me", "GET"],
    ["/api/status", "GET"],
    ["/api/auth/config", "GET"],
    ["/api/live", "GET"],
    ["/api/shop", "GET"],
    ["/api/lobby/ABCDE", "GET"],
    ["/api/play", "POST"],
    ["/api/lobby", "POST"],
    ["/api/town/here", "POST"],
    ["/api/auth/logout", "POST"],
    ["/api/auth/email/start", "POST"],
  ];
  for (const [path, method] of routes) {
    const res = method === "GET" ? await page.request.get(path) : await page.request.post(path, { data: {} });
    expect([path, res.status(), res.headers()["x-hc-banned"], await res.json()]).toEqual([path, 403, "1", { banned: true, message: BANNED_LINE }]);
  }
}

/** The real config with email sign-in shown (as where it's set up), and its emailed code planted in the local database. */
async function emailSignIn(page: Page, email: string, code: string) {
  await page.route("**/api/auth/config", async (route) => {
    const real = await route.fetch();
    const body = (await real.json()) as Record<string, unknown>;
    await route.fulfill({ status: real.status(), headers: real.headers(), json: real.ok() ? { ...body, google: true, email: true, onlineNeedsSignIn: true } : body });
  });
  await page.route("**/api/auth/email/start", (route) => route.fulfill({ json: { ok: true } }));
  const at = Date.now();
  // (Keyed as the local server keys it: SIGNIN_KEY, this run's E2E_SIGNIN_KEY in playwright.config.ts. Any seed marks the code live.)
  const hash = createHmac("sha256", process.env.E2E_SIGNIN_KEY ?? "").update(`code:${email}:${code}`).digest("hex");
  await localSql(page, `INSERT OR REPLACE INTO email_codes (email, code_hash, code_seed, expires_at, attempts, sent_at, hour_start, sends_this_hour) VALUES ('${email}', '${hash}', 'e2e', ${at + 600_000}, 0, ${at}, ${at}, 1)`);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await page.getByRole("button", { name: "I already have an account" }).click();
  await page.getByRole("button", { name: "Email me a code" }).click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await page.getByLabel("6-digit code").fill(code);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

test("a ban means you can't sign in (Eric, Nov 13): a tab open drops to the ban line; every URL and API route answers only it; signing in again is refused with no session; a lifted ban signs in as before", async ({ page, browser }) => {
  test.setTimeout(3 * 60_000);
  await named(page, "Banny");
  await page.goto("/?debug");
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  const id = await myId(page);
  // Signed in (an email on the account), home open in this tab.
  await asSignedIn(page, "banny");
  const { email } = (await localSql<{ email: string }>(page, "SELECT email FROM users WHERE id = ?", id))[0]!;
  await page.reload();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();

  // The reviewer's API: a decision needs a written reason; its token never bans (the outside review's finding 6; its review's M1).
  expect((await page.request.post(`/api/admin/fairplay/cases/${id}/decision`, { headers: REVIEW, data: { decision: "ban" } })).status()).toBe(400);
  const refused = await page.request.post(`/api/admin/fairplay/cases/${id}/decision`, { headers: REVIEW, data: { decision: "ban", reason: "e2e: a banned account" } });
  expect(refused.status()).toBe(409);
  expect(((await refused.json()) as { message: string }).message).toMatch(/^a ban is for a person/);
  // Without the token, the API and the review page aren't there.
  expect((await page.request.get(`/api/admin/fairplay/cases/${id}`)).status()).toBe(404);
  const reviewPage = await page.request.get("/admin/fairplay");
  expect([reviewPage.status(), await reviewPage.text()]).toEqual([404, "Not found"]);

  // A person bans the account (from another browser): the tab still open drops to the ban line by itself, on its next request.
  const adminCtx = await browser.newContext();
  const adminPage = await adminCtx.newPage();
  await adminPage.goto("/?debug");
  const adminEmail = `ops-admin-fairplay-${test.info().project.name}@e2e.test`;
  await asServerAdmin(adminPage);
  const decide = (decision: "ban" | "clear") => adminPage.request.post(`/api/admin/fairplay/cases/${id}/decision`, { data: { decision, reason: `e2e: ${decision}` } });
  expect(await (await decide("ban")).json()).toEqual({ ok: true, status: "banned", by: `admin:${adminEmail}` });
  await expect(page.locator(".ban-screen")).toBeVisible({ timeout: 15_000 });
  await onlyTheBan(page);
  // Signed out: the account has no session left, and this browser is marked with it.
  expect(await localSql(page, "SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?", id)).toEqual([{ n: 0 }]);
  expect((await page.context().cookies()).find((c) => c.name === "hc_banned")?.value).toBe(id);

  // Every URL, deep links included: only the ban line.
  for (const url of ["/", "/town", "/play", "/profile", `/profile/${id}`, "/settings", "/lobby/ABCDE", "/boss", "/squads/party/ABCDE", "/faq"]) {
    await page.goto(url);
    await onlyTheBan(page);
  }
  // Every API route, asked directly: the ban answer.
  await everyRouteBanned(page);

  // Anyone looking at the banned player's profile sees "Banned" (and nothing else about it).
  const viewerCtx = await browser.newContext();
  const viewer = await viewerCtx.newPage();
  await viewer.goto(`/profile/${id}`);
  await expect(viewer.getByRole("heading", { name: "Banny" })).toBeVisible();
  await expect(viewer.locator(".fp-banned")).toHaveText("Banned");
  await viewerCtx.close();

  // The device forgetting (its storage cleared, cookies kept): the server still answers only the ban.
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await onlyTheBan(page);
  // The account's own sign-in cookie never gets it past: a session of its own (the mark cleared) is refused, and ended.
  const token = `e2e${Date.now().toString(36)}${"x".repeat(30)}`;
  await localSql(page, "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)", createHash("sha256").update(token).digest("hex"), id, Date.now(), Date.now() + 86_400_000);
  // (From a plain page, where no late answer to the app's page can take the new cookie away; then the app is opened once, since a second
  // load could cut the first one's ban answer off between the session's end and the browser's mark.)
  await page.goto("/robots.txt");
  await page.evaluate(() => localStorage.clear());
  await page.context().clearCookies();
  await page.context().addCookies([{ name: "hc_session", value: token, url: page.url() }]);
  await page.goto("/faq");
  await onlyTheBan(page);
  expect(await localSql(page, "SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?", id)).toEqual([{ n: 0 }]);

  // A fresh browser (no cookies, no storage, no tab left open on the ban screen): signing in to the banned account shows only the
  // ban line, and makes no session. A browser of its own, not this one cleared: the tab still open here has requests on their way,
  // and an answer to one sent before a clear lands after it and marks the browser again, as it should (main's retry-passes, Nov 15:
  // docs/decisions/2026-11-15-fairplay-fresh-browser.md).
  await page.close();
  const fresh = await (await browser.newContext({ ...test.info().project.use })).newPage();
  await emailSignIn(fresh, email, "424242");
  await onlyTheBan(fresh, true);
  expect(await localSql(fresh, "SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?", id)).toEqual([{ n: 0 }]);
  await fresh.unrouteAll();
  await fresh.goto("/town");
  await onlyTheBan(fresh, true);

  // Lifted (an appeal by email, answered by a person): the next load is the game again, and the account signs in as before.
  expect(await (await decide("clear")).json()).toMatchObject({ ok: true, status: "cleared" });
  await adminCtx.close();
  await fresh.reload();
  await expect(fresh.locator(".ban-screen")).toHaveCount(0);
  await emailSignIn(fresh, email, "535353");
  await expect(fresh.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  expect(((await (await fresh.request.get("/api/me")).json()) as { user: { id: string } }).user.id).toBe(id);
});

test("the reviewer's API lists a reported player's case with its evidence", async ({ page, browser }) => {
  test.skip(test.info().project.name !== "desktop", "one run covers it");
  await named(page, "Reporter");
  await page.goto("/?debug");
  const otherCtx = await browser.newContext({ ...devices["iPhone 13"], browserName: undefined } as never);
  const other = await otherCtx.newPage();
  await named(other, "Reported");
  await other.goto("/?debug");
  await expect(other.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  const target = await myId(other);
  // A report from the profile page (no match): a watch case for a person to read.
  await page.goto(`/profile/${target}`);
  // (Oct 28: Report is in the public profile's ••• menu.)
  await page.getByRole("button", { name: "More options" }).click();
  await page.getByRole("menuitem", { name: "Report", exact: true }).click();
  await page.getByRole("button", { name: "Offensive name or icon", exact: true }).click();
  await expect(page.getByText("Thanks, we'll look into it.")).toBeVisible();
  const list = (await (await page.request.get("/api/admin/fairplay/cases?status=watch", { headers: REVIEW })).json()) as { cases: { userId: string; reports: number; status: string }[] };
  expect(list.cases.find((c) => c.userId === target)).toMatchObject({ status: "watch", reports: 1 });
  const detail = (await (await page.request.get(`/api/admin/fairplay/cases/${target}`, { headers: REVIEW })).json()) as { reports: { reason: string; match: string | null }[] };
  expect(detail.reports).toEqual([expect.objectContaining({ reason: "Offensive name or icon", match: null })]);
});

test("the engine pool (Nov 10): pooled accounts' PLAY seats them together, apart from everyone else, with bots after the usual wait; the queue looks the same", { tag: "@phone-only" }, async ({ page, browser }) => {
  test.setTimeout(2 * 60_000);
  const code = (p: Page) => p.evaluate(() => (window as unknown as { match?: { code?: string } }).match?.code).catch(() => undefined);
  const q = `ep-${Date.now().toString(36).slice(-6)}`;
  const open = async (p: Page, name: string, pooled: boolean) => {
    await named(p, name);
    await p.goto(`/?debug&pool=${q}`);
    await expect(p.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
    // (Into the pool as detection would put them: the case's status, which the server reads from the account on each PLAY.)
    if (pooled) await localSql(p, "INSERT INTO fairplay_cases (user_id, status, reason, opened_at, updated_at) VALUES (?, 'pool', 'e2e: the engine pool', ?, ?)", await myId(p), Date.now(), Date.now());
    await pickMode(p);
    return p;
  };
  const clean = await open(page, "Clean", false);
  const a = await open(await (await browser.newContext()).newPage(), "Pooly", true);
  const b = await open(await (await browser.newContext()).newPage(), "Poolette", true);
  for (const p of [clean, a, b]) await p.getByRole("button", { name: "PLAY", exact: true }).click();
  for (const p of [clean, a, b]) await expect.poll(() => code(p)).toBeTruthy();
  // The two pooled players meet each other, never the clean one.
  expect(await code(a)).toBe(await code(b));
  expect(await code(a)).not.toBe(await code(clean));
  // Nothing on screen differs: the same queue lines; bots fill each lobby after the usual wait (8 s here).
  await expect(a.locator(".fd-queue-mode")).toHaveText((await clean.locator(".fd-queue-mode").textContent())!);
  for (const p of [clean, a]) await expect(p.locator(".fd-count-n")).toHaveText("100", { timeout: 20_000 });
  expect(await code(a)).not.toBe(await code(clean));
});

test("HunChess AntiCheat's silent pool in ranked 1 v 1 (Dec 2): pooled accounts meet each other, never an honest one; a pooled one alone meets a resident once they've waited a minute, as anyone does (Eric, Dec 29); the answers look the same", { tag: "@phone-only" }, async ({ page, browser }) => {
  test.setTimeout(4 * 60_000);
  const q = `ap-${Date.now().toString(36).slice(-6)}`;
  // (Each player an account of its own, in the pool or a resident as fair play would have them: read from the account on every ask.)
  const player = async (name: string, as: "honest" | "pooled" | "resident") => {
    const p = as === "honest" && name === "Honest" ? page : await (await browser.newContext()).newPage();
    await named(p, name);
    await p.goto("/?debug");
    const id = await myId(p);
    if (as === "pooled") await localSql(p, "INSERT INTO fairplay_cases (user_id, status, reason, opened_at, updated_at) VALUES (?, 'pool', 'e2e: the silent pool', ?, ?)", id, Date.now(), Date.now());
    if (as === "resident") await localSql(p, "UPDATE users SET resident = 1 WHERE id = ?", id);
    return p;
  };
  type Answer = { code?: string; searching?: boolean; ticket?: string; waitedMs?: number };
  const ask = async (p: Page, ticket?: string): Promise<Answer> => (await (await p.request.post(`/api/1v1/play?pool=${q}${ticket ? `&ticket=${ticket}` : ""}`)).json()) as Answer;
  /** Asks until a game is found or `ms` pass, as the app does: each ask waits on the server a few seconds. */
  const search = async (p: Page, first: Answer, ms: number): Promise<string | null> => {
    const end = Date.now() + ms;
    let a = first;
    while (!a.code && Date.now() < end) a = await ask(p, a.ticket);
    return a.code ?? null;
  };
  const honest = await player("Honest", "honest");
  const p1 = await player("Pooly", "pooled");
  const p2 = await player("Poolette", "pooled");
  // The honest player and a pooled one search first, the same rating: never paired; the answers look alike.
  const [h, a] = [await ask(honest), await ask(p1)];
  expect(Object.keys(a).sort()).toEqual(Object.keys(h).sort());
  expect([h.code, a.code]).toEqual([undefined, undefined]);
  const b = await ask(p2);
  const [hc, ac, bc] = await Promise.all([search(honest, h, 6_000), search(p1, a, 6_000), search(p2, b, 6_000)]);
  expect(ac).toBeTruthy();
  expect(bc).toBe(ac);
  expect(hc).toBeNull();
  // (Out of line, so the resident below can't take the honest player instead: residents meet everyone.)
  await honest.request.post(`/api/1v1/cancel?pool=${q}&ticket=${h.ticket}`);
  // A pooled player alone: a resident in line takes their game once they've waited a minute, as anyone's (RESIDENTS.duel.joinAfterMs; an
  // honest player's minute, the same rule, is in duel-queue.test.ts). (Lone is established: 40 rated games.)
  const p3 = await player("Lone", "pooled");
  await localSql(p3, "INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at, peak, streak) VALUES (?, 1500, 60, 40, 20, 20, 0, 1000, ?, 1000, 0)", await myId(p3), Date.now());
  const res = await player("Rez", "resident");
  const began = Date.now();
  const [c, r] = [await ask(p3), await ask(res)];
  expect([c.code, r.code]).toEqual([undefined, undefined]);
  const found = async (p: Page, first: Answer) => ({ code: await search(p, first, 100_000), took: Date.now() - began });
  const [lone, rez] = await Promise.all([found(p3, c), found(res, r)]);
  expect(lone.code).toBeTruthy();
  expect(rez.code).toBe(lone.code);
  expect(lone.took).toBeGreaterThanOrEqual(RESIDENTS.duel.joinAfterMs);
});

test("the boss results guard (Nov 30): Boss alone results the server records, weighed from the review page, flagged on its bosses tab and cleared by a person; never a ban or the pool", async ({ page, browser }) => {
  await named(page, "Bossy");
  await page.goto("/?debug");
  const id = await myId(page);
  // (A solid online strength of 1,200: a 1 v 1 rating with FAIRPLAY.bosses.duelGames games. With none, or a thin one, they'd be weighed
  // as 1,800, an even chance against Very hard, and quick wins count only against bosses an honest player would probably lose.)
  await localSql(page, "INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws) VALUES (?, 1200, 80, 5, 2, 3, 0)", id);
  // Twelve Boss alone wins against Very hard (Maia 2500) in 10 moves each, as the app posts them, each game timed by the server.
  for (let i = 0; i < 12; i++) {
    const { game } = (await (await page.request.post("/api/xp/solo/start", { data: {} })).json()) as { game: string };
    const res = await page.request.post("/api/results", { data: { mode: "boss", placement: 1, players: 1, teamWon: true, moves: 10, won: true, bossId: "gingerbread", bossLevel: 2500, game } });
    expect(res.ok()).toBe(true);
  }
  const admin = await (await browser.newContext()).newPage();
  await admin.goto("/?debug");
  await asServerAdmin(admin);
  await admin.goto(`/admin/fairplay/case/${id}`);
  await expect(admin.getByRole("heading", { name: "Boss results" })).toBeVisible();
  await expect(admin.locator("td", { hasText: /^Boss alone$/ })).toHaveCount(12);
  await admin.getByRole("button", { name: "Weigh their boss results now" }).click();
  await expect(admin.getByText("Weighed: flagged.")).toBeVisible();
  await expect(admin.getByText(/12 wins in 15 moves or fewer against bosses they'd probably lose, with online strength 1,200: 1 in /)).toBeVisible();
  await admin.goto("/admin/fairplay?status=bosses");
  await expect(admin.getByRole("heading", { name: /^Boss results \(\d+ flagged\)$/ })).toBeVisible();
  await expect(admin.locator(`a[href="/admin/fairplay/case/${id}"]`)).toBeVisible();
  await admin.goto(`/admin/fairplay/case/${id}`);
  await admin.getByPlaceholder("Reason (for the record; required)").fill("e2e: a strong newcomer");
  admin.once("dialog", (d) => void d.accept());
  await admin.getByRole("button", { name: "Clear the boss flag" }).click();
  await expect(admin.getByText("Boss flag cleared.")).toBeVisible();
  expect(await localSql(page, "SELECT status FROM fairplay_boss_flags WHERE user_id = ?", id)).toEqual([{ status: "cleared" }]);
  expect(await localSql(page, "SELECT COUNT(*) AS n FROM fairplay_cases WHERE user_id = ?", id)).toEqual([{ n: 0 }]);
});

/** A ranked 1 v 1 session on a page (`window.duel`, debug): its snapshot, a move, a resignation. */
type DuelHook = { snapshot(): { you: "w" | "b"; phase: string; moves: string[]; end: unknown }; move(uci: string): void; resign(): void };
const duelSnap = (p: Page) => p.evaluate(() => (window as unknown as { duel?: DuelHook }).duel?.snapshot() ?? null).catch(() => null);

test("ranked 1 v 1 (Dec 1): both players' devices score the finished game, each player's moves from the other's device; two real engines agree exactly", async ({ page, browser }) => {
  test.skip(test.info().project.name !== "desktop", "one run covers it");
  test.setTimeout(2 * 60_000);
  const b = await (await browser.newContext()).newPage();
  await named(page, "Judge Ann");
  await named(b, "Judge Bo");
  const pool = `fj${Math.random().toString(36).slice(2, 9)}`;
  await page.goto(`/1v1?nolanding&debug&pool=${pool}`);
  await expect(page.locator(".dv-search")).toContainText("Finding opponent…");
  await b.goto(`/1v1?nolanding&debug&pool=${pool}`);
  for (const p of [page, b]) await expect.poll(async () => (await duelSnap(p))?.phase, { timeout: 30_000 }).toBe("play");
  const white = (await duelSnap(page))!.you === "w" ? page : b;
  const black = white === page ? b : page;
  // Twelve plies, then Black resigns: an Italian game to the end of the book (8 plies), then White's king steps out of theory (Ke2), so
  // White's 9th and 11th and Black's 10th and 12th are scored. (Theory is never scored: the main line's c3, d6, O-O, O-O wouldn't be.)
  const line = ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "g8f6", "d2d3", "f8c5", "e1e2", "d7d6", "c2c3", "e8g8"];
  for (const [ply, m] of line.entries()) {
    const p = ply % 2 === 0 ? white : black;
    await expect.poll(async () => (await duelSnap(p))?.moves.length).toBe(ply);
    await p.evaluate((uci) => (window as unknown as { duel: DuelHook }).duel.move(uci), m);
  }
  await expect.poll(async () => (await duelSnap(black))?.moves.length).toBe(line.length);
  await black.evaluate(() => (window as unknown as { duel: DuelHook }).duel.resign());
  // Both devices post their numbers; with every ply from both, the game settles at once.
  const ids = { w: await myId(white), b: await myId(black) };
  const row = () => localSql(page, "SELECT fair_at, checked FROM ranked_1v1_games WHERE white_id = ? AND black_id = ?", ids.w, ids.b) as Promise<{ fair_at: number | null; checked: string | null }[]>;
  await expect.poll(async () => (await row())[0]?.fair_at ?? null, { timeout: 60_000 }).not.toBeNull();
  const checked = JSON.parse((await row())[0]!.checked!) as Record<"w" | "b", { src: string; n: Record<string, number | number[]>; m: unknown[] }>;
  for (const c of ["w", "b"] as const) {
    expect(checked[c].src).toBe("devices");
    // (Both apps name the same build, so their numbers are compared and agree: nothing waits for our program. Both plies a side are drawn for it to
    // score later, which it hasn't here. Jan 1.)
    expect(checked[c].n).toEqual({ agreed: 2, ours: 0, missing: 0, spot: [2, 0] });
    expect(checked[c].m).toHaveLength(2);
  }
});

test("ranked 1 v 1 (Dec 1): a cheating account's games, posted by both devices and priced by our program, put it in the silent pool on their own (HunChess AntiCheat, Dec 2); the review page's 1 v 1 tab lists it with its signals, its case page each checked game; never a ban", async ({ page, browser }) => {
  test.skip(test.info().project.name !== "desktop", "one run covers it");
  await named(page, "Engine Ed");
  await page.goto("/?debug");
  const ed = await myId(page);
  const other = await (await browser.newContext()).newPage();
  await named(other, "Honest Hal");
  await other.goto("/?debug");
  const hal = await myId(other);
  // Three finished ranked games, not yet checked (the review of #1120, N1: the automatic path, post → settle → flag). Each device posts
  // the judge's numbers for every ply (as the app's duel-judge.ts does): Ed's moves the engine's best by 6 points (a hard find every
  // time), Hal's a person's (a 6-point slip every other move). Both devices' numbers alike: each player's moves agreed.
  // (A legal game of 48 plies, the same every run: a move picked from the legal ones by a simple generator.)
  const moves: string[] = [];
  for (let i = 0, x = 7, fen = START_FEN; i < 48; i++) {
    const legal = legalMoves(fen);
    x = (x * 1103515245 + 12345) % 2147483648;
    moves.push(legal[x % legal.length]!);
    fen = applyMove(fen, moves.at(-1)!);
  }
  const fens = duelPositions(moves);
  const hash = (m: string) => [...m].reduce((a, ch) => a + ch.charCodeAt(0), 0);
  const reports = Object.fromEntries(
    duelJudgePlies(moves).map((ply) => {
      const played = moves[ply]!;
      const ed = ply % 2 === 0;
      const score = (m: string) => (m === played ? (ed || ply % 4 < 2 ? 0.56 : 0.5) : (ed ? 0.5 : 0.56) - (hash(m) % 30) / 100);
      const all = legalMoves(fens[ply]!).map((m) => ({ move: m, expected: score(m) }));
      const top = [...all].sort((a, b) => b.expected - a.expected).slice(0, 8);
      return [String(ply), { top, extra: top.some((t) => t.move === played) ? [] : all.filter((a) => a.move === played) }];
    }),
  );
  const now = Date.now();
  for (let k = 0; k < 3; k++) {
    const id = `EDGM${"ABC"[k]}-${now}`;
    await localSql(
      page,
      `INSERT INTO ranked_1v1_games (id, white_id, black_id, control, result, reason, moves, times, started_at, ended_at, nonce, pre)
       VALUES (?, ?, ?, 'blitz', '1-0', 'resign', ?, ?, ?, ?, 'e2e', ?)`,
      id,
      ed,
      hal,
      moves.join(" "),
      moves.map(() => 3000).join(","),
      now - (4 - k) * 600_000,
      now - (3 - k) * 600_000,
      JSON.stringify({ w: { r: 1500, rd: 120, g: 10 + k }, b: { r: 1500, rd: 120, g: 30 + k } }),
    );
    // Both devices post with their build (the answer says only that it came); the second settles it at once.
    const version = { app: "e2e", engine: duelJudgeVersion() };
    const settled = async () => (await localSql<{ at: number | null }>(page, "SELECT fair_at AS at FROM ranked_1v1_games WHERE id = ?", id))[0]!.at !== null;
    for (const [p, after] of [[page, false], [other, true]] as const) {
      expect(await (await p.request.post("/api/1v1/judge", { data: { game: id, reports, version } })).json()).toEqual({ ok: true });
      expect(await settled()).toBe(after);
    }
  }
  // Our residents' program prices the moves (the human-move check, v2): a person at Ed's level almost never finds his, Hal's are plain.
  const program = { "x-e2e-sql": process.env.E2E_SQL_KEY ?? "" };
  const { sides } = (await (await page.request.get("/api/admin/residents/human?limit=20", { headers: program })).json()) as { sides: { game: string; side: "w" | "b"; level: number; plies: { ply: number }[] }[] };
  expect(sides.filter((x) => x.game.startsWith("EDGM"))).toHaveLength(6);
  for (const x of sides.filter((y) => y.game.startsWith("EDGM"))) {
    const at = x.side === "w" ? [0.03, 0.12, 0.03] : [0.5, 0.3, 0.5];
    const prices = Object.fromEntries(x.plies.map((p) => [p.ply, at]));
    expect((await page.request.post("/api/admin/residents/human", { data: { game: x.game, side: x.side, level: x.level, prices }, headers: program })).ok()).toBe(true);
  }
  const admin = await (await browser.newContext()).newPage();
  await admin.goto("/?debug");
  await asServerAdmin(admin);
  await admin.goto(`/admin/fairplay/case/${ed}`);
  await expect(admin.getByRole("heading", { name: "1 v 1 games (3)" })).toBeVisible();
  // (Pooled by detection on its own, no press: the case says why.)
  await expect(admin.locator(".card", { hasText: /^Status: pool/ })).toContainText("1 v 1: ");
  await expect(admin.locator(".card", { hasText: /^1 v 1 level: review/ })).toBeVisible();
  await admin.getByRole("button", { name: "Weigh their 1 v 1 games now" }).click();
  await expect(admin.getByText(/^1 v 1 level: review \(evidence [\d.]+\)\.$/)).toBeVisible();
  // Each checked game: both devices agreed on every move (two a side drawn for our program, not scored yet), and every move of Ed's near the engine's best.
  await expect(admin.locator(".card", { hasText: /(\d+) agreed by both devices, 0 scored by our program \(0 of 2 drawn at random\), 0 scored by nobody.*The judge's numbers: near the engine's best on \1 of \1 moves checked/ })).toHaveCount(3);
  // The 1 v 1 tab: Ed, at review and pooled, with his signals; Hal nowhere.
  await admin.goto("/admin/fairplay?status=1v1");
  const row = admin.locator("tr", { has: admin.locator(`a[href="/admin/fairplay/case/${ed}"]`) });
  await expect(row).toContainText("review");
  await expect(row).toContainText(/evidence [\d.]+ over \d+ games · against a person at \d+: engine share p \d+% .* · one game: [\d.]+ over \d+ moves/);
  await expect(admin.locator(`a[href="/admin/fairplay/case/${hal}"]`)).toHaveCount(0);
  // The reviewer's API reads the same; never a ban.
  const detail = (await (await page.request.get(`/api/admin/fairplay/cases/${ed}`, { headers: REVIEW })).json()) as { case: { status: string }; duel: { level: string } };
  expect(detail).toMatchObject({ case: { status: "pool" }, duel: { level: "review" } });
});

test("Rank Protection (Dec 2): a person's ban on the review page gives each opponent back the rank points they lost to the banned player; the case page shows the total; the opponent's next visit shows the notice once, with OK", async ({ page, browser }) => {
  // Hal (placed, 1000 on the ladder) lost a ranked game to Carl (18 points) and beat him in another (nothing to give back for that one).
  await named(page, "Honest Hal");
  await page.goto("/?debug");
  const hal = await myId(page);
  const carlPage = await (await browser.newContext()).newPage();
  await named(carlPage, "Cheat Carl");
  await carlPage.goto("/?debug");
  const carl = await myId(carlPage);
  await carlPage.context().close();
  await localSql(page, "INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_at, peak, streak) VALUES (?, 1600, 60, 40, 20, 20, 0, 1000, ?, 1018, 0)", hal, Date.now());
  const now = Date.now();
  const game = (id: string, result: string, halPoints: number, endedAt: number) =>
    localSql(
      page,
      `INSERT INTO ranked_1v1_games (id, white_id, black_id, control, result, reason, moves, times, started_at, ended_at, nonce, white_points, black_points)
       VALUES (?, ?, ?, 'blitz', ?, 'resign', 'e2e4 e7e5', '1000,1000', ?, ?, 'e2e', ?, ?)`,
      id,
      carl,
      hal,
      result,
      endedAt - 300_000,
      endedAt,
      -halPoints,
      halPoints,
    );
  await game(`RPLOST-${now}`, "1-0", -18, now - 3_600_000);
  await game(`RPWON-${now}`, "0-1", 15, now - 1_800_000);
  // A person bans Carl on his case page: the points go back at once, and the page says how many.
  const admin = await (await browser.newContext()).newPage();
  await admin.goto("/?debug");
  await asServerAdmin(admin);
  await admin.goto(`/admin/fairplay/case/${carl}`);
  // (Dec 23: Enter in the reason presses nothing, and Ban asks first; canceled, nothing happens.)
  const asked: string[] = [];
  let answer = false;
  admin.on("dialog", (d) => {
    asked.push(d.message());
    void (answer ? d.accept() : d.dismiss());
  });
  const banned = () => localSql(page, "SELECT status FROM fairplay_cases WHERE user_id = ? AND status = 'banned'", carl);
  const reason = admin.getByPlaceholder("Reason (for the log; required)");
  await reason.fill("e2e: engine moves");
  await reason.press("Enter");
  await expect(reason).toHaveValue("e2e: engine moves");
  expect(asked).toEqual([]);
  const ban = admin.getByRole("button", { name: "Ban (can't sign in)" });
  await ban.click();
  await expect.poll(() => asked.length).toBe(1);
  expect(asked[0]).toMatch(/^Ban Cheat Carl\? They can't sign in/);
  expect(await banned()).toEqual([]);
  answer = true;
  await ban.click();
  await expect(admin.getByText("Done.", { exact: true })).toBeVisible();
  await expect(admin.locator(".card", { hasText: /^Rank Protection:/ })).toHaveText("Rank Protection: 18 rank points given back to 1 player over 1 match");
  expect((await localSql<{ ladder: number }>(page, "SELECT ladder FROM ranked_1v1 WHERE user_id = ?", hal))[0]!.ladder).toBe(1018);
  // Hal's next visit: the notice, never naming Carl or the game; OK, and it's gone for good.
  await page.goto("/");
  const notice = page.getByRole("dialog", { name: "Rank Protection" });
  await expect(notice).toHaveText(/A recent opponent was found playing unfairly\. You've been given back 18 rank points\./);
  await expect(notice).not.toContainText("Carl");
  await notice.getByRole("button", { name: "OK", exact: true }).click();
  await expect(notice).toHaveCount(0);
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
  await expect(notice).toHaveCount(0);
  // A second ban decision pays nothing more.
  await admin.goto(`/admin/fairplay/case/${carl}`);
  await admin.getByPlaceholder("Reason (for the log; required)").fill("e2e: still banned");
  await admin.getByRole("button", { name: "Ban (can't sign in)" }).click();
  await expect(admin.getByText("Done.", { exact: true })).toBeVisible();
  await expect(admin.locator(".card", { hasText: /^Rank Protection:/ })).toHaveText("Rank Protection: 18 rank points given back to 1 player over 1 match");
  expect((await localSql<{ ladder: number }>(page, "SELECT ladder FROM ranked_1v1 WHERE user_id = ?", hal))[0]!.ladder).toBe(1018);
  await admin.context().close();
});

test("the admins' Payments tab (Dec 2, payments PR 10): beside Fair play; a player found by id, their purchases; Refund everything asked first, then what happened, and greyed once done; Lift hold and Reopen greyed with why", async ({ page, browser }) => {
  test.skip(test.info().project.name !== "desktop", "the admin pages are computer-first");
  // A player with two purchases through the stand-in checkout (the real rule and credit), the band answered first, as the coin screen does.
  const me = await asSignedIn(page, "payer");
  await page.goto("/profile");
  const origin = new URL(page.url()).origin;
  const post = (path: string, data: unknown) => page.request.post(path, { headers: { origin, "content-type": "application/json" }, data });
  expect((await post("/api/buy/band", { band: "18+" })).ok()).toBe(true);
  expect((await post("/api/buy/fake", { pack: "coins-200" })).ok()).toBe(true);
  expect((await post("/api/buy/fake", { pack: "coins-520" })).ok()).toBe(true);

  const admin = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await admin.goto("/?debug");
  await asServerAdmin(admin);
  // The tab bar on both admin pages: Fair play, then Payments.
  await admin.goto("/admin/fairplay");
  await admin.locator("nav.tabs").getByRole("link", { name: "Payments" }).click();
  await expect(admin.getByRole("heading", { name: "Payments", level: 1 })).toBeVisible();
  await expect(admin.locator("nav.tabs").getByRole("link", { name: "Fair play" })).toBeVisible();
  await admin.getByPlaceholder("An account id, email, order number or Stripe id").fill(me);
  await admin.getByRole("button", { name: "Find" }).click();
  await expect(admin.getByRole("heading", { name: "Purchases (2)" })).toBeVisible();
  // Nothing hidden: the actions that don't apply show greyed, with why beside them.
  await expect(admin.getByRole("button", { name: "Lift hold" })).toBeDisabled();
  await expect(admin.getByText("This account isn't held.")).toBeVisible();
  await expect(admin.getByRole("button", { name: "Reopen" })).toBeDisabled();
  await expect(admin.getByText("This account isn't closed.")).toBeVisible();
  // Refund everything asks first: cancelled, nothing happens.
  const all = admin.getByRole("button", { name: "Refund everything" });
  admin.once("dialog", (d) => void d.dismiss());
  await all.click();
  await expect(all).toBeEnabled();
  await expect(admin.getByRole("button", { name: "Refund in full" })).toHaveCount(2);
  // Then accepted: both refunded in full, once, and the page says what happened; the button greys and the log has the admin's action.
  let asked = "";
  admin.once("dialog", (d) => {
    asked = d.message();
    void d.accept();
  });
  await all.click();
  await expect(admin.getByText("Refunded 2 purchases: 720 coins taken back and $6.98 before tax (2 sent, 0 pending). It counts as one refund toward the hold.")).toBeVisible();
  expect(asked).toMatch(/^Refund everything for .+\? 2 purchases, \$6\.98 before tax\./);
  await expect(all).toBeDisabled();
  await expect(admin.getByText("Nothing to refund: every purchase is refunded or charged back already.")).toBeVisible();
  await expect(admin.locator("td", { hasText: /^refund everything$/ })).toHaveCount(1);
  // The lists: both refunds, by support, newest first.
  await admin.getByRole("link", { name: "← Payments" }).click();
  await expect(admin.locator("#refunds + .card tr", { hasText: "support" }).filter({ has: admin.locator(`a[href="/admin/payments/account/${me}"]`) })).toHaveCount(2);
  await admin.context().close();
});
