PR: https://github.com/ericmueller21k-gif/chessroyale/pull/1454 (draft, not merged; full-e2e). Repo is public. One of four fair-play PRs (#1452-#1455); the audit is notes/review/6-fairplay-audit.md.

# The matchmaker's holds: one per account

**How it works.** When a player presses PLAY for a 50 v 50, a raid or Squads, the Worker asks a matchmaker Durable Object (`packages/server/src/matchmaker.ts`). The matchmaker keeps a ticket in a pure queue (`packages/server/src/queue.ts`) and seats tickets in batches. For each ticket it asks the filling lobby's Durable Object (`packages/server/src/lobby-do.ts`) to hold a seat for 20 s (`CAPACITY.queue.reservationMs`), so a surge never overfills a lobby. When a player connects, one hold is released.

**The problem.** Tickets carried no account, so one account pressing twice (two tabs, or a script) was two tickets and two held seats. The second seat was never claimed, because the second tab takes over the account's one seat. It kept a seat from others until it lapsed, and a bot took it at the fill. Eric's list asks for holds per account, not per ticket. This PR puts the account on every ticket and makes the lobby hold one seat per account.

## Where

Branch `claude/fp-queue-account`, base `ae7df42e6` (origin/main).

- `packages/server/src/index.ts`: `/api/play` (line 469) and `/api/squads/play` (line 627) pass `{ uid: may.uid }`. The account comes from `mayPlay`, which reads the session, never the request.
- `packages/server/src/queue.ts`:
  - `enqueue`'s doc comment is updated; its existing per-account dedupe now applies to every queue;
  - `place()` records `playing` only for complete 1 v 1 tickets (line 254).
- `packages/server/src/matchmaker.ts`: `accountsOf(tickets)` (line 523) is passed to `reserve` (line 359) and `create` (`reserveFor`, line 388) in `seatSingles`.
- `packages/server/src/lobby-do.ts`:
  - `reservations` is now a list of `{ until, uid? }` (line 73);
  - `reserveSeats(core, n, ms, accounts)` (line 748);
  - `create` takes `reserveFor`, and `reserve` takes `accounts`;
  - the join releases the joiner's own hold first (line 903).
- `packages/server/test/crowd-party-do.test.ts` and `packages/server/test/matchmaker.test.ts`: one test each.
- `docs/decisions/2026-12-17-holds-per-account.md`, `docs/areas/matchmaking.md` (the queue bullet), `ROADMAP.md`.

## Design calls

Decision: docs/decisions/2026-12-17-holds-per-account.md.

- **The lobby holds per account; the matchmaker does not hand out an old code.** I first considered having the matchmaker answer an account's new press with its last placement's code for 20 s. I rejected it: a player who resigned from a match that started inside those 20 s would be sent back into it ("you left"). Keying the lobby's holds by account has no such case.
- **1 v 1's `playing` is untouched.** Before this PR only 1 v 1 tickets carried `uid`. Now every queue's do, so `place()` checks `duelTicketComplete`. Otherwise every 50 v 50 placement would have kept a 3-hour `playing` entry and queued a storage delete for it.
- **Squads lobbies are left out.** Their holds live in the stored record (`SquadsRecord.solos`, a list of times). Keying them changes a stored format, so for Squads only the line and the seating are per account.
- **Parties are unchanged:** a party's ticket carries the party, not an account.

## Where to look hardest

- `packages/server/src/lobby-do.ts:748` `reserveSeats`.
  - It must return a prefix count, because the matchmaker places `rest.slice(0, got)`. The loop counts a ticket whose account already holds a seat here (or is seated) as taken, without using room. It stops at the first ticket that needs room when none is left.
  - It must never hold more than `seatsLeft − holds`. `room` counts only new holds.
- `lobby-do.ts:903`, the join. The joiner's own hold is removed even on a takeover (no new seat). Otherwise the oldest hold goes only when a new seat was taken, as before. Note the case of a new seat taken by someone with no hold (a code shared by link): it takes the oldest hold, possibly another account's, exactly as before this PR.
- `packages/server/src/queue.ts:160` `enqueue`. The dedupe by `uid` (in line, or being seated) now applies to the crowd, raid and Squads queues. A placed ticket is never reused: a new press after placement is a new ticket, by design (see the design calls).
- `queue.ts:254`. A 50 v 50 ticket must never make `duelNext` answer `playing`, and the 1 v 1 tests still pass.
- `packages/server/src/index.ts:469` and `:627`. Guests can't reach these routes (`guest-gate.ts`). A route call without an account passes `undefined` / no `uid`, and that ticket holds a seat exactly as before.

## Tests

- `crowd-party-do.test.ts`, "the matchmaker's holds: one per account …", on the real lobby Durable Object over the in-memory D1:
  - `create` with tickets [Ann, Ann, Bo] places 3 and holds 2;
  - `reserve` [Ann, no-account] places 2 and holds 1 more;
  - Ann's join releases her own hold (never Bo's, the oldest);
  - her second tab changes nothing, and the lobby has 1 human;
  - once she's seated, a ticket of hers places with nothing held.
- `matchmaker.test.ts`, "a 50 v 50's PLAY from an account already in line or being seated is that ticket; only ranked 1 v 1's tickets remember a game": a `QueueCore` with `{ uid }` tickets dedupes in line and while being seated, and keeps no `playingOf` after `place()`.

**Not tested:** the Worker routes passing `uid` (a one-line change, no route test harness for `/api/play` here), a Squads lobby's holds (unchanged), and e2e.

## Try it

Once deployed, on hunchess.com:
1. Sign in on a computer and open two tabs.
2. Press 50 v 50 PLAY (Default) in both within a second. Both tabs land in the same lobby code, and the lobby shows you once.

Holds aren't visible from outside; the Durable Object test above drives them directly.

## Out of scope

- Squads lobbies' per-account holds (a stored-format change; follow-up).
- An account placed in two different lobbies (its first one filled meanwhile) still holds one seat in each for 20 s.
- Party tickets.

## Neon round 1 (Dec 17, db38b1128)
- **Design calls:** replace "Squads lobbies are left out" with: "Squads holds one seat per solo player's account, in memory (`squads-do.ts` `reserveGroups`, `soloHolds`): no stored format changes; an object asleep forgets them (two holds for a moment at most). Parties are unchanged." Add: "A lobby that no longer takes players takes no ticket, its own players' included (`lobby-do.ts:751`)."
    - **Where to look hardest:** add `lobby-do.ts:751` (the joinable guard must come before the seated check) and `squads-do.ts:421` (a covered ticket holds nothing and writes nothing; `core.reserve` is called one group at a time, same result as the batch call).
    - **Out of scope:** drop the Squads line. Still out: an account placed in two lobbies holds one in each for 20 s; party tickets.
    - **Tests:** 4 added, none changed or removed: `crowd-party-do.test.ts:163`, `:191`; `squads-do.test.ts:227`, `:264`.
