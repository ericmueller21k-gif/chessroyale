# Town shop room: the table's boards fuzzy from a distance. Opus, high (rendering). Targeted lane.

Eric, Dec 13, with two screenshots of the board keeper's room: "Why are these boards all fuzzy when I'm standing away? ... when I'm not
standing next to them, they're all fuzzy." The six boards on the long table (pawnshop-art.ts "The boards table", miniBoard 5 px squares) are
soft; the six on the back wall (miniBoard 6 px, part of the wall) stay crisp. Near the table they're crisp too.

Director's lead, not checked: commit 0986b72f drew "the shoppers and display items by the scene, smoothed only when drawn smaller than their
pixels" (sharp.ts `smoothDown`). If the table (or its sheet) is baked bigger than one art pixel per texel, standing away draws it below its
baked size, `smoothDown` turns smoothing on, and pixel art blurs. Find the real cause (frame by frame, `npm run frames:*` or a throwaway spec,
at pixel ratio 1 and 2), fix it at the cause so room pixel art is always drawn nearest at any distance, and check the room's other items
(plinths, low tables, shoppers) for the same.

Check: the room from near and far, at every key size (scripts/key-sizes.mjs), before and after stills for Eric. Frame budget unchanged
(only if you touch the frame loop, the town's @perf spec). Read first: notes/briefs/rules-common.md, CLAUDE.md, .claude/LESSONS.md,
docs/rules/eric.md (the town square, "figures sharp"), docs/areas/town-square.md. Run `node scripts/impact.mjs`.
Branch claude/shop-room-sharp from main; PR body in notes/pr-body-shop-room-sharp.md; report to the director
(session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message. Commit messages end only with your Claude-Session line. American English.
