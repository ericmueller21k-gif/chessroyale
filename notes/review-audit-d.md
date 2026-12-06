# Review: PR #1295, audit job D (cosmetics from the server)

Independent reviewer, read-only, effort xhigh, Dec 6. Head `410cc6a2` (from main `3a247fb7`). Brief: `notes/briefs/review-audit-d.md`.

**Verdict: MERGE AFTER FIXES.** The server change is right: all four doors now take what a player wears from their locker, a
failed read never falls back to the device, and no other door is left open. One blocker: the PR turns an existing e2e test red
(`squads-watch.spec.ts`, phone). The fix belongs in the test, not the server. Everything else is minor.

## How I checked
- Read the whole diff and the code around each door: `lobby-do.ts` (`joiningProfileOf`, the hello), `lobby.ts` `connect`;
  `squads-do.ts` (`SquadsLobby` and `SquadsParty`: `whoIsAsking`, both hellos, the `look` message); `squads-lobby.ts` `connect`;
  `squads-party.ts` (`connect`, `message`, `bossMessage`, `seated`, the party view); `locker.ts` (`lockerState`, `looksOf`,
  `wornLook`); `core/crates.ts` `cleanLook`.
- Ran `looks-from-locker.test.ts` on the PR: 4 of 4 pass. With main's `lobby-do.ts` and `squads-do.ts` put back: 4 of 4 fail (the
  crown and snowman suit show). With only the party's `look`-message block taken out (hello fix kept), the Boss Battle party test
  fails, so the update path is guarded on its own too.
- Grepped every place a look or other cosmetic reaches another player (below), and every e2e client that sends a `look`.
- CI on `410cc6a2`: `chess` passed; `unit` and the 15 e2e shards were still running when I finished.

## Coverage (brief item 1): complete
Every place a worn look is set on the server, after this PR:
- **Set from a hello or message:** `lobby.ts:1387/1460` (Lobby `connect`), `squads-lobby.ts:809/851` (SquadsCore `connect`),
  `squads-party.ts:334/358` (PartyCore `connect`), `squads-party.ts:468` (`look` in `bossMessage`). The PR feeds all four from
  `wornLook`. `grep msg.look packages/server/src` now finds only a comment.
- **Already read on the server:** ranked 1 v 1 and the town tables built from it (`ranked.ts:71` `lockerState`, `matchmaker.ts:459`);
  the town (`town-here-api.ts:50` `looksOf`); the Weekly Cup (`events.ts:1168`); the season ladder (`ladder.ts`); profiles and
  ranked history (`accounts.ts:1841`, `ranked-schema.ts:234`).
- **Bots:** a party's bots (`squads-party.ts:507`, `botLook`), the lobby's `BOT_LOOKS`. These are the server's own.
- **Other cosmetics:** lobby and duel icons come from `users.icon`, and chat packs from `shopState` (`lobby-do.ts:874`,
  `duel-do.ts:460`, checked by `canSay`). Global chat reads name, icon and rating from D1 (`global-chat-api.ts:95`). The server has no
  emotes. The pawn color isn't in any hello, and the town reads it from D1.
- **Spectators, results, replays:** all built from the seats' `look` (`lobby.ts:1131/1288`, `squads-lobby.ts:2840`,
  `squads-party.ts:233`), which is now the server's.
- **Other clients:** residents send no look in a hello (`scripts/residents`). The load test sends `look: {}`, which is now ignored.
  The app never sends a party `look` message.

## wornLook (brief item 2): correct
- No account (`userId` undefined), no DB, or a read that throws: `undefined`. A new seat then wears nothing (`cleanLook(undefined)` is
  `{}` in Lobby and PartyCore; SquadsCore leaves it unset), and a held seat keeps its look. The device's claim is never used.
- A signed-in player with nothing on: `{}`, so taking everything off clears the seat's look, as it should.
- Guests: the lobby skips the read for `attached.guest`. Squads lobbies and parties refuse a guest before the read.
- Admins: `attached.admin` is `isAdmin(ADMIN_EMAILS)` in both DOs, the same test `/api/me` uses for `lockerState(…, admin)`, so an
  admin's admin copies show as they did. This path has no test (see m5).

## The four doors (brief item 3): read before use, one read per join, no overwrite race
- **Lobby:** the read is in `joiningProfileOf`'s one `Promise.all`, before the lobby is touched. `core.connect` does its own seat
  lookup after the await. Nothing from before the await is reused.
- **Squads lobby:** `known` is found before the await (new for reconnects, which had no await before). If the seat changes in that
  window, `SquadsCore.connect` refuses an unknown token (`squads-lobby.ts:820`), and humans are never removed (only marked `left`). The
  stale `known` therefore can't attach the socket to a seat it doesn't hold. Safe.
- **Party:** the read comes before `known` and `connect`, with a `!this.record` re-check. Safe.
- **Party `look` message:** read again, and dropped when the read fails. The app sends no `look` message, and a `look` sent before
  the hello is dropped (no `playerId`). Two updates in flight could land out of order and briefly show an older locker look. That look
  is still owned, so it isn't a fair-play issue.

