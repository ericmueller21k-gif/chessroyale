# Santa's Sleigh colors (for an item-builder helper, Opus, high; PR #1500, branch claude/claus-crate)

Eric, Dec 18, after seeing the red, Pearl and Midnight sheets: "Keep it always red but the ski thing at the bottom can change color and the gold accent."

Today `packages/app/src/components/rides/santas-sleigh.tsx` paints the body in the item's rolled color (`Region`) and the runners, struts and
trim in fixed gold (GOLD, GOLD_HI, GOLD_DK). Change it so:
- The body (sides, backrest, dash) is always Santa's red, whatever the roll.
- The runners (the "ski" rails, their glint and the struts) and the gold trim (edges, scrolls, filigree) take the rolled color, with its own
  light and dark shades as the gold has now. The plain/standard color keeps today's gold. Its trail's glints follow the same color.
- The description ("with gold runners and trim") stays true for the standard roll; say nothing that's wrong for another color.

Do: the art, the fitting sheets (`npm run preview:items -- out.png items=santas-sleigh`) for standard and two or three rolled colors, pushed
to claude/claus-crate-stills; the unit tests that cover rides (hunchess-rides, ride-sound, town-rides); one focused check if a test reads the
sleigh's colors. Read .claude/agents/item-builder.md, docs/areas/shop.md and docs/rules/writing.md first. Add one line with Eric's words to
docs/decisions/2026-12-17-claus-crate.md (keep it under 250 words). Every key size: the sleigh keeps its size against the pawn.
Report: head sha, the stills' paths, tests run, changed checks (old → new).
