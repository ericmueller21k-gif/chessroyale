/**
 * The ops page (`/admin/ops`, server-rendered, admins only, as `/admin/fairplay`): the health view on top, then the most
 * frequent errors (the app's and the server's, last 24 hours and 7 days, with their versions) and players' reports
 * (bugs with their full diagnostics, feedback, ideas) by id or by kind. The health view as JSON for scripts
 * (`/api/admin/health`: `npm run ops:report`): admins, or a request that came through Cloudflare Access for its
 * application (access.ts). Anyone else gets "Not found". See docs/areas/ops.md, "Errors and player reports", "Health". Also the
 * item ledger's backfill (POST /api/admin/ledger/backfill: ledgerBackfill below).
 */
import { frontDoorSection, funnelCounts } from "./funnel.ts";
import { ACTIVITY_LINES, FRIEND_BOTS, OPS, RECLUSE_STATS } from "@chessroyale/core";
import { d1Sql, ensureSchema, type Sql } from "./accounts.ts";
import { adminPage, adminSession, esc, staleAdmin, when, type AdminEnv } from "./admin.ts";
import { cleanOrder } from "./purchases.ts";
import { refundOrder } from "./payments-admin.ts";
import { refundSender } from "./stripe.ts";
import { REPORT_KINDS, latestReports, reportById, topErrors, type ErrorRow, type ProblemsEnv, type ReportKind, type ReportRow } from "./problems.ts";
import { viaAccess, type AccessEnv } from "./access.ts";
import { health, type Health } from "./health.ts";
import { alertState, alertsStatus, SIGNALS, type AlertEnv, type Signal } from "./alerts.ts";
import { backfillLedger, ledgerCheck } from "./ledger.ts";
import { friendBots } from "./friend-bots.ts";
import { fightDays, fightsView, pct, strengthLabel, type BandLine, type FightListed, type FightsView, type Rate } from "./recluse-stats.ts";
import type { EngineEnv } from "./engine.ts";
import type { Env } from "./index.ts";

/** The kinds as the page names them. */
const KIND_NAMES: Record<ReportKind, string> = { bug: "Bugs", feedback: "Feedback", idea: "Ideas" };

const notFound = () => new Response("Not found", { status: 404, headers: { "content-type": "text/plain", "cache-control": "no-store" } });

/** Diagnostics as stored (JSON), pretty-printed for reading. */
const pretty = (s: string) => {
  try {
    return JSON.stringify(JSON.parse(s), null, 2);
  } catch {
    return s;
  }
};

type OpsEnv = AdminEnv & ProblemsEnv & AccessEnv & EngineEnv & AlertEnv & Pick<Env, "LIVE">;

/**
 * GET /admin/ops[?report=ID][&q=TEXT: only errors whose message contains it][&kind=bug|feedback|idea: only reports of
 * that kind], and GET /api/admin/health (the health view as JSON); null for other paths.
 */
export async function handleOpsAdmin(request: Request, env: OpsEnv): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname === "/api/admin/ledger/backfill") return ledgerBackfill(request, env);
  if (url.pathname === "/api/admin/payments/refund") return supportRefund(request, env);
  const api = url.pathname === "/api/admin/health";
  if (url.pathname !== "/admin/ops" && !api) return null;
  if (!env.DB || request.method !== "GET") return notFound();
  const sql = d1Sql(env.DB);
  const now = Date.now();
  if (api) {
    // A script through Access needs no session (nor D1 to answer that it may look); an admin's browser, its session.
    const access = await viaAccess(request, env, now);
    if (!access) {
      await ensureSchema(sql, env.DB);
      const session = await adminSession(sql, env, request, now);
      if (!session) return notFound();
      if ("stale" in session) return staleAdmin(request);
    }
    await ensureSchema(sql, env.DB).catch(() => undefined);
    const [h, alerts] = await Promise.all([health(env, sql, now), alertsView(env, sql)]);
    return new Response(JSON.stringify({ ...h, alerts }), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
  }
  await ensureSchema(sql, env.DB);
  const session = await adminSession(sql, env, request, now);
  if (!session) return notFound();
  if ("stale" in session) return staleAdmin(request);
  const user = session.user;
  const id = (url.searchParams.get("report") ?? "").trim().toUpperCase();
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
  const kind = REPORT_KINDS.find((k) => k === url.searchParams.get("kind")) ?? "";
  const found = /^[A-Z2-9]{6}$/.test(id) ? await reportById(sql, id) : null;
  // (The Hidden Boss's fights: `?fights=N`, the last N days; RECLUSE_STATS.days by default.)
  const days = fightDays(url.searchParams.get("fights"));
  const [errors, reports, h, alerts, bots, front, fights] = await Promise.all([
    topErrors(sql, now, 30, q),
    latestReports(sql, 50, kind),
    health(env, sql, now),
    alertsView(env, sql),
    friendBots(sql, user!.id, now),
    funnelCounts(sql, now),
    fightsView(sql, now, days),
  ]);
  return adminPage("Ops", page(user!.email!, { ...h, alerts }, { id, q, kind }, found, errors, reports) + frontDoorSection(front) + recluseSection(fights) + botsSection(bots));
}

