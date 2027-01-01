import { PLAYER_COUNTS, WEEKLY_CUP, WEEKLY_CUP_TEXT, cupStart, type CupFeatured, type CupPage, SERVER_LINES } from "@chessroyale/core";
import { d1Sql, ensureSchema, type Sql, type User } from "./accounts.ts";
import { orElse } from "./reads.ts";
import { accountOf, countryOf, isSignedIn, type WaitUntil } from "./api.ts";
import { ADMIN_TABS, adminPage, adminSession, esc, isAdmin, staleAdmin, when } from "./admin.ts";
import {
  ADMIN_RESULTS,
  checkIn,
  comeBack,
  currentEvents,
  disqualify,
  entriesOf,
  eventRow,
  eventsList,
  gameIdsOf,
  gamesOf,
  logEvent,
  openChest,
  openGames,
  pagePublic,
  pastEvents,
  payWaiting,
  pointsOf,
  prizeChangeRefusal,
  register,
  refusalFor,
  removePlayer,
  seenPrizes,
  setBoardResult,
  cardOf,
  signOff,
  signOffFacts,
  signUpAtFor,
  undoDisqualify,
  waitText,
  waitingCardOf,
  unregister,
  withdraw,
  youIn,
  type EntryRow,
  type EventRow,
  type PayoutRow,
  type WaitingRow,
  prizeCount,
  dueOf,
} from "./events.ts";
import { cupReading, type CupReading } from "./fairplay-duel.ts";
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

/** How long a page's public part is kept (ms): while it runs (the list also as an event is about to start), and otherwise. */
const PAGE_KEEP = { live: 3_000, idle: 20_000 };
const pages = new Map<string, { at: number; v: Awaited<ReturnType<typeof pagePublic>> }>();
let featuredKept: { at: number; v: CupFeatured | null } | null = null;
let pastKept: { at: number; v: Awaited<ReturnType<typeof pastEvents>> } | null = null;
/** The list's events with their counts (events.ts currentEvents), kept as a page's public part is: every entrant asks every few seconds. */
let listKept: { at: number; v: Awaited<ReturnType<typeof currentEvents>> } | null = null;

/**
 * Drops every kept copy (the list, the pages, the live window's board, Past winners): the next read goes to D1. For the e2e's own writes
 * (`POST /api/e2e/sql`, index.ts): they change the events' rows behind this file's back, so a copy kept from a read just before (any
 * test's home visit asks for the list) would hide them for up to PAGE_KEEP.idle (events.spec:177 on main, Dec 5).
 */
export function forgetKept(): void {
  pages.clear();
  listKept = null;
  featuredKept = null;
  pastKept = null;
}

/** The request's country; a test server (TEST_SWITCHES) with none counts as the US (a local run has no Cloudflare country). */
const countryFor = (request: Request, env: Env) => countryOf(request) ?? (env.TEST_SWITCHES === "1" ? "US" : null);

/** Hides the entrant count while PLAYER_COUNTS.show is off (Eric, Nov 29: no count of players anywhere). The list itself stays. */
const counted = <T extends { entrants: number }>(e: T): T => (PLAYER_COUNTS.show ? e : { ...e, entrants: 0 });

