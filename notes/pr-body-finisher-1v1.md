## The winner's champion on a 1 v 1's final board

After a played ranked 1 v 1 (the Weekly Cup's too), the winner's champion lands beside the losing king, hits it three times, the king falls, and
he cheers and leaves. Checkmate, a resignation and lost on time are the same; a draw, a called-off game, a forfeit or a bot's game has nothing.

**What a player sees**
- On a phone he plays on the board and the end page opens after him, about 4.3 s after the end. A tap anywhere outside the chat opens it at once.
  If you're typing in the chat as the game ends, he doesn't play. Words you're typing when he's done keep the page waiting until they're sent,
  cleared or left (the chat's emoji or lines open count as typing); a sent line's empty field doesn't. It waits 1.5 s after a tap or key in the chat.
- On a computer the end page is there at once and he plays on its board. A step back ends it. A watcher from the town sees him too.
- With no champion worn, it's the God King in the winner's armor. A practice player's champion is picked once and
  stored with its account, like its items: about half the God King, the rest by the shop's own roll.
- The Handbook and the locker no longer say that only you see your champion.

**How:** the server names each player's worn champion as the game is made (`DuelPlayerView.champion`, optional), in the read PLAY already makes and
only if the account owns it. The result, rank, rematch and next search don't wait for him. If his file isn't in or anything throws, the page opens, and a file that
fails never loads the page again, a deploy included.

**Sounds:** only `finisherPlan`'s. A 1 v 1 has no game-over sound; on a computer the RP and XP counting sounds run while he plays.

**Checks changed (old → new)**
- `e2e/ranked-1v1.spec.ts`, "the test ladder", "resigning, then a flag" and "every change is drawn": "Victory!" within 5 s → 15 s (a phone's page
  comes after him).
- Same file, "real screens": the end page measured 0.5 s after the quests → the same, once he has left the board (his picture is above the window as
  he leaves, cut off at the board's edge).
- `packages/app/test/handbook.test.ts`, two checks: "…, and only you see it." → "… When you win a 1 v 1, your opponent sees it on the final board too."
- `packages/server/test/residents.test.ts`, "seeds 0 to 3 common locker items": every ledger op of the account is its items' → its items' and the
  one for its champion, no other.
- **Waits for Eric's OK, not in this PR:** the same 5 s → 15 s in the pawn vote's guard (`notes/briefs/finisher-1v1-guard-wait.patch.md`).

**Tests:** new `e2e/finisher-1v1.spec.ts`, `duel-finisher.test.ts` and `duel-champion.test.ts`, with more in `finisher.test.ts` (every champion with
the king on every square), `residents.test.ts` and `stale.test.ts`. Typecheck and the app, core, server and duel unit tests pass. The 1 v 1 specs pass on phone and
computer, except "on a phone at Rapid the names keep one size…", which fails now and then: it measures the board a frame before a resize is drawn.
That race is on the base too (110 of 300 resizes there, 61 of 300 here).

Stills: branch `stills/finisher-1v1-build` (every key size, three moments). Decision: `docs/decisions/2026-12-28-finisher-1v1.md`. Lane: full.
