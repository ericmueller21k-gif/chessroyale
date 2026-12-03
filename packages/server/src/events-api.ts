import { PLAYER_COUNTS, WEEKLY_CUP, WEEKLY_CUP_TEXT, cupStart, type CupFeatured, type CupPage } from "@chessroyale/core";
import { d1Sql, ensureSchema, type Sql, type User } from "./accounts.ts";
import { accountOf, countryOf, isSignedIn, type WaitUntil } from "./api.ts";
import { ADMIN_TABS, adminPage, adminSession, esc, isAdmin, staleAdmin, when } from "./admin.ts";
import {
  checkIn,
  comeBack,
  decidePrize,
  ensureEvents,
  eventRow,
  eventsList,
  logEvent,
  openChest,
  pagePublic,
  pastEvents,
  pointsOf,
  register,
  refusalFor,
  seenPrizes,
  unregister,
  withdraw,
  youIn,
  type EntryRow,
  type EventRow,
  type PayoutRow,
} from "./events.ts";
import { isPaused } from "./kill-switches.ts";
import type { Env } from "./index.ts";

/**
 * The Weekly Cup's routes (docs/areas/events.md):
 *   GET  /api/events → CupList: the live or next event and the one after, you in each, your prizes' notices, your chest.
 *   GET  /api/events/past → CupPast[]: Past winners.
 *   GET  /api/events/featured → { featured: CupFeatured | null }: the live window's board (board 1; in the last round, the final).
 *   GET  /api/events/ID → CupPage: who's in or the standings, the round's games, the prizes, you, why you can't sign up.
 *   POST /api/events/ID/register | unregister | checkin | back | withdraw → { ok, message? }.
 *   POST /api/events/chest/open → the ride (as the Welcome Crate's open answers); POST /api/events/prizes/seen.
 * And the admins' page, /admin/events (its forms post to /admin/events/ID/ACTION).
 * A page's public part is kept a few seconds in each Worker instance (PAGE_KEEP), so a full event polled by everyone in it reads D1 a few
 * times a minute, not once a poll.
 */

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

/** How long a page's public part is kept (ms): while it runs, and otherwise. */
const PAGE_KEEP = { live: 3_000, idle: 20_000 };
const pages = new Map<string, { at: number; v: Awaited<ReturnType<typeof pagePublic>> }>();
let featuredKept: { at: number; v: CupFeatured | null } | null = null;
let pastKept: { at: number; v: Awaited<ReturnType<typeof pastEvents>> } | null = null;

/** The request's country; a test server (TEST_SWITCHES) with none counts as the US (a local run has no Cloudflare country). */
const countryFor = (request: Request, env: Env) => countryOf(request) ?? (env.TEST_SWITCHES === "1" ? "US" : null);

/** Hides the entrant count while PLAYER_COUNTS.show is off (Eric, Nov 29: no count of players anywhere). The list itself stays. */
const counted = <T extends { entrants: number }>(e: T): T => (PLAYER_COUNTS.show ? e : { ...e, entrants: 0 });