export async function handleEventsApi(request: Request, env: Env, url: URL, waitUntil: WaitUntil): Promise<Response | null> {
  const admin = url.pathname === "/admin/events" || url.pathname.startsWith("/admin/events/");
  if (!url.pathname.startsWith("/api/events") && !admin) return null;
  if (!env.DB) return json({ message: SERVER_LINES.eventsOff }, 503);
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
  // (An overload is thrown, so the answer is "busy": read as no account, your entries and prizes would look gone.)
  const me = await orElse(accountOf(request, env, waitUntil), null);
  const paused = isPaused(env, "events");
  const path = url.pathname.replace(/\/+$/, "");
  if (path === "/api/events" && request.method === "GET") {
    // (About to start as well: a copy kept from before the start would hold everyone's countdown at 0:00, Dec 24.)
    const keep = listKept?.v.some((e) => e.status === "running" || (e.status === "scheduled" && e.starts_at - now < PAGE_KEEP.idle)) ? PAGE_KEEP.live : PAGE_KEEP.idle;
    if (!listKept || now - listKept.at >= keep) listKept = { at: now, v: await currentEvents(sql, now) };
    const list = await eventsList(sql, me, countryFor(request, env), now, paused, listKept.v);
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
    listKept = null;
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
  listKept = null;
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
  if (cupStart(id) === null) return { message: SERVER_LINES.noEvent };
  const ev = await eventRow(sql, id);
  if (!ev) return { message: SERVER_LINES.noEvent };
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

/** A winner's Cup games read on their own (fairplay-duel.ts cupReading), as the sign-off card shows them. */
function readingCell(r: CupReading | null): string {
  if (!r) return "couldn't be read";
  if (!r.moves) return `none of ${r.played} weighed yet`;
  const mark = r.mark === "over" ? "<b>Over the bar in these games</b><br>" : r.mark === "near" ? "<b>Just under the bar</b><br>" : "";
  return `${mark}${r.read} of ${r.played} games, ${r.moves} moves<br>${r.reads.map((x) => `${x.what}: ${x.evidence.toFixed(1)} (honest ${x.honest}, bar ${x.bar})`).join("<br>")}`;
}
const READING_NOTE = `Cup games read: fair play's 1 v 1 check on these games alone. In real games, 999 in 1,000 honest players stay under the "honest" number. The bar is where a review starts. "Just under the bar" marks a winner past the honest number, or at a watch. It's for you to weigh and holds nothing by itself.`;

async function wakeEvent(env: Env, id: string) {
  if (env.EVENTS) await env.EVENTS.get(env.EVENTS.idFromName(id)).wake(id).catch(() => undefined);
}

/**
 * /admin/events (admins only; the Weekly Cup audit's first change, look then pay):
 *   - **Waiting for sign-off:** each finished event with what the person deciding needs (the field's size, games played against forfeits
 *     and their lengths, and each prize's player: age, rated games, fair play, reports, their games, devices shared with other entrants),
 *     Disqualify on each prize and Undo on each disqualified player, and Sign off and pay all (greyed while fair play's checks run). Nothing
 *     is paid before it. A prize fair play still holds says why and has its own press, Pay this prize anyway; the others are paid
 *     without it.
 *   - **This week and next:** each event's controls (cancel with a line players read, move the start, one event's prize table, pause or
 *     resume pairing, end early with no prizes); while one runs, set a board's result, remove a player, disqualify, undo.
 *   - **Signed off:** the last five weeks' paid prizes, each with Disqualify (the prizes are final: places move up for the record), and
 *     the disqualified with Undo.
 * Every action that changed something is logged (event_log); a refused one says why at the top of the page.
 */
async function adminRoute(request: Request, env: Env, url: URL, sql: Sql, me: User, now: number): Promise<Response> {
  const by = `admin:${me.email}`;
  const m = url.pathname.match(/^\/admin\/events\/(wc-\d{4}-\d{2}-\d{2})\/(cancel|move|prizes|pause|resume|end|signoff|pay|disqualify|undo|result|remove)$/);
  if (m && request.method === "POST") {
    const id = m[1]!;
    const form = await request.formData().catch(() => new FormData());
    const f = (k: string) => String(form.get(k) ?? "").trim();
    const ev = await eventRow(sql, id);
    if (!ev) return new Response("No such event", { status: 404 });
    let said: string | undefined;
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
        const table = list.length ? list : null;
        said = prizeChangeRefusal(ev, table, now) ?? undefined;
        if (said) break;
        if (await sql.first("UPDATE events SET prizes = ?, updated_at = ? WHERE id = ? AND status = 'scheduled' RETURNING id", table ? JSON.stringify(table) : null, now, id))
          await logEvent(sql, id, by, "prizes", table ? table.join(",") : "settings", now);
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
      case "signoff":
        // (The prizes on the card the person read: paid only if they're still the ones waiting. The review's S1.)
        said = (await signOff(sql, id, by, now, f("prizes"))).message;
        break;
      case "pay":
        // (A prize that waits for fair play, paid anyway: only as the card showed it, its reason included.)
        said = (await payWaiting(sql, id, f("user"), by, now, f("prize"), f("note"))).message;
        break;
      case "disqualify":
        said = (await disqualify(sql, id, f("user"), by, now, f("note"))).message;
        break;
      case "undo":
        said = (await undoDisqualify(sql, id, f("user"), by, now)).message;
        break;
      case "result": {
        const [round, board] = f("board").split(":").map(Number);
        said = (await setBoardResult(sql, id, round ?? 0, board ?? 0, f("result"), by, now)).message;
        await wakeEvent(env, id);
        break;
      }
      case "remove":
        said = (await removePlayer(sql, id, f("user"), by, now, f("note"))).message;
        await wakeEvent(env, id);
        break;
    }
    pages.delete(id);
    listKept = null;
    const back = new URL("/admin/events", url);
    if (said) back.searchParams.set("said", said.slice(0, 200));
    return Response.redirect(back.toString(), 303);
  }
  if (url.pathname !== "/admin/events" || request.method !== "GET") return new Response("Not found", { status: 404 });
  const ny = (t: number) => new Intl.DateTimeFormat("en-US", { timeZone: WEEKLY_CUP.schedule.zone, dateStyle: "medium", timeStyle: "short" }).format(t);
  const coins = (n: number) => n.toLocaleString("en-US");
  const player = (uid: string, name: string) => `<a href="/admin/fairplay/case/${esc(uid)}">${esc(name)}</a>`;
  const userForm = (id: string, action: string, uid: string, label: string, cls: string, confirm: string, note = true) =>
    `<form class="row" method="post" action="/admin/events/${esc(id)}/${action}" data-confirm="${esc(confirm)}"><input type="hidden" name="user" value="${esc(uid)}">${note ? '<input type="text" name="note" placeholder="Why">' : ""}<button class="${cls}">${label}</button></form>`;
  // (A prize that waits for fair play, paid without waiting: a press of its own, with the prize and the reason the card shows.)
  const payForm = (id: string, name: string, p: WaitingRow, ready: boolean, twice: string) =>
    `<form class="row" method="post" action="/admin/events/${esc(id)}/pay" data-confirm="${esc(`Pay ${name} ${coins(p.coins)} coins${p.chest ? " and the secret chest" : ""} without waiting for fair play? ${waitText(p)}${twice} The log keeps your name.`)}"><input type="hidden" name="user" value="${esc(p.user_id)}"><input type="hidden" name="prize" value="${esc(waitingCardOf(p))}"><input type="text" name="note" placeholder="Why"><button${ready ? "" : " disabled"}>Pay this prize anyway</button></form>`;
  const struckList = (id: string, struck: { userId: string; name: string }[]) =>
    struck.length ? `<p><b>Disqualified:</b></p>${struck.map((s) => `<div class="row">${player(s.userId, s.name)} ${userForm(id, "undo", s.userId, "Undo disqualification", "", `Undo ${s.name}'s disqualification? Places and prizes are worked out again.`, false)}</div>`).join("")}` : "";

  // Waiting for sign-off: every finished event not signed off yet.
  const checking = await sql.all<EventRow>("SELECT * FROM events WHERE status = 'checking' ORDER BY starts_at");
  const signOffCards = (
    await Promise.all(
      checking.map(async (ev) => {
        const f = await signOffFacts(sql, ev, now);
        // (What Sign off pays: the checked prizes, as this card shows them. The pill counts every prize still to pay, its checks done or
        // not; a reopened event's paid prizes read "paid" with their date: the delta review's F4.)
        const toPay = f.prizes.filter((x) => x.p.status === "checked" && !x.p.waits).map((x) => x.p);
        const waiting = f.prizes.filter((x) => x.p.waits).length;
        const readings = await Promise.all(f.prizes.map(async (x) => cupReading(sql, await gameIdsOf(sql, ev.id, x.p.user_id), x.p.user_id).catch(() => null)));
        const unpaid = f.prizes.filter((x) => x.p.status !== "paid");
        const total = unpaid.reduce((a, x) => a + dueOf(x.p), 0);
        // (A disqualified player who was already paid: in words, on the card and in each confirm, before anyone who moved up is paid.)
        const won = (n: number, chest: boolean) => [n ? `${coins(n)} coins` : "", chest ? "the secret chest" : ""].filter(Boolean).join(" and ");
        const twice = (ids: readonly string[]) => {
          const up = f.paidTwice.up.filter((u) => ids.includes(u.userId));
          if (!up.length) return "";
          const extra = up.reduce((a, u) => a + u.coins, 0);
          return ` ${f.paidTwice.struck.map((s) => `${s.name} was already paid ${won(s.coins, s.chest)} before being disqualified.`).join(" ")} Because of that, ${up.map((u) => `${u.name}'s prize grows by ${won(u.coins, u.chest)}`).join(", ")}.${extra ? ` That is ${coins(extra)} extra coins in all.` : ""} Check that they didn't work together.`;
        };
        // (Paid and due past the event's prizes: a strike moves players who were paid already. Said on the card and in each confirm.)
        const over = (due: number) => (f.coins.paid + due > f.coins.prizes ? ` This brings the event to ${coins(f.coins.paid + due)} coins. Its prizes are ${coins(f.coins.prizes)}.` : "");
        const costs = `${twice(unpaid.map((x) => x.p.user_id))}${over(total)}`;
        const rows = f.prizes
          .map((x, i) => {
            const flags = [
              x.p.status === "paid" ? `paid ${x.p.paid_at ? `${ny(x.p.paid_at)} New York` : ""}`.trim() : x.p.status === "held" ? "checks running" : x.p.waits ? "" : (x.p.why ?? "checked"),
              x.p.paid_at && x.p.status !== "paid" ? `moved up: ${coins(x.p.paid_coins)} paid ${ny(x.p.paid_at)} New York, ${coins(dueOf(x.p))} to pay` : "",
              x.fairPlay && (!x.p.waits || x.p.waits === "unread") ? `fair play: ${x.fairPlay}` : "",
              x.linked ? "linked to a pooled account" : "",
              x.reported ? `reported ${x.reported}× in this event` : "",
            ].filter(Boolean);
            const gamesCell = x.games.map((g) => `R${g.round} ${g.result} ${esc(g.opponent)}${g.plies !== null ? ` (${g.plies})` : g.reason ? ` (${esc(g.reason)})` : ""}`).join("<br>");
            const sharedCell = [x.sharedPaid.length ? `<b>paid: ${x.sharedPaid.map(esc).join(", ")}</b>` : "", x.sharedField ? `${x.sharedField} other entrant${x.sharedField === 1 ? "" : "s"}` : ""].filter(Boolean).join("<br>") || "none";
            return `<tr><td>${x.p.place}</td><td>${player(x.p.user_id, x.name)}</td><td>${coins(x.p.coins)}</td><td>${x.p.chest ? "yes" : ""}</td><td class="wrap">${x.p.waits ? `<b>Waits.</b> ${esc(waitText(x.p))}${flags.length ? "<br>" : ""}` : ""}${esc(flags.join("; "))}${x.p.waits && !x.p.paid_at ? payForm(ev.id, x.name, x.p, f.ready, `${twice([x.p.user_id])}${over(dueOf(x.p))}`) : ""}</td>
  <td>${x.ageDays ?? "?"} days, ${x.rated} rated</td><td class="wrap">${gamesCell}</td><td class="wrap">${readingCell(readings[i]!)}</td><td class="wrap">${sharedCell}</td>
  <td>${userForm(ev.id, "disqualify", x.p.user_id, "Disqualify", "ban", `Disqualify ${x.name}? Places and prizes are worked out again.`)}</td></tr>`;
          })
          .join("");
        const g = f.games;
        return `<div class="card"><b>${esc(ev.id)}</b> · ended ${esc(ev.ended_at ? ny(ev.ended_at) : "")} New York · <span class="pill">${unpaid.length} prize${unpaid.length === 1 ? "" : "s"}${unpaid.length < f.prizes.length ? " to pay" : ""}, ${coins(total)} coins</span>
  <p>Field: ${f.field.registered} registered, ${f.field.checkedIn} checked in, ${f.field.played} played at least one game over the board, ${f.field.withdrew} withdrew, ${f.field.struck} disqualified; ${f.field.paid} paid places.</p>
  <p>Games: ${g.boards} boards, ${g.played} played over the board, ${g.forfeits} forfeits (${g.doubleForfeits} with neither player there), ${g.noAnswer ? `${g.noAnswer} lost by both because the game never answered, ` : ""}${g.admin} set by a person; ${g.byes} byes.${g.plies ? ` Played games' length: shortest ${g.plies.shortest} plies, median ${g.plies.median}, ${g.plies.under20} under 20.` : ""}</p>
  ${f.prizes.length ? `<div class="scroll"><table><tr><th>Place</th><th>Player</th><th>Coins</th><th>Chest</th><th>Checks</th><th>Account</th><th>Games (plies)</th><th>Cup games read</th><th>Shared devices</th><th></th></tr>${rows}</table></div><p class="muted">${READING_NOTE}</p>` : '<p class="muted">No prizes: no player in a paid place finished a played game with more than 0 points.</p>'}
  ${struckList(ev.id, f.struck)}${costs ? `<p><b>Extra coins:</b>${esc(costs)}</p>` : ""}
  <form class="row" method="post" action="/admin/events/${esc(ev.id)}/signoff" data-confirm="Sign off ${esc(ev.id)} and pay ${prizeCount(toPay.length)} (${coins(toPay.reduce((a, p) => a + dueOf(p), 0))} coins) now?${esc(`${twice(toPay.map((p) => p.user_id))}${over(toPay.reduce((a, p) => a + dueOf(p), 0))}`)}${waiting ? ` ${waiting} more ${waiting === 1 ? "waits" : "wait"} for fair play. If one of those players is disqualified later, whoever moves up is owed the difference, and you sign that off then.` : ""}"><input type="hidden" name="prizes" value="${esc(cardOf(toPay))}"><button class="clear"${f.ready && (toPay.length || !waiting) ? "" : " disabled"}>${waiting ? "Sign off and pay the ready prizes" : "Sign off and pay all"}</button>${f.ready ? (waiting ? ` <span class="muted">${toPay.length} ready, ${waiting} waiting for fair play.</span>` : "") : ' <span class="muted">Fair play\'s checks are still running.</span>'}</form></div>`;
      }),
    )
  ).join("");

  // This week and next (and a running one's own controls).
  const events = await sql.all<EventRow>("SELECT * FROM events WHERE starts_at >= ? AND status IN ('scheduled', 'running', 'cancelled', 'called_off') ORDER BY starts_at LIMIT 4", now - 8 * 86_400_000);
  const evRows = (
    await Promise.all(
      events.map(async (e) => {
        let live = "";
        if (e.status === "running") {
          const [entries, games] = await Promise.all([entriesOf(sql, e.id), gamesOf(sql, e.id)]);
          const name = (uid: string | null) => esc(entries.find((x) => x.user_id === uid)?.name ?? "Player");
          const open = openGames(games, e.round);
          const inIt = entries.filter((x) => x.checked_in_at !== null && x.withdrawn_at === null && !x.struck);
          const options = (list: EntryRow[]) => list.map((x) => `<option value="${esc(x.user_id)}">${esc(x.name)}</option>`).join("");
          live = `
  <form class="row" method="post" action="/admin/events/${e.id}/result" data-confirm="Set this board's result? It counts as decided without a game."><select name="board">${open.map((g) => `<option value="${g.round}:${g.board}">Round ${g.round} board ${g.board}: ${name(g.white_id)} v ${name(g.black_id)}</option>`).join("")}</select><select name="result">${ADMIN_RESULTS.map((r) => `<option>${r}</option>`).join("")}</select><button${open.length ? "" : " disabled"}>Set result</button></form>
  <form class="row" method="post" action="/admin/events/${e.id}/remove" data-confirm="Remove this player? Their game now is lost by forfeit and every round left counts 0."><select name="user">${options(inIt)}</select><input type="text" name="note" placeholder="Why"><button class="ban">Remove player</button></form>
  <form class="row" method="post" action="/admin/events/${e.id}/disqualify" data-confirm="Disqualify this player? Their games count as forfeit wins for their opponents."><select name="user">${options(inIt)}</select><input type="text" name="note" placeholder="Why"><button class="ban">Disqualify</button></form>
  ${struckList(e.id, entries.filter((x) => x.struck).map((x) => ({ userId: x.user_id, name: x.name })))}`;
        }
        const locked = e.status === "scheduled" && now >= signUpAtFor(e);
        return `<div class="card"><b>${esc(e.id)}</b> · <span class="pill">${esc(e.status)}</span>${e.paused ? ' <span class="pill review">pairing paused</span>' : ""} · starts ${esc(ny(e.starts_at))} New York (${esc(when(e.starts_at))} UTC)
  · round ${e.round}/${e.rounds ?? "?"}${e.note ? ` · <span class="muted">${esc(e.note)}</span>` : ""}
  <form class="row" method="post" action="/admin/events/${e.id}/cancel" data-confirm="Cancel ${esc(e.id)}? Players see the line, and no prizes are paid."><input type="text" name="note" placeholder="Line players read (Cancelled this week…)"><button class="ban">Cancel</button></form>
  <form class="row" method="post" action="/admin/events/${e.id}/move"><input type="text" name="at" placeholder="New start, UTC: 2026-12-05T19:00"><button>Move</button></form>
  <form class="row" method="post" action="/admin/events/${e.id}/prizes"><input type="text" name="prizes" placeholder="Prize table for this event (blank: the settings'): ${esc(WEEKLY_CUP.prizes.join(", "))}" value="${esc(e.prizes ? (JSON.parse(e.prizes) as number[]).join(", ") : "")}"><button>Set prizes</button>${locked ? ' <span class="muted">Sign-up is open: the table can only go up.</span>' : ""}</form>
  <form class="row" method="post" action="/admin/events/${e.id}/${e.paused ? "resume" : "pause"}"><button>${e.paused ? "Resume pairing" : "Pause pairing"}</button></form>
  <form class="row" method="post" action="/admin/events/${e.id}/end" data-confirm="End ${esc(e.id)} now with no prizes?"><input type="text" name="note" placeholder="Line players read"><button class="ban">End early (no prizes)</button></form>${live}</div>`;
      }),
    )
  ).join("");

  // Signed off in the last five weeks: the paid prizes (Disqualify) and the disqualified (Undo).
  const done = await sql.all<EventRow>("SELECT * FROM events WHERE status = 'done' AND starts_at >= ? ORDER BY starts_at DESC", now - 35 * 86_400_000);
  const doneCards = (
    await Promise.all(
      done.map(async (ev) => {
        const [paidRows, struck] = await Promise.all([
          sql.all<PayoutRow & { name: string | null }>(
            "SELECT p.*, e.name FROM event_payouts p LEFT JOIN event_entries e ON e.event_id = p.event_id AND e.user_id = p.user_id WHERE p.event_id = ? AND p.status = 'paid' ORDER BY p.place",
            ev.id,
          ),
          sql.all<{ user_id: string; name: string }>("SELECT user_id, name FROM event_entries WHERE event_id = ? AND struck = 1", ev.id),
        ]);
        const rows = paidRows
          .map(
            (p) => `<tr><td>${p.place}</td><td>${player(p.user_id, p.name ?? p.user_id)}</td><td>${coins(p.coins)}</td><td>${p.chest ? "yes" : ""}</td><td>${esc(when(p.paid_at))}</td>
  <td>${userForm(ev.id, "disqualify", p.user_id, "Disqualify", "ban", "Disqualify this player? The places move up, and whoever moves up is owed the difference, which waits for a sign-off. This player keeps their coins for now.")}</td></tr>`,
          )
          .join("");
        return `<div class="card"><b>${esc(ev.id)}</b> · <span class="pill">signed off</span>
  ${rows ? `<div class="scroll"><table><tr><th>Place</th><th>Player</th><th>Coins</th><th>Chest</th><th>Paid (UTC)</th><th></th></tr>${rows}</table></div>` : '<p class="muted">No prizes paid.</p>'}
  ${struckList(ev.id, struck.map((s) => ({ userId: s.user_id, name: s.name })))}</div>`;
      }),
    )
  ).join("");

  const said = url.searchParams.get("said");
  void ADMIN_TABS;
  return adminPage(
    "Events",
    `<h1>Events</h1><p class="muted">The Weekly Cup (docs/areas/events.md). Nothing is paid until a person signs an event off. Times are shown in New York time and UTC.</p>${said ? `<p class="card"><b>${esc(said)}</b></p>` : ""}
<h2>Waiting for sign-off</h2>${signOffCards || '<p class="muted">No event is waiting.</p>'}
<h2>This week and next</h2>${evRows}
<h2>Signed off</h2>${doneCards || '<p class="muted">No events signed off in the last five weeks.</p>'}`,
    "events",
  );
}
