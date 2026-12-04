## A beaten boss's ribbon on his platform, and the difficulty's name centered

Eric, Dec 4, on the Boss Battle screen: "I don't like those check marks… put it on that little pedestal that they sit on… wrapped almost like a banner or like a ribbon, and it's just a green like little thing on the corner." And: "look at the very hard here. It's not perfectly centered between the two arrows like all the other ones are."

**What changed**
- **The ribbon:** the picked boss's platform wears a small plain green band across the left of its top face once you've beaten him (`BossRibbon.tsx`, `.bs-ribbon`). Eric picked mockup (a) without its hanging end: "just the 3D on top part". It is drawn in the platform's own box, so nothing moves when it shows.
- **The round marks and their empty rings are gone from the tiles.** A tile's title still says "Beaten on Hard", "Beaten" or "Not beaten yet".
- **The difficulty's name is centered between the arrows.** "VERY HARD" is 6.07em wide and its box was 5.6em, so it ran out to the right and sat 4 px off the middle. The box is 6.2em now and centers its line. Each arrow sits about 5 px further out, in one place for all five levels.

**A call for the director to confirm:** the ribbon follows the picked difficulty (`ribbonAt` in `unlocks.ts`). It shows when you've beaten him alone on that difficulty or a harder one, because the server keeps only the hardest. A win with no difficulty kept (a raid, a party, the tower) shows it on every difficulty. Showing it for any win at every difficulty would be a one-line change.

**Not in this PR:** Boss alone's menu keeps its round marks. Eric hasn't said whether they should go too.

**Player-visible changes:** the green ribbon on a beaten boss's platform, no marks on the tiles, and the difficulty's name centered.

**Lane:** light (markup and CSS, one small function that reads what's already kept). Nothing stored changes.

**Checks changed (old → new)**
- `e2e/boss-select.spec.ts`, replaced: "each boss's tile shows whether you've beaten him and on which difficulty (Dec 3)…" → "a boss you've beaten wears a green ribbon on his platform (Eric, Dec 4)…".
  - Old: each tile has a `.boss-mark`, greyed until beaten, Hard's color for a Boss alone win on Hard, gold for a raid's win, inside the tile's bottom-left corner, the tile not moving.
  - New: no tile has a `.boss-mark`. The platform has no ribbon for an unbeaten boss. For a win on Hard it has one on Medium and Hard and none on Very hard; for a raid's win it has one; for a loss, none. The ribbon's box is the platform's box, its band is in the platform's left half and green, and the spot, platform, name, difficulty row, dots and stage don't move as it comes and goes.
  - Kept: the tiles' titles, and Boss alone's menu's mark and title.
- `e2e/boss-select.spec.ts`, added to "Boss Battle (Eric, Oct 29)… five difficulty levels…": for each level, the name's center is within 1 px of the arrows' midpoint, and the midpoint is the same for every level.
- `e2e/areas.json`: `BossRibbon.tsx` added to the select's area.

**Local runs:** see the hand-off message for the results.

**Stills:** branch `stills/boss-ribbon`: `final-phone-light.png`, `final-phone-dark.png`, `final-computer.png`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRszc9nowcLV8tGpvv8