export async function handleEventsApi(request: Request, env: Env, url: URL, waitUntil: WaitUntil): Promise<Response | null> {
  const admin = url.pathname === "/admin/events" || url.pathname.startsWith("/admin/events/");
  if (!url.pathname.startsWith("/api/events") && !admin) return null;
  if (!env.DB) return json({ message: "Events aren't available here." }, 503);
  const sql = d1Sql(env.DB);
  await ensureSchema(sql, env.DB);
  const now = Date.now();
  if (admin) {
    // (An admin's session from the last ADMIN.sessionHours only, as every admin page: admin.ts adminSession. The review of #1193, M2.)
    const session = await adminSession(sql, env, request, now);
    if (!session) return new Response("Not found", { status: 404 });
    if ("stale" in session) return staleAdmin(request);
    return adminRoute(request, env, url, sql, session.user, now);
  }
  const me = await accountOf(request, env, waitUntil).catch(() => null);
  const paused = isPaused(env, "events");
  const path = url.pathname.replace(/\/+$/, "");
  if (path === "/api/events" && request.method === "GET") {
    const list = await eventsList(sql, me, countryFor(request, env), now, paused);
    return json({ ...list, events: list.events.map(counted) });
  }
  if (path === "/api/events/past" && request.method === "GET") {
    if (!pastKept || now - pastKept.at > PAGE_KEEP.idle) pastKept = { at: now, v: await pastEvents(sql, now) };
    return json(pastKept.v);
  }
  if (path === "/api/events/featured" && request.method === "GET") {
    if (!featuredKept || now - featuredKept.at > PAGE_KEEP.live) featuredKept = { at: now, v: await featured(env, sql, now).catch(() => null) };
    return json({ featured: featuredKept.v });
  }
  if (path === "/api/events/chest/open" && request.method === "POST") {
    if (!me || !isSignedIn(me)) return json({ message: WEEKLY_CUP_TEXT.guest }, 401);
    const r = await openChest(sql, me.id, now);
    return r.ok ? json(r) : json({ message: r.message }, 404);
  }
  if (path === "/api/events/prizes/seen" && request.method === "POST") {
    if (me) await seenPrizes(sql, me.id, now);
    return json({ ok: true });
  }
  // (A test server's own: wakes an event's clock now, as the cron would; TEST_SWITCHES only, for the e2e's small event.)
  const wake = path.match(/^\/api\/events\/(wc-\d{4}-\d{2}-\d{2})\/wake$/);
  if (wake && request.method === "POST" && env.TEST_SWITCHES === "1") {
    pages.delete(wake[1]!);
    if (env.EVENTS) await env.EVENTS.get(env.EVENTS.idFromName(wake[1]!)).wake(wake[1]!);
    return json({ ok: true });
  }
  const m = path.match(/^\/api\/events\/(wc-\d{4}-\d{2}-\d{2})(?:\/(register|unregister|checkin|back|withdraw))?$/);
  if (!m) return json({ message: "Not found" }, 404);
  const id = m[1]!;
  if (!m[2] && request.method === "GET") return json(await page(sql, id, me, countryFor(request, env), now, paused));
  if (!m[2] || request.method !== "POST") return json({ message: "Not found" }, 404);
  if (!me) return json({ message: WEEKLY_CUP_TEXT.guest }, 401);
  pages.delete(id);
  switch (m[2]) {
    case "register": {
      if (paused) return json({ ok: false, message: WEEKLY_CUP_TEXT.paused }, 503);
      const r = await register(sql, me, id, countryFor(request, env), now, isAdmin(env, me));
      return json(r, r.ok ? 200 : 403);
    }
    case "unregister":
      return json(await unregister(sql, me.id, id, now));
    case "checkin":
      return json(await checkIn(sql, me.id, id, now));
    case "back":
      return json(await comeBack(sql, me.id, id));
    case "withdraw":
      return json(await withdraw(sql, me.id, id, now));
  }
  return json({ message: "Not found" }, 404);
}

/** The event's page: its public part (kept a few seconds), you in it and why you can't sign up. */
async function page(sql: Sql, id: string, me: User | null, country: string | null, now: number, paused: boolean): Promise<CupPage | { message: string }> {
  if (cupStart(id) === null) return { message: "No such event." };
  await ensureEvents(sql, now);
  const ev = await eventRow(sql, id);
  if (!ev) return { message: "No such event." };
  const kept = pages.get(id);
  const keep = ev.status === "running" ? PAGE_KEEP.live : PAGE_KEEP.idle;
  const pub = kept && now - kept.at < keep && kept.v.event.status === ev.status && kept.v.event.round === ev.round ? kept.v : await pagePublic(sql, ev, now);
  if (pub !== kept?.v) pages.set(id, { at: now, v: pub });
  // (Your own entry read now, not from the kept copy: a sign-up another instance served shows at once.)
  const own = me ? await sql.first<EntryRow>("SELECT * FROM event_entries WHERE event_id = ? AND user_id = ?", id, me.id) : null;
  const you = me ? youIn(ev, [...pub.entries.filter((e) => e.user_id !== me.id), ...(own ? [own] : [])], pub.rawGames, me.id) : null;
  if (you?.game) you.game.opponent.name = pub.entries.find((e) => e.user_id === you.game!.opponent.uid)?.name ?? "Player";
  const refusal = you?.registered ? null : paused ? WEEKLY_CUP_TEXT.paused : await refusalFor(sql, me, ev, country, now);
  const { entries: _e, rawGames: _g, ...rest } = pub;
  return { ...rest, event: counted(rest.event), now, you, refusal };
}

