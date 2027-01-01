# Squads' own fair-play reading (logged nowhere yet, nothing live)

Full lane (fair play). Players see no change. Design and numbers: `notes/anticheat/squads.md` on `claude/director-notes`.

- `packages/anticheat/src/squads-tally.ts`: a Squads match's counted picks as 18 small counts (early or later, kind of position, kind of pick). Flat positions, where every scored move is within 2 points, are left out.
- `packages/anticheat/src/squads-read.ts`: what those counts say over a player's matches, in the surge's one shape. The picks from move 15 on must say it by themselves, so prepared openings alone never read as an engine user.
- `packages/sim/scripts/anticheat-squads/`: the simulation and the real-people test.

Nothing calls the two new modules yet. The wiring (`notes/tools/squads-wiring.patch`: 6 lines in `fairplay.ts` and `full-file.ts`) waits for `claude/fair-reviews` and `claude/anticheat-full-file`.

On 52 unseen real people, within 3 matches, at bars that flag 1 of them: an engine on every pick 98% found (match scores 98%), on 30% of picks 27% (21%), honest people with prepared openings flagged 15% (71%). Small sample.

Changed checks: none. New: `packages/anticheat/test/squads-read.test.ts` (8).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvtTuRd7fBUxBhuFAt
