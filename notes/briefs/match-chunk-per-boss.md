# The match's chunk: no 0.3-0.5 s main-thread task on the way into a match (fix the cause)

Effort xhigh (a load-order change in the match's screens and every boss's code: a slip breaks a match). Opus. Push WIP at each real step.

## Why (from the notes; read, don't assume)
- `packages/app/src/lazy-game.ts` loads `screens/game-screens.ts`, one chunk holding the match's screens, every boss's figure, his powers
  on screen and the God King (Nov 16's bundle split, #759). Evaluating it is ONE main-thread task of 0.3-0.5 s on a fast machine (81 ms
  before the split), seconds on a busy CI runner. Home loads it when play is near or 1.5 s after it shows
  (`docs/decisions/2026-11-17-match-chunk-on-intent.md`).
- It has caused flakes twice (Nov 17; Dec 9, `docs/decisions/2026-12-09-friends-party-reload-flake.md`: after a reload into a party lobby,
  a 5 s poll waited behind it). Both were fixed in the tests (`matchScreens` waits). The task itself is still there: a hitch on a player's
  phone (a frozen tap or animation for up to half a second, longer on slower phones), and the next spec that reloads into a lobby or queue
  will meet it again. CLAUDE.md, "Fix the cause, not add a checker" (Eric, Nov 13).

## Job
1. Measure first, on main: a Chrome trace (Playwright + CDP, phone emulation, 4x CPU) of home showing and of a reload into a party lobby.
   Name the long task(s), what in the chunk costs most (per boss, the God King, shared screens), and the chunk's size.
2. Fix the cause so no single task on the way into a match is long (aim: none over ~50 ms at 1x, none over ~200 ms at 4x CPU), for
   example: each boss's code (figure, powers on screen, art data) in its own chunk, loaded for the bosses a match will meet (a raid's
   boss, the tower floor's 1-3, the boss select's stage figure on focus), and the shared match screens kept small; or evaluation broken
   up so the browser can paint between pieces. Your call from the measurement; say why in the decision note.
3. Eric's rules that bind this: "load first, then show: never lag after a loading screen lifts; a longer load is fine" (RULES.md, Nov 27-28):
   a boss's code is in BEFORE its battle shows (behind its loading card or the intro), never fetched mid-battle. "Never show players an
   old version" (Nov 13): a chunk that fails to load is tried once, then a plain Reload message, as `lazy.tsx`/`stale.ts` do today.
   "Simple beats flashy" (Oct 14): the least code and fewest ways to break.
4. Keep `<html data-match-chunk>` (or its successor) meaningful for the e2e helpers (`matchScreens`), so the specs wait where a player
   would. Don't loosen any check; list every changed check old -> new.
5. Measure again with the same trace: before/after long tasks, and first-load size (main chunk must not grow: the Nov 19 sweep caught one
   static import undoing the split; `npm run build` and compare chunk sizes).

Before you start: run `node scripts/impact.mjs <the files you plan to change>` and read what it names (area pages: hub.md, bosses.md,
god-king.md; the lessons). Before pushing, `node scripts/impact.mjs --diff`. In your report, say what it printed that you used, what it
missed, and about how long it saved or cost you.

Lane: targeted, plus `full-e2e` (this touches every boss's loading; the director adds the label). Branch: `git fetch origin main && git
checkout -B claude/match-chunk-per-boss origin/main`. PR body at most 40 lines in `.pr-body.md` (cause, measurement before/after, the
change, changed checks old -> new, player-visible changes: none intended); a decision note of about five lines; docs/areas pages that
describe the chunk (hub.md, bosses.md) updated in place. Stills/traces never under docs/: a `stills/match-chunk-per-boss` branch. Commit
and push `.pr-body.md` and `.done` when finished; don't open the PR. Read notes/briefs/rules-common.md (branch claude/director-notes)
first. Locally run only the specs you change plus one boss smoke and one lobby spec; CI runs the rest. Commit messages end only with your
Claude-Session line. American English. Report to the director, session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message.