/** The live window's board: the running event's board 1 (in the last round, the final), its position from its game object. */
async function featured(env: Env, sql: Sql, now: number): Promise<CupFeatured | null> {
  const ev = await sql.first<EventRow>("SELECT * FROM events WHERE status = 'running' AND round > 0 ORDER BY starts_at DESC LIMIT 1");
  if (!ev) return null;
  const g = await sql.first<{ code: string | null; white_id: string; black_id: string; result: string | null }>(
    "SELECT code, white_id, black_id, result FROM event_games WHERE event_id = ? AND round = ? AND board = 1 AND black_id IS NOT NULL",
    ev.id,
    ev.round,
  );
  if (!g?.code) return null;
  const look = await env.DUELS.get(env.DUELS.idFromName(g.code))
    .glance()
    .catch(() => null);
  if (!look) return null;
  const [names, games] = await Promise.all([
    sql.all<{ user_id: string; name: string }>("SELECT user_id, name FROM event_entries WHERE event_id = ? AND user_id IN (?, ?)", ev.id, g.white_id, g.black_id),
    sql.all<Parameters<typeof pointsOf>[0][number]>("SELECT * FROM event_games WHERE event_id = ?1 AND round < ?2 AND (white_id IN (?3, ?4) OR black_id IN (?3, ?4))", ev.id, ev.round, g.white_id, g.black_id),
  ]);
  const name = (uid: string) => names.find((n) => n.user_id === uid)?.name ?? "Player";
  const rounds = ev.rounds ?? WEEKLY_CUP.rounds;
  void now;
  return {
    event: ev.id,
    round: ev.round,
    rounds,
    final: ev.round >= rounds,
    code: g.code,
    white: { name: name(g.white_id), points: pointsOf(games, g.white_id) },
    black: { name: name(g.black_id), points: pointsOf(games, g.black_id) },
    fen: look.fen,
    lastMove: look.lastMove,
    ply: look.ply,
    result: g.result ?? look.result,
  };
}

// ---------------- The admins' page ----------------

async function wakeEvent(env: Env, id: string) {
  if (env.EVENTS) await env.EVENTS.get(env.EVENTS.idFromName(id)).wake(id).catch(() => undefined);
}

/**
 * /admin/events (admins only): this week's and next week's events with their controls (cancel with a line players read, move the start,
 * one event's prize table, pause or resume pairing, end early with no prizes), every prize held or waiting for a person (Pay, Hold,
 * Disqualify) and the last five weeks' paid ones (Disqualify), each linking to the player's fair-play case. Every action that changed
 * something is logged (event_log).
 */
