import { randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { Agent } from "node:http";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import { defineConfig, devices } from "@playwright/test";

/**
 * The local server (Nov 6): each run starts its own wrangler on E2E_PORT (default 8788), so worktrees side by side each
 * set their own port instead of copying this file. An existing server on the port is used only with E2E_REUSE=1
 * (otherwise Playwright stops with "already used"), so a run never tests another worktree's server and code.
 */
const PORT = Number(process.env.E2E_PORT || 8788);
/**
 * The key of the e2e's SQL route (server/src/e2e-sql.ts), new each run: the local server gets it as E2E_SQL and every request to the
 * route must carry it (e2e/helpers.ts localSql). A dashboard var that survived deploys would still need this run's key. (Set before the
 * workers start, so they inherit it.)
 */
const E2E_SQL_KEY = (process.env.E2E_SQL_KEY ||= randomBytes(24).toString("hex"));
/**
 * The key the local server hashes sign-in codes with (SIGNIN_KEY; server accounts.ts codeHash, Dec 3), new each run: the specs that put a
 * code in the local database (age-gate.spec.ts, fairplay.spec.ts `codeFor`) hash it with the same key. (Set before the workers start.)
 */
const E2E_SIGNIN_KEY = (process.env.E2E_SIGNIN_KEY ||= randomBytes(24).toString("hex"));
// (The key passwords are sealed with, PASSWORD_KEY: this run's own, so sign-up works here.)
const E2E_PASSWORD_KEY = (process.env.E2E_PASSWORD_KEY ||= randomBytes(24).toString("hex"));
/**
 * The local server's `request.cf` is the same wherever the run is (Dec 4, docs/decisions/2026-12-04-e2e-fixed-country.md): wrangler dev
 * (Miniflare) otherwise fills it from workers.cloudflare.com/cf.json, which reports the machine's own country and continent. GitHub sent
 * shard 2 of PR #1221's run to a runner in Chile (Azure chilecentral): the Weekly Cup read country CL, refused sign-up ("open to players in
 * the US and Canada for now") and events.spec failed on both projects and both tries, though nothing in the PR touched it. Off, Miniflare
 * uses its fixed fallback (country US, continent NA). Set here, in the main process, so the webServer and the specs that start their own
 * wrangler (kill-switches.spec.ts) inherit it.
 */
process.env.CLOUDFLARE_CF_FETCH_ENABLED = "false";
/**
 * Where that server keeps its D1 and Durable Objects: a fresh temp folder each run (removed when it ends), as the schema is made at run time
 * and an old `.wrangler` keeps old rows and columns. E2E_KEEP_STATE=1 keeps `.wrangler/state` across runs instead; with
 * E2E_REUSE, set E2E_STATE_DIR to the reused server's folder for the specs that read D1. Set here once, in the main
 * process, so its workers (which load this file again) inherit the same folder (e2e/helpers.ts, `E2E_STATE`).
 */
if (!process.env.E2E_STATE_DIR && process.env.E2E_KEEP_STATE !== "1") {
  const dir = mkdtempSync(join(tmpdir(), "hunchess-e2e-"));
  process.env.E2E_STATE_DIR = dir;
  // (Removed when the run ends, the server stopped: about 6 MB a run, and the disk is shared. Only the process that made it.)
  process.on("exit", () => rmSync(dir, { recursive: true, force: true }));
}
process.env.E2E_STATE_DIR ||= ".wrangler/state";

/** The local Worker's admins (asServerAdmin, e2e/helpers.ts): one address per lane, spec file and project, as files run side by side. */
const ADMINS = [["ops", "admin-tools"], ["ops", "problems"], ["ops", "profile"], ["chat", "chat-mod"], ["chat", "town-chat"], ["chat", "town-chat-history"], ["ops", "shop"], ["ops", "claw"], ["ops", "xp-rewards"], ["ops", "fairplay"], ["ops", "hidden-boss-room"], ["ops", "battle-tower"], ["ops", "tower-party"], ["ops", "ranked-1v1"], ["ops", "trades"], ["chat", "trades"], ["ops", "scoresheets"], ["chat", "scoresheets"], ["ops", "testers"], ["ops", "contact"], ["ops", "welcome-chest"], ["ops", "tutorial-crates"], ["ops", "soundtrack"], ["ops", "anticheat-v1"]]
  .flatMap(([who, file]) => ["phone", "desktop"].map((project) => `${who}-admin-${file}-${project}@e2e.test`))
  .join(",");

/**
 * The browsers run a step below the local server (Dec 2, docs/decisions/2026-12-02-e2e-server-autogroup.md): Chromium starts through
 * `e2e/browser-nice.sh`, at nice +10 and in a scheduler group (autogroup) at +10. Two browsers drawing the town starved the server at the
 * same priority, for 2 to 4 s on CI and up to 16 s in a helper's container (where Linux shares the CPU between sessions first and each
 * browser has its own): replies stalled, the dev proxy dropped them, and whatever test waited failed (live-window:24 on main). Lowering
 * the browsers needs no privilege; raising the server needs SYS_NICE, which Chromium then used to raise its own threads and starved a
 * page's script (tried on CI and dropped). The real server never shares a player's CPU. Linux only; elsewhere Chromium starts as usual.
 */
function niceChromium(): string | undefined {
  if (process.platform !== "linux") return undefined;
  try {
    const { registry } = createRequire(import.meta.url)("playwright-core/lib/server/registry/index");
    const real: string | undefined = registry.findExecutable("chromium-headless-shell")?.executablePath("javascript");
    if (!real || !existsSync(real)) return undefined;
    process.env.E2E_REAL_CHROMIUM = real;
    return join(import.meta.dirname, "e2e", "browser-nice.sh");
  } catch (e) {
    console.warn(`playwright.config.ts: Chromium starts at the server's priority (no headless shell found: ${String(e).slice(0, 120)})`);
    return undefined;
  }
}
const BROWSER_NICE = niceChromium();

/**
 * The tests' own requests never reuse an idle connection (Dec 11, docs/decisions/2026-12-11-e2e-no-idle-reuse.md). `page.request`, the
 * `request` fixture and `route.fetch()` are Node's, not the browser's: in each worker they share one kept-alive pool (Playwright's
 * `httpHappyEyeballsAgent`, with no idle limit of its own), and the local server (workerd) closes a connection idle for 5 s, with no
 * header that says so. A request sent on one just as it closed got no answer: "socket hang up" (fairplay:74's localSql 5.07 s after its
 * last request, main run 48720161792) or ECONNRESET (live-window's route, Nov 14). A browser sends such a request again on a new
 * connection; Node doesn't. So each of these requests opens its own connection, closed after its answer: none is left idle. A
 * Playwright whose agent moved stops the run here, so an upgrade can't drop this unseen. (Set in each process that loads this file:
 * the runner and every worker.)
 */
function noIdleReuse() {
  const require = createRequire(import.meta.url);
  const file = join(dirname(require.resolve("playwright-core/package.json")), "lib", "server", "utils", "happyEyeballs.js");
  const agent: unknown = existsSync(file) ? require(file).httpHappyEyeballsAgent : undefined;
  if (!(agent instanceof Agent)) throw new Error(`playwright.config.ts: Playwright's request agent is no longer ${file}'s httpHappyEyeballsAgent; update noIdleReuse for this Playwright.`);
  // (Node reads it at each request: off, a request asks the server to close its connection, and the agent never pools one.)
  (agent as Agent & { keepAlive: boolean }).keepAlive = false;
  // (And each connection to `localhost` goes straight to 127.0.0.1, where the local server listens. CI's container lists `localhost` as
  // ::1 first, and this agent waits a fixed 300 ms before it tries the next address, however soon the first fails: with a connection per
  // request, every request paid 300 ms there (#1357's run: `connect` 301 ms on each), which moved the tests' timing. The request still
  // says `Host: localhost`.)
  type Connect = (options: { host?: string; hostname?: string }, done: unknown) => unknown;
  const pool = agent as unknown as { createConnection: Connect };
  const connect = pool.createConnection.bind(agent);
  pool.createConnection = (o, done) => connect(o.hostname === "localhost" || o.host === "localhost" ? { ...o, host: "127.0.0.1", hostname: "127.0.0.1" } : o, done);
}
noIdleReuse();

/**
 * A page's fake clock (`page.clock`) never goes back (Dec 30, docs/decisions/2026-12-30-four-retried-tests.md). Playwright runs the page's
 * due timers with a real task between each, then sets the clock to the time that run was for (clockSource `_runTo`), though a `fastForward`
 * may have moved it on meanwhile: the whole jump was undone (landing.spec, #1935; town-afk and town-chat-box hold the clock for the same
 * reason). 8 of 400 jumps were lost on a quiet page. A Playwright whose clock changed stops the run here, so an upgrade can't drop this unseen.
 */
function steadyClock() {
  const require = createRequire(import.meta.url);
  const lib = join(dirname(require.resolve("playwright-core/package.json")), "lib");
  const [file, source] = [join(lib, "server", "clock.js"), join(lib, "generated", "clockSource.js")];
  type Clock = { _initScripts: unknown[]; _browserContext: { addInitScript(progress: unknown, script: string): Promise<unknown> }; _installIfNeeded(progress: unknown): Promise<void>; _evaluateInFrames(script: string): Promise<void> };
  const clock: Clock | undefined = existsSync(file) ? require(file).Clock?.prototype : undefined;
  if (!clock?._installIfNeeded || !clock._evaluateInFrames || !/_advanceNow\(to\) \{/.test(existsSync(source) ? require(source).source : "")) throw new Error(`playwright.config.ts: Playwright's page clock is no longer ${file}'s; update steadyClock for this Playwright.`);
  const install = clock._installIfNeeded;
  const script = "{ const c = globalThis.__pwClock.controller; if (!Object.hasOwn(c, '_advanceNow')) { const on = c._advanceNow; c._advanceNow = (to) => { if (to > c._now.ticks) on.call(c, to); }; } }";
  clock._installIfNeeded = async function (progress) {
    if (this._initScripts.length) return;
    await install.call(this, progress);
    this._initScripts.push(await this._browserContext.addInitScript(progress, script));
    await this._evaluateInFrames(script);
  };
}
steadyClock();

export default defineConfig({
  testDir: "e2e",
  timeout: 300_000,
  reporter: "list",
  // (The app's service worker is off in every test (Dec 11): once it controls a page, Chromium shows Playwright a keepalive request only
  // if routing was on before the worker took the page, and it answers from its cache past page.route. Six slips by Dec 11. A test of the
  // worker itself opts back in with test.use({ serviceWorkers: "allow" }).)
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", serviceWorkers: "block", ...(BROWSER_NICE ? { launchOptions: { executablePath: BROWSER_NICE } } : {}) },
  webServer: {
    // The real Worker and Durable Objects, run locally by wrangler, serving the built app.
    // (Without the engine server container, so the phones' own re-checks are what's tested; see DEPLOY.md.)
    // E2E_PREBUILT=1: the app is already built (CI builds it in its own step), so start wrangler at once.
    // (e2e/dev-proxy-retry.mjs first: the dev proxy sends a request again after a dropped connection, a POST too, Nov 14.)
    // (`TOWN_DOUBLED=1`: the build bakes the test plan's town too, the town twice, for `?towndouble`; a deploy's build never does.)
    // (`FIT_ASKED=1`: a window is fitted to a real size only in a test that asks, e2e/fit.spec.ts; a deploy's build never has it.)
    command: (process.env.E2E_PREBUILT ? "" : "TOWN_DOUBLED=1 FIT_ASKED=1 npm run build && ") + `node e2e/dev-proxy-retry.mjs && npx wrangler dev --port ${PORT} --persist-to ${JSON.stringify(process.env.E2E_STATE_DIR)} --enable-containers=false` + " --var MATCH_FILL_SECONDS:8 --var ENGINE_OFF:1 --var SQUADS_TEST:1 --var MAIA_TEST:1 --var TEST_SWITCHES:1 --var SALES_TEST:1 --var CUTSCENE_HOLD_MS:12000 --var E2E_SQL:" + E2E_SQL_KEY + " --var SIGNIN_KEY:" + E2E_SIGNIN_KEY + " --var PASSWORD_KEY:" + E2E_PASSWORD_KEY + " --var FAIRPLAY_REVIEW_TOKEN:e2e-review-token-0123456789 --var ADMIN_EMAILS:" + ADMINS,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !!process.env.E2E_REUSE,
    timeout: 120_000,
  },
  projects: [
    { name: "phone", use: { ...devices["iPhone 13"], browserName: "chromium" } },
    // `@phone-only` (Nov 6): a test whose subject is game logic, the server or a flow (powers, whole matches, chat,
    // lobbies) runs on the phone alone; layout, the board, home and every guard test of docs/rules/eric.md run on both.
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } }, grepInvert: /@phone-only/ },
  ],
});
