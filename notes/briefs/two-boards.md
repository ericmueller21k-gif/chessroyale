# Brief: the two-board match, a reusable kit (Eric, Dec 17)

You are a helper for HunChess (repo ericmueller21k-gif/chessroyale). Read CLAUDE.md first and follow it: American English,
`docs/rules/writing.md` for any words players read, `.claude/LESSONS.md` before anything a player sees, the impact map
(`node scripts/impact.mjs <files>` before you start, `--diff` before each push). Commit messages end only with the
`Claude-Session:` line, no Co-Authored-By naming a model. Effort xhigh: a new kind of match (rules, clock, results).

Eric: "start a new helper for the dual board thing, because we're gonna use that in the future for other dungeons and stuff."

## What to build
A new kind of solo match: **you play several opponents at once, each on its own board** (two for now). It is the Holiday
Dungeon's rounds 3 and 6, and later other dungeons'. Build it as a kit that anything can start with one call, not as part of
the dungeon. Read first:
- `docs/briefs/holiday-dungeon.md` section 4 (on branch `claude/clever-johnson-6cufw5`, PR #1494): Eric's design.
- `docs/decisions/2026-12-17-holiday-dungeon-plan.md` section 5 and PR 5 in its table (branch `claude/dungeon-plan`, PR #1497,
  written by Claude Duet, which builds the rest of the dungeon): the recommended design. **This brief takes over its PR 5.**
  Duet will call your start function; keep its shape stable and documented.
- `docs/areas/bosses.md`, `docs/areas/screen-containers.md` ("Boss alone"), `docs/areas/god-king.md` (or the God King's area page).

## Eric's design and the calls already made (don't reopen)
- **Layout:** no second pawn of yours, just the boards, stacked vertically on phone and computer alike: the height one board has
  on the boss battle screen is split between the two. On wide screens they're narrower than the space; that's fine. Each board
  has its opponent's small portrait and name at its side. Your pawn, clock and the God King sit where they always do.
  Every key size (`node scripts/key-sizes.mjs`): both boards whole, nothing scrolls, a tap lands on the board under it.
- **Clock:** one bank for you, 10 minutes plus 10 seconds a move (the director's call, Dec 17). It runs whenever at least one board
  waits for your move, at normal speed even when both wait. Each opponent has its own clock, as a boss has.
- **The God King:** tap him and pick his move as usual; then both boards glow softly and a line asks which board; tap one and the
  move is played there. A tap anywhere else cancels with the charge kept. His charges are one pool for the match.
- **Winning:** win every board to win. The match ends the moment one board is lost or drawn (a draw is a loss), or your clock
  runs out. A won board stays on screen, marked won, while you finish the other. Try again restarts every board. A reload
  restarts the match (no rejoin).
- **Engine:** one engine worker answers the boards in turn, never two at once (phones' memory). See `packages/app/src/maia.ts`.

## How (recommended by the plan; change it only with a reason written down)
- `packages/app/src/two-boards.ts` (new; a name like `multi-board.ts` is fine if it reads better): a small coordinator owning one
  `SoloMatch` per board, adding the shared clock, the God King's pool and board pick, and the joint result. `Phase2Game` is the
  model for several boards from one driver. Take a list of opponents (`{ bossId, maia, powers }`), with 2 the only count the
  layout supports for now; don't build more generality than that.
- `packages/app/src/screens/TwoBoards.tsx` (new), reusing the boss battle's board, dock and God King code. Reuse before writing new.
- What assumes one game today and must be scoped to its board: the app's one `match` (`App.tsx`), the e2e harness's
  `window.match` (`e2e/boss-battle.ts`), boss and God King voices, `BossCharacter.tsx` and `BossDock.tsx` finding "the board" by
  the first on the page. The single-board battle's specs are the guard: they must stay green unchanged.
- A start call, e.g. `startTwoBoardMatch({ opponents, clock, onResult })`, and a test address `/?twoboards=1` with the usual
  switches, playing two existing roster bosses (minions don't exist yet: Duet adds them) at about Maia 900, powers off by
  default, on by a switch.
- Tunables in `packages/core/src/settings.ts` (a `TWO_BOARDS` block: clock bank and increment, the glow, a draw is a loss).
  Words in a lines file beside the others.

## Order
1. **A mockup still first** (the mockup-first rule): the two-board screen at a phone (390 x 844), the small phone (360 x 640) and
   a computer (1440 x 900), with the board-pick glow showing. Push it to `claude/two-boards-stills` (never merged) and tell the
   director (send_message to session_01JuCWRsjucXVmvWfxQAC7Dn) right away, then keep building: Eric already described the layout,
   so don't wait. Note the square size at 360 x 640 (the plan says about 22 px); if it is too small for a thumb, propose the fix.
2. The coordinator and its unit tests (clock runs/pauses, increment once per move, the board pick, results: win/win, a loss, a
   draw, the clock running out, try again).
3. The screen, the test address, one e2e spec `e2e/two-boards.spec.ts` (a match played to a win and to a loss, the God King's
   board pick, nothing scrolls), its paths in `e2e/areas.json`, a `@perf` check that two boards hold the frame budget on a phone.
4. `docs/areas/two-boards.md` (new area page, linked from `docs/areas/README.md`), a short decision note in `docs/decisions/`,
   and the key-size sheet for the screen pushed to the stills branch.

Branch: `claude/two-boards` from main. Push work in progress at each real step. Lane: boss (targeted plus the boss kit
`packages/chess/test/boss-kit.test.ts` and `e2e/boss-smoke.spec.ts` stay green). Helper budget: about one to two hours; the
fast checks, the spec you write, the boss kit, one set of stills at the end. Write a PR body to `notes/pr-body-two-boards.md`
in your branch's root as `PR-BODY.md` (not committed) or include it in your report: what changed, what players see, the checks
changed (old to new; there should be none).

Don't open PRs or wait on CI: push and report to the director with send_message (branch, head sha, tests run, the stills
branch, anything open for Eric). Security: never print env vars, list processes, inspect /proc, read auth/config files,
force-push, push empty commits, rebase a pushed branch, or disable TLS verification.
