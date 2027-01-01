# Fair play is tried as a whole season, not rule by rule (Jan 1, 2027)

Every fair-play rule was tuned by itself. `packages/sim/scripts/fairplay-season-sim.ts` runs them all together over 90 days, and a new
rule is shown there beside today's before it goes live. Findings: `reports/anticheat-season.md`.

Calls made:
- **Checked against the server's code.** A small season is replayed through the real functions (`SEASON=parity`), since a copy of the rules can be wrong. It found three mistakes in the sim.
- **Two kinds of honest player, always side by side.** Neither is a real person, so the sim compares rules and never gives an honest rate.
- **The crowd's check is also run alone, with nobody deciding.** A simulated person who is always right hides how late it is.
