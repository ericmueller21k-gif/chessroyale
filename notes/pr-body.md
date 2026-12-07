## Squads watch test: the page's own seat before its guests join

Fixes the flake in `e2e/squads-watch.spec.ts:167` "who's watching…" (PR #1320's run 47884526911, shard 8, phone: no duty for Tess in 90 s;
2 of about 143 stored runs).

### The cause
The test's race: `relayLobby` ran `beforeFill` (Wes and Ned join) as soon as `window.squads.code` existed. The code is set when the
page starts joining, before its hello reaches the server. A test lobby's `seat=white` gives the first half's duty to its **opener**,
`humans[0]`, the first person whose hello lands. When Wes's landed first, he became the opener and got White and a duty in half 0. Wes
and Ned never move (no `play`), so each half that holds one of their duties runs to the 60 s cap. Tess's first duty then came about 48 s
in, or later than 90 s, depending on the seating.

- **Shown in the lobby's fixture** (30 seeds per join order, the test's URL options): with Tess first she has a duty at 0 s in every
  seed. With Wes first it comes at 0 to 56 s, and in 2 of 30 seeds it doesn't come within 90 s. With Wes, then Ned, then Tess, 4 of 30
  seeds don't reach it within 90 s.
- **It matches the failure's page:** Tess's squad (Rooks) had used 78 s, which is Wes's 57 s timeout in half 0 plus about 21 s of
  Ned's half that was still running. Wes "last played b3 on board 2", his timeout move as White there. Kings' bots had used 10 s.
- **Ruled out:** the bot-work fallback and what the cap caps. The lobby followed its rules. No real lobby can stall this way, because
  `seat=white` exists only in test lobbies, so the fix is in the test.
- The earlier failure (410cc6a2, at `:185`, `toBeGreaterThan(0)`) was a different check: Wes's pawn dressed from his hello's look,
  replaced by the locker on Dec 6 (audit job D). It's not this race.

### The fix
- `e2e/squads-watch.spec.ts`: `relayLobby` waits for the page's own seat (`squads.myId`, set by its welcome) before `beforeFill`.
  The watch test also checks that Tess's first duty is in the first half (`s.seq` is 0), so if the race comes back it fails right
  away with a clear message.
- `packages/server/test/squads-lobby.test.ts`: one new check pins the rule the spec relies on. In a test lobby with `seat=white`, the
  first person to join is the opener and moves in the first half (3 seeds, a second person joining after).
- `docs/areas/squads.md` (the opener is the first to join; a test that adds players waits for its own seat), and
  `docs/decisions/2026-12-07-squads-watch-opener-race.md`.

No timeout changed. Nothing a player sees changed.

### Checks changed (old → new)
- `squads-watch.spec.ts` `relayLobby`: waited for `squads.code` → waits for `squads.myId` (the code is still read the same way).
- `squads-watch.spec.ts` "who's watching": added `expect(s.seq).toBe(0)` after the first duty.
- `squads-lobby.test.ts`: added "a test lobby's seat=white: its opener, the first person to join, moves in the first half…".
- None removed.

### Lane and local checks
Light lane (a test fix plus one unit check; the impact map says light). Locally: typecheck passed; the new unit test passed;
`npx playwright test e2e/squads-watch.spec.ts --project phone -g "who's watching" --repeat-each 3` passed 3 of 3 (about 25 s each).
CI's PR run: `e2e/squads-watch.spec.ts` plus the smoke set.