/** Alerts to Discord (alerts.ts): on or off and why, and what's paging now. */
export interface AlertsView {
  on: boolean;
  why: string;
  paging: Signal[];
}
async function alertsView(env: AlertEnv, sql: Sql): Promise<AlertsView> {
  const s = await alertState(sql);
  return { ...alertsStatus(env), paging: (Object.keys(SIGNALS) as Signal[]).filter((k) => s.signals[k].pagedAt) };
}

/**
 * POST /api/admin/ledger/backfill (an admin's session, from the site itself: the origin is checked): the item ledger's backfill
 * (ledger.ts, backfillLedger), run once after the ledger's part II is live; running it again adds nothing. Answers {legs}: how many it
 * wrote, and {disagree}: the accounts the daily check still finds (none, unless a balance changed outside the ledger meanwhile).
 */
async function ledgerBackfill(request: Request, env: OpsEnv): Promise<Response> {
  if (!env.DB || request.method !== "POST") return notFound();
  const sql = d1Sql(env.DB);
  const now = Date.now();
  await ensureSchema(sql, env.DB);
  const session = await adminSession(sql, env, request, now);
  if (!session) return notFound();
  if ("stale" in session) return staleAdmin(request);
  const legs = await backfillLedger(sql, now);
  const disagree = (await ledgerCheck(sql, OPS.ledgerCheck.accounts)).length;
  return new Response(JSON.stringify({ legs, disagree }), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}

/**
 * POST /api/admin/payments/refund {order} (an admin's session, from the site itself: the origin is checked; payments PR 9, the email
 * path): a purchase refunded in full by the order number a player emailed support (purchases.ts claimRefund's rule, through
 * payments-admin.ts refundOrder, which writes it to the Payments tab's log with the admin). Answers {coins, cents, sent}, or 409 with why
 * not. The Payments tab (PR 10) has the same as a button on each purchase.
 */
async function supportRefund(request: Request, env: OpsEnv): Promise<Response> {
  if (!env.DB || request.method !== "POST") return notFound();
  const sql = d1Sql(env.DB);
  const now = Date.now();
  await ensureSchema(sql, env.DB);
  const session = await adminSession(sql, env, request, now);
  if (!session) return notFound();
  if ("stale" in session) return staleAdmin(request);
  const admin = session.user;
  const { order } = (await request.json().catch(() => ({}))) as { order?: unknown };
  const by = `admin:${admin!.email!.toLowerCase()}`;
  const r = typeof order === "string" ? await refundOrder(sql, by, order, now, refundSender(env)) : { ok: false as const, message: "Type the order number." };
  // (Each support refund logged with the admin who made it and the order: in the Payments tab's log (refundOrder), and here for the
  // Worker's logs, as test-accounts.ts logs its changes: the design's section 5.)
  if (r.ok) console.log(`support refund of order ${cleanOrder(order as string)} by admin:${admin!.email}: ${r.coins} coins, ${r.cents} cents, ${r.sent ? "sent" : "pending"}`);
  return new Response(JSON.stringify(r.ok ? { coins: r.coins, cents: r.cents, sent: r.sent } : { message: r.message }), {
    status: r.ok ? 200 : 409,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

/** Where a fight was, in words (recluse-stats.ts FightKind). */
const FIGHT_WHERE: Record<FightListed["kind"], string> = { room: "His room", tower: "Battle Tower", party: "Boss party", raid: "Raid", final: "50 v 50 final" };

/** How far a listed fight got, in words. */
function fightReached(f: FightListed): string {
  if (f.boards_won !== null) return `Phase 2, ${f.boards_won} ${f.boards_won === 1 ? "board" : "boards"} won`;
  if (f.man_beaten) return "Beat the man";
  return f.child_beaten === 0 ? "The child" : "The man";
}

/**
 * The Hidden Boss's fights (recluse-stats.ts; Eric, Dec 13: "It should have its separate sort of measuring stick"): his online fights in
 * the window added up by the team's rating band, a table for each of his strength settings in force (the newest first), and the latest
 * few. A rate shows its count and what it's out of; a dash, out of nothing.
 */
function recluseSection(v: FightsView): string {
  const rate = (r: Rate) => {
    const p = pct(r);
    return p === null ? "–" : `${p}% <span class="muted">(${r.n} of ${r.of})</span>`;
  };
  const num = (n: number | null) => (n === null ? "–" : String(n));
  const line = (l: BandLine, all = false) =>
    `<tr><td>${all ? "<b>All</b>" : esc(l.name)}</td><td>${l.fights}</td><td>${num(l.avgRating)}</td><td>${rate(l.childBeaten)}</td><td>${rate(l.manBeaten)}</td><td>${rate(l.phase2Won)}</td><td>${num(l.boardsWon)}</td><td>${num(l.heartsLost)}</td><td>${rate(l.won)}</td><td>${l.noResult}</td></tr>`;
  const head =
    "<tr><th>Team's rating</th><th>Fights</th><th>Avg rating</th><th>Child beaten</th><th>Man beaten</th><th>Phase 2 won</th><th>Boards won</th><th>Hearts lost</th><th>Team won</th><th>No result</th></tr>";
  const tables = v.tables
    .map(
      (t) => `<p><b>${esc(strengthLabel(t.strength, t.raw))}</b> · latest fight ${when(t.last)}</p>
<div class="scroll"><table>${head}${t.bands.map((l) => line(l)).join("")}${t.bands.length > 1 ? line(t.all, true) : ""}</table></div>`,
    )
    .join("");
  const latest = v.latest
    .map(
      (f) =>
        `<tr><td>${when(f.at)}</td><td>${FIGHT_WHERE[f.kind] ?? esc(f.kind)}${f.test ? ' <span class="muted">(test)</span>' : ""}</td><td>${f.people}${f.bots ? ` + ${f.bots} ${f.bots === 1 ? "bot" : "bots"}` : ""}</td><td>${num(f.avg_rating)}</td><td>${fightReached(f)}</td><td>${esc(f.outcome)} (${esc(f.how)})</td></tr>`,
    )
    .join("");
  return `<h2 id="recluse-fights">The Hidden Boss's fights</h2><div class="card">
<p class="muted">His online fights in the last ${v.days} ${v.days === 1 ? "day" : "days"}, test fights left out (${v.tests} in the window). A fight's band is its
team's average rating at its start (people only). Child beaten is of the fights that met him; Man beaten and Team won are of every fight;
Phase 2 won is of the fights that reached phase 2 and were decided. Boards won and Hearts lost (the people's boards) are the average of
those phase 2 fights.</p>
<form class="row" method="get" action="/admin/ops#recluse-fights"><label>Days <input type="number" name="fights" min="1" max="${RECLUSE_STATS.maxDays}" value="${v.days}"></label><button>Show</button></form>
${tables || '<p class="muted">No fights in this window.</p>'}
<p><b>The latest fights</b> (tests too)</p>
<div class="scroll"><table><tr><th>Started</th><th>Where</th><th>People</th><th>Avg rating</th><th>Reached</th><th>Result</th></tr>
${latest || '<tr><td colspan="6" class="muted">None.</td></tr>'}</table></div></div>`;
}

/**
 * Friend bots (friend-bots.ts): the admin's own, each with what its friends list shows now, and the buttons to add or remove them.
 * Remove stays, greyed, while there are none (nothing hidden).
 */
function botsSection(bots: Awaited<ReturnType<typeof friendBots>>): string {
  const rows = bots
    .map((b) => `<tr><td><a href="/profile/${esc(b.id)}">${esc(b.name)}</a></td><td>${b.online ? (b.doing ? esc(ACTIVITY_LINES[b.doing]) : "Online") : `offline, last on ${when(b.lastSeen)}`}</td></tr>`)
    .join("");
  return `<h2 id="friend-bots">Friend bots</h2><div class="card">
<p class="muted">Test accounts with players' names on your own friends list, coming and going as people do (a schedule from the time and
each bot's id: nothing is written while they "play"). Nobody else sees them. Remove deletes them.</p>
${bots.length ? `<table><tr><th>Bot</th><th>Now</th></tr>${rows}</table>` : '<p class="muted">You have none.</p>'}
<form class="row" method="post" action="/api/admin/friend-bots"><button name="action" value="add">${bots.length ? "Add any missing" : `Add ${FRIEND_BOTS.count} friend bots`}</button>
<button name="action" value="remove"${bots.length ? "" : " disabled"}>Remove them</button></form></div>`;
}

function reportCard(r: ReportRow): string {
  const bug = r.kind === "bug";
  return `<div class="card"><b>Report ${esc(r.id)}</b> · ${esc(r.kind)} · ${when(r.at)}${bug ? ` · version ${esc(r.version)}` : ""}${r.account ? ` · account ${esc(r.account)}` : ""}
<p>${r.note ? esc(r.note) : '<span class="muted">No note.</span>'}</p>${bug ? `<pre>${esc(pretty(r.diag))}</pre>` : ""}</div>`;
}

const ago = (t: number | null, now: number) => (t ? `${when(t)} (${Math.round((now - t) / 60_000)} min ago)` : "never");

/** The health view, as the page's first section. */
function healthSection(h: Health & { alerts: AlertsView }): string {
  const modes = h.live
    ? Object.entries(h.live.modes)
        .map(([m, c]) => `${m} ${c.playing} playing, ${c.waiting} waiting (${c.humans} people)`)
        .join(" · ")
    : "no answer from the live hub";
  const e = h.engine;
  const fb = h.townFallbacks;
  const reasons = Object.entries(fb.byReason)
    .filter(([, n]) => n.week)
    .map(([r, n]) => `${r} ${n.day} / ${n.week}`)
    .join(", ");
  return `<h2>Health</h2><div class="card">
<p><b>Deployed:</b> ${esc(h.deploy.version)}${h.deploy.commit ? ` (commit ${esc(h.deploy.commit.slice(0, 12))})` : ""}${h.deploy.built ? `, built ${esc(h.deploy.built.slice(0, 16).replace("T", " "))}` : ""}</p>
<p><b>Live:</b> ${h.live ? `${h.live.online} online, ${h.live.players} in lobbies · ${esc(modes)}` : esc(modes)}</p>
<p><b>Errors:</b> ${h.errors.thisHour} this hour, ${h.errors.lastHour} the hour before, ${h.errors.day} in 24 hours (${h.errors.kinds} kinds) ·
<b>Durable Objects:</b> ${h.durableObjects.day ? esc(Object.entries(h.durableObjects.byEntry).map(([k, n]) => `${k} ${n}`).join(", ")) : "none"} in 24 hours</p>
<p><b>Town WebGL fallbacks</b> (the street town's WebGL failed: reloaded once, <code>retry</code> "didn't load" shown, or <code>no-webgl2</code> "can't run" shown; not counted as errors): ${fb.day} in 24 hours, ${fb.week} in 7 days${reasons ? ` · by reason, 24 hours / 7 days: ${esc(reasons)}` : ""}</p>
<p><b>Reports (24 hours):</b> ${REPORT_KINDS.map((k) => `${h.reports.day[k] ?? 0} ${KIND_NAMES[k].toLowerCase()}`).join(", ")}</p>
<p><b>Engine server:</b> ${e.on ? "on" : "off"} · ${e.searches} of ${e.cap} searches today · last answer ${ago(e.lastOk, h.at)} · last failure ${e.lastFail ? `${ago(e.lastFail.at, h.at)}: ${esc(e.lastFail.why)}` : "never"}</p>
<p><b>The Hidden Boss</b> (his moves from the engine server, outside the day's budget: all of phase 2's, and phase 1's no device answered): ${e.recluse.searches} positions searched today · ${e.recluse.noResults} ${e.recluse.noResults === 1 ? "fight" : "fights"} ended with no result today (his move never came), ${e.recluse.noResultsYesterday} yesterday</p>
<p><b>Refereed matches</b> (Santa's: his moves and the player's scores from the engine server, outside the day's budget): ${e.referee.searches} positions searched today</p>
<p><b>Fair play's deep re-checks:</b> ${h.fairplay.searches} of ${h.fairplay.cap} searches today · <b>D1:</b> ${h.d1.ok ? `ok (${h.d1.ms} ms)` : `failing: ${esc(h.d1.error ?? "")}`}</p>
<p><b>Residents' host:</b> ${esc(h.residents.says)} Last heartbeat ${ago(h.residents.beat?.at ?? null, h.at)}${h.residents.beat?.play === !h.residents.play ? `, from a program that still ${h.residents.beat.play ? "had residents playing" : "only checked games"}` : ""}.</p>
<p><b>Alerts:</b> ${h.alerts.on ? `on, ${esc(h.alerts.why)}` : `alerts off: ${esc(h.alerts.why)}`} · paging now: ${h.alerts.paging.length ? esc(h.alerts.paging.map((k) => SIGNALS[k]).join(", ")) : "nothing"}</p>
<p class="muted">As JSON for scripts: <a href="/api/admin/health">/api/admin/health</a> (<code>npm run ops:report</code>).</p></div>`;
}

function page(admin: string, h: Health & { alerts: AlertsView }, { id, q, kind }: { id: string; q: string; kind: ReportKind | "" }, found: ReportRow | null, errors: ErrorRow[], reports: ReportRow[]): string {
  const errorRows = errors
    .map(
      (e) => `<tr><td>${e.day}</td><td>${e.week}</td><td>${esc(e.source)}<br><span class="muted">${esc(e.kind)}</span></td>
<td class="wrap"><details><summary>${esc(e.message)}</summary><pre>${esc(pretty(e.sample))}</pre></details></td>
<td>${esc(e.versions.split(",").slice(-3).join(", "))}</td><td>${when(e.firstSeen)}</td><td>${when(e.lastSeen)}</td></tr>`,
    )
    .join("");
  const reportRows = reports
    .map((r) => {
      const where = (() => {
        try {
          return (JSON.parse(r.diag) as { where?: { screen?: string } }).where?.screen ?? "";
        } catch {
          return "";
        }
      })();
      return `<tr><td><a href="/admin/ops?report=${esc(r.id)}">${esc(r.id)}</a></td><td>${esc(r.kind)}</td><td>${when(r.at)}</td><td class="wrap">${esc(r.note)}</td><td>${esc(where)}</td><td>${esc(r.version)}</td></tr>`;
    })
    .join("");
  return `<h1>Ops</h1>
<p class="muted">Signed in as ${esc(admin)}. A device reports each kind of error once per page load, so a count is
page loads (the server's own errors: each one). Kept ${OPS.store.keepDays} days.</p>
<form class="row" method="get" action="/admin/ops"><input type="text" name="report" value="${esc(id)}" placeholder="A report's id, e.g. AB12CD" maxlength="6" autocomplete="off"><button>Find</button></form>
${id ? (found ? reportCard(found) : `<div class="card">No report ${esc(id)}.</div>`) : ""}
${healthSection(h)}
<h2>Errors (last 7 days, the last 24 hours' first)</h2>
<form class="row" method="get" action="/admin/ops"><input type="text" name="q" value="${esc(q)}" placeholder="Only errors whose message contains…" maxlength="100" autocomplete="off"><button>Search</button>${q ? ' <a href="/admin/ops">All</a>' : ""}</form>
<div class="card scroll"><table><tr><th>24 h</th><th>7 d</th><th>From</th><th>Error (tap for its latest diagnostics)</th><th>Versions</th><th>First seen</th><th>Last seen</th></tr>
${errorRows || '<tr><td colspan="7" class="muted">No errors.</td></tr>'}</table></div>
<h2>Player reports (latest ${reports.length}${kind ? `: ${KIND_NAMES[kind].toLowerCase()}` : ""})</h2>
<nav>${[["", "All"] as const, ...REPORT_KINDS.map((k) => [k, KIND_NAMES[k]] as const)].map(([k, name]) => (k === kind ? `<b>${name}</b>` : `<a href="/admin/ops${k ? `?kind=${k}` : ""}">${name}</a>`)).join(" · ")}</nav>
<div class="card scroll"><table><tr><th>Id</th><th>Kind</th><th>When</th><th>Note</th><th>Screen</th><th>Version</th></tr>
${reportRows || '<tr><td colspan="6" class="muted">No reports.</td></tr>'}</table></div>`;
}