async function adminRoute(request: Request, env: Env, url: URL, sql: Sql, me: User, now: number): Promise<Response> {
  const by = `admin:${me.email}`;
  const m = url.pathname.match(/^\/admin\/events\/(wc-\d{4}-\d{2}-\d{2})\/(cancel|move|prizes|pause|resume|end|pay|hold|disqualify)$/);
  if (m && request.method === "POST") {
    const id = m[1]!;
    const form = await request.formData().catch(() => new FormData());
    const f = (k: string) => String(form.get(k) ?? "").trim();
    const ev = await eventRow(sql, id);
    if (!ev) return new Response("No such event", { status: 404 });
    switch (m[2]) {
      case "cancel":
        // (Logged only when it changed the event: one that finished first stays as it is.)
        if (await sql.first("UPDATE events SET status = 'cancelled', note = ?, updated_at = ? WHERE id = ? AND status IN ('scheduled', 'running') RETURNING id", f("note").slice(0, 200) || WEEKLY_CUP_TEXT.cancelled, now, id))
          await logEvent(sql, id, by, "cancel", f("note"), now);
        break;
      case "move": {
        const at = Date.parse(`${f("at")}Z`);
        if (Number.isFinite(at) && at > now) {
          await sql.run("UPDATE events SET starts_at = ?, updated_at = ? WHERE id = ? AND status = 'scheduled'", at, now, id);
          await logEvent(sql, id, by, "move", new Date(at).toISOString(), now);
          await wakeEvent(env, id);
        }
        break;
      }
      case "prizes": {
        const list = f("prizes")
          .split(/[\s,]+/)
          .filter(Boolean)
          .map(Number);
        const ok = list.length >= 1 && list.length <= 16 && list.every((x) => Number.isInteger(x) && x > 0);
        await sql.run("UPDATE events SET prizes = ?, updated_at = ? WHERE id = ? AND status = 'scheduled'", ok ? JSON.stringify(list) : null, now, id);
        await logEvent(sql, id, by, "prizes", ok ? list.join(",") : "settings", now);
        break;
      }
      case "pause":
      case "resume":
        await sql.run("UPDATE events SET paused = ?, updated_at = ? WHERE id = ?", m[2] === "pause" ? 1 : 0, now, id);
        await logEvent(sql, id, by, m[2], null, now);
        await wakeEvent(env, id);
        break;
      case "end":
        if (await sql.first("UPDATE events SET status = 'cancelled', note = ?, updated_at = ? WHERE id = ? AND status = 'running' RETURNING id", f("note").slice(0, 200) || WEEKLY_CUP_TEXT.cancelled, now, id))
          await logEvent(sql, id, by, "end early", f("note"), now);
        break;
      default:
        await decidePrize(sql, id, f("user"), m[2] as "pay" | "hold" | "disqualify", by, now, f("note"));
    }
    pages.delete(id);
    return Response.redirect(new URL("/admin/events", url).toString(), 303);
  }
  if (url.pathname !== "/admin/events" || request.method !== "GET") return new Response("Not found", { status: 404 });
  await ensureEvents(sql, now);
  const events = await sql.all<EventRow>("SELECT * FROM events WHERE starts_at >= ? ORDER BY starts_at LIMIT 4", now - 8 * 86_400_000);
  const prizes = await sql.all<PayoutRow & { name: string | null; starts_at: number }>(
    `SELECT p.*, e.name, v.starts_at FROM event_payouts p JOIN events v ON v.id = p.event_id LEFT JOIN event_entries e ON e.event_id = p.event_id AND e.user_id = p.user_id
     WHERE p.status IN ('held', 'person') ORDER BY v.starts_at DESC, p.place`,
  );
  // (Prizes paid in the last few weeks: a cheat found after the payout is disqualified from here; places and prizes are worked out again.)
  const paidRows = await sql.all<PayoutRow & { name: string | null }>(
    `SELECT p.*, e.name FROM event_payouts p JOIN events v ON v.id = p.event_id LEFT JOIN event_entries e ON e.event_id = p.event_id AND e.user_id = p.user_id
     WHERE p.status = 'paid' AND v.starts_at >= ? ORDER BY v.starts_at DESC, p.place`,
    now - 35 * 86_400_000,
  );
  const coinsCell = (p: PayoutRow) => `${p.coins.toLocaleString("en-US")}${p.paid_coins && p.paid_coins < p.coins ? ` (${p.paid_coins.toLocaleString("en-US")} paid)` : ""}`;
  const ny = (t: number) => new Intl.DateTimeFormat("en-US", { timeZone: WEEKLY_CUP.schedule.zone, dateStyle: "medium", timeStyle: "short" }).format(t);
  const evRows = events
    .map(
      (e) => `<div class="card"><b>${esc(e.id)}</b> · <span class="pill">${esc(e.status)}</span>${e.paused ? ' <span class="pill review">pairing paused</span>' : ""} · starts ${esc(ny(e.starts_at))} New York (${esc(when(e.starts_at))} UTC)
  · round ${e.round}/${e.rounds ?? "?"}${e.note ? ` · <span class="muted">${esc(e.note)}</span>` : ""}
  <form class="row" method="post" action="/admin/events/${e.id}/cancel" data-confirm="Cancel ${esc(e.id)}? Players see the line."><input type="text" name="note" placeholder="Line players read (Cancelled this week…)"><button class="ban">Cancel</button></form>
  <form class="row" method="post" action="/admin/events/${e.id}/move"><input type="text" name="at" placeholder="New start, UTC: 2026-12-05T19:00"><button>Move</button></form>
  <form class="row" method="post" action="/admin/events/${e.id}/prizes"><input type="text" name="prizes" placeholder="Prize table for this event (blank: the settings'): ${esc(WEEKLY_CUP.prizes.join(", "))}" value="${esc(e.prizes ? (JSON.parse(e.prizes) as number[]).join(", ") : "")}"><button>Set prizes</button></form>
  <form class="row" method="post" action="/admin/events/${e.id}/${e.paused ? "resume" : "pause"}"><button>${e.paused ? "Resume pairing" : "Pause pairing"}</button></form>
  <form class="row" method="post" action="/admin/events/${e.id}/end" data-confirm="End ${esc(e.id)} now with no prizes?"><input type="text" name="note" placeholder="Line players read"><button class="ban">End early (no prizes)</button></form></div>`,
    )
    .join("");
  const prizeRows = prizes.length
    ? `<div class="scroll"><table><tr><th>Event</th><th>Place</th><th>Player</th><th>Coins</th><th>Chest</th><th>Status</th><th>Why</th><th></th></tr>${prizes
        .map(
          (p) => `<tr><td>${esc(p.event_id)}</td><td>${p.place}</td><td><a href="/admin/fairplay/case/${esc(p.user_id)}">${esc(p.name ?? p.user_id)}</a></td><td>${coinsCell(p)}</td><td>${p.chest ? "yes" : ""}</td><td>${esc(p.status)}</td><td class="wrap">${esc(p.why ?? "Fair play's checks running")}</td>
  <td><form class="row" method="post" action="/admin/events/${esc(p.event_id)}/pay"><input type="hidden" name="user" value="${esc(p.user_id)}"><button class="clear">Pay</button></form>
  <form class="row" method="post" action="/admin/events/${esc(p.event_id)}/hold"><input type="hidden" name="user" value="${esc(p.user_id)}"><input type="text" name="note" placeholder="Why"><button>Hold</button></form>
  <form class="row" method="post" action="/admin/events/${esc(p.event_id)}/disqualify" data-confirm="Disqualify this player? Places and prizes are worked out again."><input type="hidden" name="user" value="${esc(p.user_id)}"><input type="text" name="note" placeholder="Why"><button class="ban">Disqualify</button></form></td></tr>`,
        )
        .join("")}</table></div>`
    : '<p class="muted">No prizes waiting.</p>';
  const paidTable = paidRows.length
    ? `<div class="scroll"><table><tr><th>Event</th><th>Place</th><th>Player</th><th>Coins</th><th>Chest</th><th></th></tr>${paidRows
        .map(
          (p) => `<tr><td>${esc(p.event_id)}</td><td>${p.place}</td><td><a href="/admin/fairplay/case/${esc(p.user_id)}">${esc(p.name ?? p.user_id)}</a></td><td>${coinsCell(p)}</td><td>${p.chest ? "yes" : ""}</td>
  <td><form class="row" method="post" action="/admin/events/${esc(p.event_id)}/disqualify" data-confirm="Disqualify this player? Places and prizes are worked out again; what they were paid stays with them for now."><input type="hidden" name="user" value="${esc(p.user_id)}"><input type="text" name="note" placeholder="Why"><button class="ban">Disqualify</button></form></td></tr>`,
        )
        .join("")}</table></div>`
    : '<p class="muted">No prizes paid in the last five weeks.</p>';
  void ADMIN_TABS;
  return adminPage("Events", `<h1>Events</h1><p class="muted">The Weekly Cup (docs/areas/events.md). Times are shown in New York time and UTC.</p>${evRows}<h2>Prizes waiting</h2>${prizeRows}<h2>Prizes paid</h2>${paidTable}`, "events");
}
