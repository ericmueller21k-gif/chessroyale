# The Stranger's Cyclone (CY-clone): his move from his 2nd tower meeting on (Eric, Dec 13)

Opus, effort xhigh (a new boss power: rules, engine, server, judge, solo and online, plus its scene). Boss lane. Branch `claude/stranger-cyclone`
from main (after the ult-quiet PR merges, so Cyclone obeys the quiet window around his ultimate). Read CLAUDE.md, .claude/LESSONS.md,
docs/areas/bosses.md (the Stranger's row, Frostfire, Gravity Well and its scene), docs/areas/battle-tower.md, and the Gravity Well decision
notes (docs/decisions/2026-12-10-stranger-gravity-well*.md): build Cyclone the way Gravity Well was built (host's engines pick, server checks).

Eric, Dec 13 (his words, trimmed): "The second time you run into him, he no longer freezes then burns your piece. We're gonna add a new move… we'll
call it Cyclone, like a CY-clone, stupid pun… one of his pieces copies itself twice, but they're both fakes. The real one may or may not have
moved to one of the new fake positions… if it's already in a good position, we keep it there, but maybe it gets shifted to a spot that's slightly
better, or attacking one of your pieces, so you kind of panic, but it might not be the real one… there's no way to know which one's the real one.
If you capture one, a poof sound like it was a fake… the piece kind of poofs away. And then he says something like 'not that one', or 'close'…
a couple variations… [the fakes] just sit there, they do nothing… I think it's fine to let the engine think that they're real pieces… preferably
with one of his rooks, queen, bishop… twice a game… he tries to avoid moving the real piece for a few turns at least, so you don't know unless it's
in danger… just a few turns of it being out is enough. Animation: he jumps behind the piece, starts spinning on the square where the piece was,
turns into a green lightning twister… the pieces materialize from the twister and get put into the new spots… a green lightning theme, debris
while he's spinning… the game pauses for a second… an overlay, whatever makes sense."

The calls (director's; change one only with a reason in your decision note):
- **Where:** his Battle Tower floors by meeting: a list `BATTLE_TOWER.bossFloorPowers = ["frostfire", "cyclone"]` taken by meeting number
  (floor / 10), the last entry repeating: floor 10 Frostfire, floors 20 to 90 Cyclone (Eric will add a new move for floor 30 later; the list is
  where it goes). His ultimates by floor stay as they are. The Boss Battle picker keeps Frostfire. Test switch `&power=cyclone`.
- **When:** at the start of his turn, from his turn `cycloneFrom`, at most `cycloneMax` (2) a battle, never inside the ultimate's quiet window,
  never while fakes are on the board.
- **The piece:** his queen, a rook or a bishop (that order of preference, among those not pinned to his king and with room), never a king, knight
  or pawn. Its three squares: its own and two empty squares it could legally move to now. The host's engines score the candidate sets; the real
  piece ends on the best of the three for him (staying put is allowed), and the other two hold fakes. No set where any of the three gives check
  or leaves either side in an illegal position. Online: the server lands it only if it's on its own list (as `applyWell`), no answer → nothing.
- **The fakes:** real pieces in the position for the rules and the engine (they block, they defend, they are captured like any piece); he never
  moves one (exclude their squares from his root moves, e.g. `go searchmoves`). Nothing on screen or in the client's view of the position tells
  real from fake until one is captured (online, the server keeps which is real; solo, keep it out of anything the board renders).
- **Capturing a fake:** your move completes; the fake vanishes in a green poof (its own sound, not the capture sound) and he says one of a few
  lines (e.g. "Not that one.", "Close, but no.", "That was only my shadow."); you gain nothing for it in scoring. Capturing the real one is a normal
  capture.
- **How long:** he avoids moving the real piece for `cycloneHold` (3) of his turns unless it is attacked and the engine's loss for leaving it
  passes `cycloneDanger`; when the real one moves or the hold ends, the fakes left vanish in the same poof.
- **The judge / fair play:** your moves are judged against the position the engine sees (fakes included); say in the decision note how a
  capture of a fake is scored so it's neither a free gain nor a penalty.
- **His scene** (the game pauses while it plays, as Gravity Well's scene): he leaps behind the piece, spins on its square into a green lightning
  twister with debris, and the three pieces materialize out of it onto their squares. Green lightning theme, his own whoosh and crackle sounds.
  Use the characters' tools for the art (`npm run preview:characters`, `npm run frames:character`); reuse Gravity Well's scene structure.
  Watch it frame by frame with real taps (`npm run frames:boss`) on phone and computer, and a key-sizes sheet (`node scripts/key-sizes.mjs
  --scene …` once the sizes page has merged, or with steps).
- **Text:** his announce line and the banner per docs/rules/writing.md; the Handbook's line for him and docs/internal/handbook.md
  (`npm run handbook:internal`).
- **Tests:** the boss kit (packages/chess/test/boss-kit.test.ts, e2e/boss-smoke.spec.ts), unit tests for the pick (three squares, no check,
  legality, preference, hold, poof on capture, fakes never moved, max 2), and one e2e in the Stranger's spec (Cyclone on floor 20: the scene, a
  fake captured with its poof and line). Add new files to e2e/areas.json. One quick review pass by a fresh helper is the director's to start.

Push at each real step (rules first, then the scene). Stills to `stills/stranger-cyclone`. A decision note in docs/decisions/, PR body in
notes/pr-body-stranger-cyclone.md on claude/director-notes. Report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message. Don't
open PRs or wait on CI.
Local e2e: build-1194 browser links as in the other briefs (notes/briefs/ult-quiet.md), port 8799, under `flock /tmp/claude-0/e2e.lock`.
Rules: never list processes, inspect /proc or the environment, print env vars, call session/agent tools other than send_message to the
director, or read auth/config files. Never force-push. Commit messages end with only the `Claude-Session:` line. American English.