## Findings

### Blocker
**B1. The PR breaks `e2e/squads-watch.spec.ts:167` ("who's watching…", phone project).**
- `squads-watch.spec.ts:169-170` makes Wes a `SquadsClient` with a claimed `look` and **no cookie**. `squads-client.ts:99` sends that
  look in the Squads hello.
- `squads-watch.spec.ts:186` then expects his watcher pawn to be dressed: `.avatar-items.front g g` count > 0.
- With no cookie, `accountOf` is null, so `attached.userId` is undefined and `wornLook` returns `undefined`. Wes's seat has no look,
  `Avatar` draws no item groups (`Items.tsx:1734`), and the count is 0. The test was written around the bug this PR fixes.
- Pre-push e2e didn't catch it: `squads` ran on desktop only, and `squads-watch` is `@phone-only`. ci-select does pick it
  (`node e2e/ci-select.mjs files packages/server/src/squads-do.ts`), so the full run should show it.
- **Fix (test only):** give Wes an account that really wears the items. For example, `const cookie = await guestCookie(baseURL!)` (as
  `squads.spec.ts:38` does). Get his id from `/api/me` with that cookie, then insert two `items` rows (wizard-hat, dark-shades) and their
  `equipped_items` rows with `localSql(page, …)`. Or open a crate and equip it, as `profile.spec.ts:25-31` does, with the cookie. Drop
  the `look` option. Then the test checks the real path: the server dresses Wes from his locker. This edits an existing test, so the PR
  body lists it under "Changed checks (old → new)". It guards no rule in `eric.md`.

### Major
None.

### Minor
**m1. A Squads party (`kind: "squads"`) does one D1 read per hello and throws it away** (`squads-do.ts:696`). PartyCore keeps a look
only when `seated || crowd` (`squads-party.ts:334/358`), and the app sends none for a Squads party (`squads.ts:1165`). Fix: skip the
read when `this.record.kind === "squads"`.

**m2. The party's `look` message adds a D1 read per message, for a message the app never sends** (`squads-do.ts:717-721`). A modified
client can call it up to `SOCKET_LIMITS.perSecond` (20) times a second per socket, after a burst of 60. Before, it cost nothing. The
gate also repeats PartyCore's private `seated` rule (`kind === "boss" || kind === "tower"`). If a future kind is made `seated`, its
`look` messages would reach `bossMessage` unchanged, carrying the device's look. **Fix, least code:** drop every `look` message in the
DO (`if (msg.t === "look") return;`). That needs no read and no kind test. A change of clothes then shows on the next reconnect, as it
already does in lobbies and Squads lobbies. If the director wants live updates kept, at least drop the kind condition so every `look`
is rewritten.

**m3. Fix the cause: the cores still accept untrusted looks** (CLAUDE.md, "Fix the cause"). `Lobby.connect` (`lobby.ts:1358`
`look: unknown`), `SquadsCore.connect` (`squads-lobby.ts:795`), `PartyCore.connect` (`squads-party.ts:320`) and `bossMessage`'s
`cleanLook(msg.look)` (`squads-party.ts:468`) all take `unknown` and clean it. The protocol's `look` is `unknown`, so a future door
that passes `msg.look` still typechecks. That is how these four were written. Typing the cores' parameter as `ItemLook | undefined`
makes the compiler refuse a raw `msg.look`. With m2's drop, `bossMessage`'s `case "look"` goes too. A small follow-up is fine; it
doesn't block.

**m4. The cost note is a little off for Squads lobbies and admins** (decision note "Calls made", PR body "The read cost",
`shop.md`).
- "In a Squads lobby it runs alongside the mode-rank read, so a hello takes no longer" holds only for a new seat in a ranked lobby.
  `readModeSeat` reads nothing for a reconnect, an unranked lobby or a held seat. Every other Squads hello, reconnects included, now
  waits one D1 round trip (about 40 ms) it didn't before. That's harmless, but the note should say so.
- An admin's read is not just `lockerState`. `looksOf` runs its join query first, then `lockerState(…, true)`: two more waves of
  reads, plus `seriesFromWallet`'s one-time crate move. That's three round trips in a row, for admins only. Optional: call
  `lockerState(sql, id, true).then((l) => l.look)` directly for an admin, as `ranked.ts:71` does.
- The lobby's hello now makes 4 reads instead of 3, all in one wave, so it takes no longer.

**m5. Test gaps** (`looks-from-locker.test.ts`):
- No 50 v 50 (`crowd`) party case. It's the same DO code, but PartyCore stores a crowd look on its own branch (`squads-party.ts:358`).
- No admin case: an admin copy worn by an admin should show.
- No failed read on a **new** seat ("never the device's claim" when the read fails). The no-account seat (Cy) runs the same core
  branch, so this one is low priority.

One assertion each would be enough. None of them blocks.

## Brief item 5 (each test fails on main, passes here): yes
4 of 4 fail on main's `lobby-do.ts` and `squads-do.ts`, and 4 of 4 pass on the PR. The party's `look`-message fix fails on its own when
its block is removed. B1's test change will be the one changed check.
