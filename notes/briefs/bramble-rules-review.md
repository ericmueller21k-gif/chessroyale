# Brief: one quick review of Bramble's rules (Dec 27)

Opus at high, fresh, **read-only**, about 30 minutes, no fuzz marathons, no e2e, no waiting on CI, nothing posted on GitHub. Branch `claude/bramble-rules` (the PR number is in your first message). Read `notes/briefs/rules-common.md`, `notes/designs-bramble.md`, `notes/briefs/bramble-rules.md`, `notes/pr-body-bramble-rules.md`, docs/areas/bosses.md (Babur, Grex, the Hoops, "What a new boss must still add"), `.claude/LESSONS.md`.

In this order:
1. **Is a battle ever wrong or stuck?** The sealed piece: check, pin, a discovered check on either king as it goes, a promotion or an en passant or a castling rook onto a cell, the last move that mates or stalemates, the time running out, a resignation, a sealed piece that must wait; the clock while he hunts; the king wiping a cell; the comb drying up; the comb and another boss's power on the same floor; the Champion's Play move, Strike and Last Stand with a comb or a sealed piece on the board; a take-back or a replay.
2. **A move off the comb always exists**, in check too, and costs at most what the note says; an old tab or a host that doesn't answer never leaves the battle waiting.
3. **Fair scoring:** the judge, bots, hints and the prefetch count the caught piece the same way; nobody is scored down for a move that was right.
4. **Nothing sent tells a player or the host what a bubble will do**, nor which square or piece.
5. **Every other boss unchanged:** the lines touched in tiger.ts, judge.ts, runner.ts, rules.ts, lobby.ts, board-layer.ts, and what `kit: null` lets a player see today (lists, the Handbook, the town, the raid picker, a direct request or test link on the live site).
6. The changed checks, old → new: none looser (the floors-of-three test's 30 → 40 moves above all).

Report to the director (session_01JuCWRvS8s1R844zXALBNfq) by send_message: MERGE, or MERGE AFTER FIXES with a ranked list (file:line, how it happens, the smallest fix). Abuse findings by message only.
