# The Stranger's third ultimate: Soul Blade (Eric, Dec 13; built now, wired to no floor yet)

Opus, effort xhigh (a new boss ultimate: rules, engine pick, server, judge, solo and online, plus its scene). Boss lane. Branch
`claude/stranger-soul-blade` from main once #1396 (the quiet around an ultimate) has merged, else from `origin/claude/ult-quiet` (merge main
later, never rebase). Read CLAUDE.md, .claude/LESSONS.md, docs/areas/bosses.md (the Stranger's row, Gravity Well and its scene) and the Gravity
Well decision notes: build it the way Gravity Well was built (host's engines pick, server checks, test switch).

Eric, Dec 13 (his words): "one more ult form that we'll use for a later stage… once per game… he takes one of his knights or bishops… goes up to
it and stabs it with his sword and it gets absorbed into his sword, and then his sword is radiating with extra power, and then he jumps over to
one of your rooks and does a multi-hit combo on it and kills it. So it's basically trading one of his bishops (ideally, since they're technically
a little stronger; it doesn't matter though) or a knight for one of your rooks… a pretty strong trade, but he does that once per game… don't add
that to the actual [floors]… floor 30 or whatever, where we might add that. I'll have to think about it… when it's done, send me an animation of
the whole thing."

The calls (director's; change one only with a reason in your decision note):
- **Name:** "Soul Blade" (his banner "SOUL BLADE!"; change it only if it clashes with an existing name). An ultimate in the Stranger's set beside
  the storm and Gravity Well: `soulblade` in `BATTLE_TOWER.bossFloorUltimates`' vocabulary, but on no floor yet; test switch
  `?boss=stranger&power=soulblade` (solo and an online raid). Max one a battle. The quiet around an ultimate applies (#1396).
- **When:** as Gravity Well, at the start of his turn once his meter is full; it lands only if he has a bishop or knight and you have a rook,
  else it waits.
- **The pick:** his piece: a bishop before a knight (Eric's lean), and among those the one whose loss costs him least; your rook: the one whose
  loss costs you most. The host's engines score the pairs; the server lands only a pair on its own list, no answer → nothing. Never a pair whose
  removal leaves either side in check or the position illegal (his king exposed, your king exposed to a capture on his move, …).
- **The board:** both pieces leave the board (his minor absorbed, your rook slain); then his normal move as usual (say in the note if the
  pause makes his move come next turn instead). The judge: your next move is judged on the board after it; nothing is charged to you for the
  rook.
- **His scene** (Eric's second description, Dec 13; the game pauses while it plays, as Gravity Well's): he goes to his own bishop/knight and
  stabs it with one blade, lifts it into the air in front of him, stabs it with his other blade, then pulls the two blades apart and tears the
  piece in two (a split drawing for the bishop and for the knight: each half on its own); each half hangs on one blade / in one hand, then is
  absorbed into that blade (it dissolves into light along the sword); both blades glow, brighter than his storm's; he leaps across the board
  to your rook and lands a multi-hit combo (three or four quick slashes with hit flashes and a final heavy two-blade strike), the rook shatters,
  he returns to his spot. His sounds: two stabs, a tear, an absorb hum, a charged blade, slashes, a shatter. Use the characters' tools for his
  frames (`npm run preview:characters`, `npm run frames:character`) and Gravity Well's scene structure; watch it frame by frame with real taps
  (`npm run frames:boss`) on phone and computer, and a key-sizes sheet (`node scripts/key-sizes.mjs --scene …` or with steps).
- **Text:** the banner and his lines, per docs/rules/writing.md: at least four lines as it begins and three as the rook falls, never the
  same twice running (Eric, Dec 13: "every boss needs multiple lines for ults and stuff, because otherwise it gets stale"). Not in the Handbook yet (no floor has it); docs/internal and
  docs/areas/bosses.md list it as built, unplaced.
- **Tests:** the boss kit (packages/chess/test/boss-kit.test.ts, e2e/boss-smoke.spec.ts) and unit tests for the pick (bishop first, legality,
  once a battle, waits without a minor or a rook, the server refusing a pair off its list); one e2e by the test switch: the scene plays and both
  pieces are gone after it. Add new files to e2e/areas.json.
- **For Eric:** an animation of the whole thing, start to end, as a GIF or MP4 recorded from the real game (phone and computer), pushed to
  `stills/stranger-soul-blade` with a few key frames.

Push at each real step (rules first, then the scene). A decision note in docs/decisions/, PR body in notes/pr-body-stranger-soul-blade.md on
claude/director-notes. Report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message. Don't open PRs or wait on CI.
Local e2e: build-1194 browser links as in notes/briefs/ult-quiet.md, port 8802, under `flock /tmp/claude-0/e2e.lock`.
Rules: never list processes, inspect /proc or the environment, print env vars, call session/agent tools other than send_message to the
director, or read auth/config files. Never force-push. Commit messages end with only the `Claude-Session:` line. American English.
