# Main red, Dec 11 (fourth): the random opening skipped a ply on screen (fix at the cause)

Effort high (the board's move playback on screen; a test that reads frames). Opus. Push WIP at each real step.

Main's run on 798b4512 (#1363's merge, the screen wake lock: unrelated) passed only on a retry of
`e2e/opening-animations.spec.ts:128` [desktop] ("a Random opening, Animations off: the same as with Animations on (the start, each
dealt ply in turn, gliding), before the game's first move"). Run 48786116042, shard job 149987175687. The failed try: the plays the
page drew were e2e4, e6e7, d2d4, d5d7, c5c7, c2c3, b8c6: the fifth ply (e4e5) never showed as the last move in any frame the
test's requestAnimationFrame sampler saw. First sighting in the notes. While main is red, only fixes for it merge.

Question first: did a player's screen skip that ply too, or only the sampler? Find the code that plays the opening's dealt plies out
one by one on the board before the game's first move (a client-side step through `board.history` from the start, `bases`; with
Animations off it still glides). If it steps by timers (setTimeout/setInterval), a busy main thread (the match's code evaluating as a
match starts: #1362's long task, 0.3-1.9 s) runs two steps back to back with no paint between them, and the player never sees one
ply: a real bug. Prove it with a reproduction (a long task injected at the right moment, or CPU throttle, `--repeat-each`), not by
inference. Fix where the cause is: each step waits until the previous ply has been painted (for example step on
requestAnimationFrame, or the next step's timer starts in the frame after the last one drew), so no ply is ever skipped on screen,
however busy the page. Never loosen the test's check or raise its timeouts as the fix. If the sampler alone is wrong, fix the sampler
(for example a MutationObserver on the last-move highlight) and say why players were never affected.

Before you start: run `node scripts/impact.mjs <the files you plan to change>` and read what it names (area pages, the lessons,
Eric's rules: the board and animations). Before pushing, `node scripts/impact.mjs --diff`. In your report, say what it printed that
you used, what it missed, and about how long it saved or cost you.

Lane: targeted. Branch: `git fetch origin main && git checkout -B claude/opening-ply-flake origin/main`. PR body at most 40 lines,
written to `notes/pr-body-opening-ply-flake.md` on claude/director-notes (never `.pr-body.md` or `.done` on your branch), then report
to the director, session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message. A decision note of about five lines. Read
notes/briefs/rules-common.md (branch claude/director-notes) first. Locally run only the tests you write or change. Commit messages end
only with your Claude-Session line. American English.
