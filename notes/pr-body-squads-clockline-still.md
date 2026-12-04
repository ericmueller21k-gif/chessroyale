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

## Follow-up (director, c08389c34)

The first run failed `squads-clocks.spec.ts:29` (the line overflowed a 320 px phone). Causes: the arrows' box was a guessed 1.5em,
narrower than "▼▼" (20.6 px glyphs in a 15.8 px box), and with boxes kept on both sides the line no longer fit 320 px, nor names
at 375 to 429 px (those overflowed before whenever arrows showed; nothing checked them).

- The arrows sit over a hidden "▼▼" in their own grid column: the box is the glyphs' own width in any font.
- Phones (up to 440 px, was 374): each squad is its color dot under the board (its name is in the score line above), the pill is
  52 px, the arrows a size smaller; under 375 px the clocks are 14 px.
- Checked: worst case ("9:59 ▼▼" on both sides, longest names) fits whole at 320, 360, 375, 390, 414, 430 and 768 px; crops at every
  key size plus 320 with the pill showing and with arrows: names, dots and clocks hold still. `squads-clocks:29` and
  `squads-play:315` pass locally.

**Player-visible:** on phones up to 440 px wide, the squad names under the board become their color dots (as under 375 px before).
**Changed checks:** none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRviuvdKcVohxizzdbS
