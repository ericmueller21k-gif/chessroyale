# Dec 5 small fixes: the result title, the God King's line, corner casts, equip saves

Brief: `notes/briefs/dec5-small-fixes.md`. Targeted lane (speech placement logic, shared CSS). Decision: `docs/decisions/2026-12-05-small-fixes.md`.

## What changed for players
- **The result title clears the gear at every size.** At 360 px "You resigned" ran under the gear ("You resignec"). Titles were sized by their letter count and never measured against the room the gear leaves. Each title now keeps its own size wherever it fits between the gear and its mirror, and otherwise takes the size that fits. At 360 "You resigned" is 19.7 px and ends 4 px before the gear. Every other key size keeps 22 px. The size comes from the window's width, so it's set from the first frame and never changes.
- **The God King's line never covers your pawn.** At 360 × 640 and 768 × 1024, where your pawn stands beside him, no place by his head fitted, and the line fell back over the pawn. `speech-place.ts` now never covers your pawn, above or beside him. Beside him, the line stands past a figure next to his head, with its tail level with his head. The CSS fallback opens left of the pawn too. The panel's switch was added to what a line never covers.
- **Sawyer's saw cut** no longer moves 4 to 10 px: his corner box sets the shared variables. Big Boy's duplicate aspect ratio is removed.
- **Hollow's darkness** now leaves his chest in his nudged box (`casterNudge`; up to 2.5 px at 430).
- **Equip saves** (locker and God King effects) are sent with `keepalive`, so a quick reload no longer loses them.
- Nits: `--bs-head` is cleared from 1100 px and when his canvas isn't sized; the cqw comment; the row is "at most 420 px" (not "the XP bar's width") in the CSS, the decision and bosses.md. Also corrected "only Timber's moves" in the boss-room decision.

## Checks changed (old → new)
- `e2e/boss-result.spec.ts`, "360 × 740: the row in its column": it compared the row with `.rd-room` (its own wrapper), so it measured nothing → it now compares with `.rd-room`'s parent (the rewards column), on both sides. This restores a check. It doesn't guard a `docs/rules/eric.md` rule.
- Added: `speech-place.test.ts`, "never over your pawn…" (measured 360 × 640 boxes); `locker-pick.test.ts`, each save sent with `keepalive`.
- No eric.md guard was touched.

## Tests
Typecheck clean. App unit tests: 3451 passed. Two failed when run from `packages/app` and passed from the repo root: dash-wired reads a root-relative path, and stale.test passed on a rerun. Locally (phone and desktop): boss-result's victory test, boss-side for Sawyer and Hollow (Nov 4, Dec 5 key sizes, darkness on a computer, the God King's words), board-layout's phone dock (360 × 640 included), boss-dock (all), and shop's locker tap all passed: 26 passed.

## Sheets (`notes/assets/dec5-small-fixes/` on claude/director-notes)
`before-after-360.png`; `key-sizes-results.png` and `key-sizes-line.png` (every key size, measured clear); `key-sizes-sawyer.png` and `key-sizes-hollow.png` (phones and the upright tablet). Sawyer's and Big Boy's drawings were measured whole at every cast size.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtES79tpYL6pKxmyWE
