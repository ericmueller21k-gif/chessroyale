# Squads' own fair-play reading (nothing calls it yet)

Full lane (fair play). Players see no change, and nothing live changes. Design, numbers and limits: `notes/anticheat/squads.md` on `claude/director-notes`.

- `packages/anticheat/src/squads-tally.ts`: a Squads match's counted picks as 18 small counts (early or later, kind of position, kind of pick). Flat positions, where nearly any move is as good as the best, are left out.
- `packages/anticheat/src/squads-read.ts`: what those counts say over a player's matches, in the full file's one shape. The picks from move 15 on must say it by themselves, so prepared openings alone never read as an engine user.
- `packages/sim/scripts/anticheat-squads/`: the simulation, the real-people test, and the measuring of flat positions in today's match scores (held: no better than a higher bar).

The wiring (`notes/tools/squads-wiring.patch`, 6 lines in `fairplay.ts` and `full-file.ts`) goes on top of `claude/anticheat-full-file` once that is in `main`.

On 52 unseen real people, within 3 matches, at bars that flag 1 of them: an engine on every pick 98% found (match scores 98%), on 30% of picks 27% (21%), honest people with prepared openings flagged 15% (71%). Small sample.

Changed checks: none. New: `packages/anticheat/test/squads-read.test.ts` (8).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvtTuRd7fBUxBhuFAt
