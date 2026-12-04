Squads: the clock line under the board no longer moves (Eric, Dec 4).

## What changed for players
- Each squad's name and clock now stay where they were placed. Before, the line re-centered whenever the green free-seconds pill changed text, or a clock's drain arrow went from ▼ to ▼▼ (or back), so both squads slid outward.
- The free-seconds pill keeps one fixed box, and the drain arrows keep theirs. Empty space shows instead of a shift.
- Mercenary: your Time chip keeps its box, so the line stays put whether or not a chip can be tapped.

## Checks
- New: `e2e/squads-play.spec.ts`, "the clock line never moves": samples both squads' box edges every 40 ms while the pill shows a number and then runs out, and requires every edge within 1 px of its first place. Against the old code it fails (11 px drift); with this change it passes.
- No existing checks changed or removed.

## Lane
Targeted (CSS and markup, one `merc` class added to the line's span). CI's e2e plan runs the Squads specs.

## Key sizes
Sheet at all 8 key sizes, checked by eye (small phone, phone, big phone, tablet both ways, three windows): every cell fits, and the line is centered with names and clocks in place. The sheet is not committed; it was rendered to the scratchpad.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRviuvdKcVohxizzdbS
