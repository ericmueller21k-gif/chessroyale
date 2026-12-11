# Fix round: PR #1369 (art painted on first use), the review's three findings

Effort high (boss art loading; a slip freezes every battle's start). Opus. Push WIP at each real step. No re-review after: the boss lane
gets one review pass, and this is its fix round.

PR #1369, branch claude/eager-art (head c11b13e5; the director merged main in). The review is `notes/review-eager-art.md` on
claude/director-notes: read it whole first. In short:
1. **Must fix.** `artSteps` (BossEffect.tsx:143) paints all of one animation's parts in one step, and the 4 ms slices can't split a step.
   Parts that were already lazy on main (Folio, Moo, Ginger, Sawyer) used to be painted a frame at a time by prewarmSprite; now
   folio.entrance is one 246 ms step on a fast core (about 1 s at 4x CPU) during the battle's start and on Home's raid screen
   (prewarmBoss). Make each step small (one frame, or one part), keep Moo's drip working, and measure the longest step before/after
   for the four named.
2. The lazy-art test's 2,000-step limit is loose (an 18x17 shaded part paints in 1,795; smudgykeeper.ts:30's SMOCK still paints at
   import and passes at 1,991). Make the test require no paint at import (zero paint.ts calls, or however the review suggests), and make
   SMOCK lazy. Show the tightened test failing on SMOCK before the fix.
3. Paints moved out of loading that no warm-up covers: Dash's rush `dashRun()` (23 ms mid-power), the God King's KING_TIP and body
   parts (at the summon), Tick's and the foreman's stills (40-50 ms at first render). Warm them with their boss (or at load, as main did).

Keep pixel-identical (rerun the author's hash check from `stills/eager-art`). Locally: typecheck, the lazy-art and boss unit tests, the
boss kit; `npm run frames:boss` for one boss with a long entrance (Folio). Before pushing, `node scripts/impact.mjs --since <c11b13e5>`.

Push to claude/eager-art (plain commits on top; no rebase or force-push). Then write a short addendum (what changed, the before/after
longest steps) to `notes/pr-body-eager-art-fix.md` on claude/director-notes and report to the director,
session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message. Read notes/briefs/rules-common.md (branch claude/director-notes) first. Commit
messages end only with your Claude-Session line. American English.
