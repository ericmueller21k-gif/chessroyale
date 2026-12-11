# Main red, Dec 11 (third): the tower's Freeze line was never seen (fix at the cause)

Main's run on 8c636e3d (#1357's merge: e2e test setup only, no game code) passed only on a retry of
`e2e/battle-tower.spec.ts:1896` [phone] ("v2's items ... Freeze's ice on the piece they'd move"). Run 48752321158, shard 1, job
149871157087. First sighting: not in the notes or the Dec 10 sweep. While main is red, only fixes for it merge.

The failure, at battle-tower.spec.ts:1984: `expect.poll(__said).toContain("Their pawn is frozen solid.")`, received `[]`: the
MutationObserver set up before the King's menu opened saw NO Freeze line at all (neither the God King's nor the boss's), though the
ice and the hold were there (the checks before it passed). The line is Eric's ask (Dec 9: "it should have made the freeze noise and your
king says something like their bishop is frozen! Or the enemy says 'Nooo not my bishop'"), built in #1349 (Dec 11).

Question first: is this a real game bug (the line is sometimes not said: e.g. a speech bubble already showing, the line's timing vs the
turn starting, the landing's key or `freezeLine` picking another speaker or no text, a phone-only layout hiding it) or only the test's
reading (innerText missing text that is drawn some other way, the observer missing a quick show)? Prove it from the trace (artifact
e2e-report-shard-1 of run 48752321158, the failed try) and a reproduction (`--repeat-each`, a CPU throttle), not by inference. Then fix
where the cause is. If it is the game, Eric's ask must hold every time: the player always hears and sees the Freeze line.

Before you start: run `node scripts/impact.mjs <the files you plan to change>` and read what it names; before pushing, `node
scripts/impact.mjs --diff`. In your report, say what it printed that you used, what it missed, and about how long it saved or cost you.

Lane: targeted (boss lane if the fix is in the tower's or a boss's game code). Branch: `git fetch origin main && git checkout -B
claude/freeze-line-flake origin/main`. Push at each real step. PR body (at most 40 lines: the cause, the fix, the proof, changed checks
old -> new) in `.pr-body.md`; a decision note of about five lines; stills (if any) on a `stills/freeze-line-flake` branch, never under
docs/. Commit and push `.pr-body.md` and `.done` when finished; don't open the PR. Read notes/briefs/rules-common.md (branch
claude/director-notes) first. Never skip, weaken or quarantine a test. Commit messages end only with your Claude-Session line. American
English. Effort: high (a test cause that may be a game bug). Report to the director, session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message.
