## A tower party floor that never ended: the spec's fixed move, not the server

**Lane: light** (one spec's move and docs; no app or server code). Branch `claude/tower-party-pick`, from main at `7956f56b`. The brief
is `notes/briefs/tower-party-pick-lost.md`; the flake was `e2e/tower-party.spec.ts:244` [phone] on #1248 (run 47398654170).

- **The cause:** `winFloor` played a fixed `e2e4` after the admin's 🏆. A floor's bosses are dealt at random, and Big Boy's snack takes
  the crowd's d2 or e2 pawn before move 1, so `e2e4` was illegal on half his floors. The server refused both picks, as it should. Each
  page still showed its own pick as in (the "1/2 picked" count is your own pick on your page until the server says otherwise), so it
  looked like one pick had been lost, and the floor waited out the team's 600 s clock. CI's failed floor was Big Boy and Hollow with the
  crowd's first move still to play (its error context). Locally, with temporary server logs, 3 floors of 30 had the e2 pawn gone and
  both `e2e4` picks were refused as illegal.
- **The fix:** `winFloor` reads the position and the allowed moves from the page and plays `pickMove`'s move on every page (with the
  position guard), as the other boss specs do. It covers the bots test's floor 1 too.
- **No game bug, so no server change and no server test.** The brief asked for a server unit test that fails before the fix; there is
  nothing in the server for one to pin. A player can't send such a pick: the board offers only legal, allowed moves, premoves play only if
  still one of them (`premoveQueueTurn`), and the view's allowed list is the server's own (`sideCrowdAllowed`). The lobby's pick counting,
  the 🏆 with two bosses and the floor's end were also checked in 2,140 simulated two-boss floors (the 🏆 at different moments; 1,640 of
  them with the lobby rebuilt from its record at every event, as the Durable Object does; 1,440 of them Big Boy and Hollow), all won on
  the next move.
- **The flake hunt's second failure ("the move played, the 🏆's win didn't happen") was the repeat itself:** several workers at once
  share a file's one admin address (`asServerAdmin`), each copy taking it from the one before, so the server refused that page's 🏆
  (`admin` false on its socket). CI runs a file's tests one after another, so it can't happen there. LESSONS.md now says to repeat such
  a spec with `--workers 1`.
- Docs: `docs/decisions/2026-12-04-tower-party-pick.md`; `.claude/LESSONS.md` ("Tests that assumed something of a random position": a
  boss's first position, and repeating an admin spec).

**What players see:** nothing.

**Checks changed (old → new):** `tower-party.spec.ts` `winFloor`: `submitMove(p, "e2e4")` → one move read from the admin's page
(`pickMove(fen, { allowed })`), submitted on every page with the position guard. Its checks are unchanged: the 🏆 greyed as pressed, and
`[data-tower-result="won"][data-tower-party]` on every page within 120 s. None removed.

**Run here:** e2e typecheck; `tower-party.spec.ts` "friends in your solo climb" 30 of 30 passed (27.7 min) with `--repeat-each 30 --retries 0 --workers 1`
(phone). Head 191c5999.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR
