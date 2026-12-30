# Review, one quick pass: Bramble's bubbles

Read `notes/briefs/rules-common.md` first, then this. About 30 minutes, read-only: no fuzzing, no mutation runs, no whole e2e specs, don't wait on CI. Push and post nothing; your findings come to me by message.

**What to read:** `claude/bramble-bubbles` at 4fa3ddda2a8550479ae7c4d5a315d4e5dfe35903 against `origin/main` (about 230 lines), its body `notes/pr-body-bramble-bubbles.md`, its note `docs/decisions/2026-12-30-bramble-bubbles.md`, and the brief it was built from: `notes/briefs/bramble-bubbles.md`. Area page: `docs/areas/bosses.md` (Bramble).

**What Eric asked (Dec 30):** the first bubble at 1 minute, then one every 90 seconds; rooks and queens blown too, and those always pop; about one pawn lands a battle, and a second only after more than 10 bubbles; the rest is for show.

**Look hardest at:**
1. The landing rule at its edges: no square at any of the first four; the first pawn landing late (at the 10th or 12th bubble) and what the second then does; never a third; all eight pawns still on the board; a floor where another boss adds the pieces; an ultimate in between; two bubbles due at once.
2. Whether anything a player's screen, a message or the host's ask holds tells a pawn that will land from one that will pop, or tells a coming shape before the bubble is blown. If you find such a thing, write it in the message to me only, never in a file or on GitHub.
3. A battle begun before the deploy and going on after it, on the server and solo, and a page still open from before the deploy, watching or hosting: no crash, no missing picture, no stuck bubble.
4. The honey meter against the real blow times (first 60 s, then 90 s), after a reload, on a tower floor, and when a bubble waits its turn.
5. The words: the boss menu's line, his cut lines, the internal handbook's numbers against the settings; American English; `docs/rules/writing.md`.
6. The changed tests: each still proves what it did, and the new ones fail without the change (try one or two by hand in your own checkout).

**Send me:** MERGE or FIX FIRST, then the findings, worst first, each with the file and line, how it happens in a real game, and the smallest fix; then what you ran and what you didn't.
