# Dec 5 small fixes (four items). Opus, high. Targeted lane, one PR

Read CLAUDE.md, `notes/briefs/rules-common.md`, `.claude/LESSONS.md`, `docs/rules/eric.md`, `docs/rules/writing.md`, and the area pages
for what you touch (`docs/areas/bosses.md`, `docs/areas/the-match.md` or the results page, `docs/areas/accounts.md` / the shop's).
Branch `claude/dec5-small-fixes` from main (main has #1262 merged: the boss room at every size). Push at each real step.

1. **#1262's review minors** (`notes/review-boss-room-every-size.md` on claude/director-notes, read it):
   - Minor 1: Sawyer's saw cut moves 4 to 10 px. `.pm-cut .pm-caster` sets left/top/width directly; make it set `--pm-width: 32%;
     --pm-left: -6%; --pm-top: -12%;` like every `pm-by-*` rule, and drop its aspect-ratio (the vars give 83/73). Big Boy's `.pm-block`
     likewise if it's the same shape.
   - Minor 2: Hollow's darkness can leave 2.5 px from his chest: shift `hollowCastFrom`'s `fromPt` (Hollow.tsx) by the same nudge the
     caster box gets, if cheap; else `.pm-caster.pm-hollow { margin-left: 0 }`. Fix "only Timber's moves" in
     `docs/decisions/2026-12-05-boss-room-every-size.md`.
   - Minor 3: `e2e/boss-result.spec.ts` ~161, "360 × 740: the row in its column", compares `.results-duo` with its parent, now the new
     `.rd-room` wrapper, so it measures nothing. Compare with `.rd-room`'s parent (the rewards column) so it checks what it says. This
     restores a check; list it under "checks changed" in your PR body.
   - Nits 1-3 only if each is one line (the cqw warning comment; `removeProperty` in fitSides; "at most 420 px" wording).
2. **The result screen at 360 px**: the title "You resigned" runs under the gear (the sheet read "You resignec"). The title must sit
   whole, clear of the gear, at every key size; it keeps its size and place (nothing shifts). Look at how the other titles (Victory!,
   Defeat) sit, and fix the cause, not the one title.
3. **The God King's opening line at 360 × 640** covers your pawn in the dock until it clears. The line must not cover your pawn at any key
   size (Eric's rule: nothing touches). Fix where the line is placed or sized, not by hiding the pawn.
4. **A locker save lost on a quick reload**: if a player equips an item and reloads or leaves within the save's round trip, the save is
   lost. Add `keepalive: true` to the equip fetch in `packages/app/src/account.ts` (check the body is under 64 KB; it is a small JSON).
   A unit or e2e check if one fits an existing spec cheaply.

Proof: typecheck; unit tests of the packages you touched; the touched specs locally (boss-result, boss-side for Sawyer/Hollow, the
God King dock spec, the locker/shop spec), under the shared e2e lock, `--trace off --retries 0`. Key-size sheets
(`node scripts/key-sizes.mjs <out.png> <path>`) for items 2 and 3 and one for Sawyer's and Hollow's corner casts; check every cell by eye
against the words above. Stills to `notes/assets/dec5-small-fixes/` on claude/director-notes (pull --rebase before pushing).
One decision note of about five lines (`docs/decisions/2026-12-05-small-fixes.md`). PR body to `notes/briefs/dec5-small-fixes-pr.md`
(what changed, player-visible changes, checks changed old → new). Then report to the director with send_message (session
session_01JuCWRuPpvjpkJLcU3sM3cR) in a few lines. Don't open the PR or wait on CI. Commit messages end only with the Claude-Session line.
