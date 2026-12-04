# The boss result screen: the review's order, one clean header, the pawn the boss's size (Eric, Dec 4)

Eric, Dec 4, a computer screenshot of the boss result after resigning to the Stranger (scratchpad eric-shots/107.png), very frustrated:
"this is the last time I'm telling you to do this, so get it right."

1. **The review column (right; "Your game, move by move", Breakdown.tsx / Results.tsx).** Today it is the title, a big gap, a bar with
   the arrows and "Move 1 of 17 · e4 · best move · +0.0" in the middle, a gap, then "Est. rating 1332", a gap, then the board.
   Eric: "the arrows can go snug against the board. And then right above it, estimated rating. And then right above that, it says your
   game move by move ... they should just have normal, like, text spacing between the top and bottom of them."
   - Top to bottom: the title, "Est. rating", then the move line with its « » arrows (it needn't be a separate bar), then the board, snug.
   - Normal text spacing between them: no big gaps.
   - The line under the board ("You played e4 ...") stays.
   - Phone and computer alike: check the phone's version reads in the same order.
2. **The header (left).** "You resigned" (pixel font, red), "The Stranger wins" (pixel, red, smaller), "XP EARNED" (pixel, gold), "No XP: test game." (plain, grey).
   Eric: "we've got 4 different texts going on here at 4 different sizes. It looks goofy as hell ... show me something different there.
   That's like cleaner spacing ... it looks like somebody shit out a rainbow of different texts and colors."
   - MOCKUP FIRST: 2 or 3 options as stills from the real app (win, loss and resign; phone and computer). For example:
     - one headline in the pixel font, one plain subline in a single color, and "XP earned" as the XP card's own small label instead of a fourth line;
     - or a quieter headline.
   - The director sends them to Eric. Build the one he picks.
   - Note: test games show "No XP: test game." Make a still with XP too (a debug switch or a real game), so Eric sees the real case.
3. **Your pawn is far smaller than the boss here.** "I don't know why our pawn is a fucking midget compared to the guy ... I thought
   I've asked for that change too."
   - He did, on the boss select stage (Nov 12: the pawn and the boss to scale, STAGE_PAWN / STAGE_PAWN_FIGURE in characters/boss-select.ts, BossStage.tsx).
   - The cause is that each screen sizes the pawn its own way. Fix that cause: one shared size rule, "your pawn beside a boss", used by the select stage AND the result screen (and any other screen that stands your pawn by a boss; list them).
   - Eric, Dec 4, clarifying: "it's not that the pawn is the boss's size. The pawn is just supposed to have a size. Like every boss kind
     of has a size. They're all roughly the same size, but they're all a little different. And the pawn should have a size as well."
     So the pawn has ONE size of its own, drawn at the same pixel scale as the bosses on that screen (the stage's way: one size of
     pixel for every figure), never scaled to match the boss in front of it. Beside a tall boss or a short one it is the same pawn,
     and it never looks out of place next to any of them. Show it beside five bosses of different heights.
   - Keep docs/decisions/2026-11-11-result-pawn-center.md's rules: the pawn centered over its XP column, and the gap to the boss at least what it is now at 360-430 px. Re-measure with scripts/frames-boss-result.mjs.

Lane: targeted (screens and shared components); effort high; Opus. Mockup stills for item 2 before building it. Items 1 and 3 build now.
Stills: the result screen on a phone and a computer, a win and a loss, before and after.

**Every key size** (Eric, Dec 4, a standing rule): `KEY_SIZES` in scripts/key-sizes.mjs. The PR carries a sheet of every touched screen at all 8 sizes, each cell looked at against what Eric asked for.
