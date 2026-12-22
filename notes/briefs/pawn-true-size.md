# Your pawn drawn at the size it shows (Eric, Dec 22: top priority)

**Eric, Dec 22, angry, the fourth time:** "Does this look sharp to you? ... Fix the fucking blurriness of the pawn. ... It keeps getting fixed and it
keeps reverting. It's seriously, render the fucking thing." His still: `notes/assets/pawn-blur-dec22.png` on this branch (the street, day, snow, his computer:
bunny ears, parrot on the shoulder, shades, a karate gi, in the shopping cart). Every outline is ragged AND soft. Look at it at 6x first.

## The cause (read by the director; check it, then fix it)
The pawn, its items and its ride are vectors, but the town makes their picture once at a fixed size (`PAWN_PX` 160 in `town/render.ts`,
`RIDE_PX` 1.6 a unit in `town/ride-cells.ts`) and stretches that to whatever size the screen needs. Dec 9 and Dec 17 only changed HOW it's
stretched: filtered, it blurs; nearest, a smooth outline loses or doubles rows and goes ragged. No filter can fix it. The Dec 17 guard
(`e2e/town-street-render.spec.ts:906`) measures only how wide the grey is, against the stretched picture itself, so a ragged pawn passes: that's
why it "keeps reverting".

## The fix wanted
Make the picture from its shapes at the exact device pixels it's shown at, and put it down 1:1 on whole device pixels.
- Size = what the screen draws (`fig.h * d.k * DPR` on the street; the rooms' own `k` and DPR). Made again when that settles at a new size
  (zoom, window, pixel ratio, a room's scale); until the new one is ready the old one is shown stretched, never nothing.
- Your pawn on foot, dressed, on every ride (all views, idle and move, the tilted frames too: draw the pawn's vectors turned, don't turn a picture),
  the items that play, the trail. If an item's art is a bitmap, say which.
- One place for it, used by the street (`town/engine3d.ts`, `world/engine.ts`), the rooms (`ShopRoom.tsx`, the tower's floors and lobby, homes),
  the old renderer and the token maze. No second way to draw a pawn. If the camera makes the size vary as you walk, say how much, and choose
  (snap to one size a zoom step, or a small set of sizes); no visible jump or shimmer while walking.
- Everyone else's pawns (bots, players) come from the same maker. Yours first and exact. For the others, the cheapest thing that looks sharp
  at every distance; measure memory and time before deciding. Pixel-art figures (bosses, keepers, sidekicks) are bitmaps: leave them alone.
- No hitch: made a frame at a time off to the side, idle frames first. Report memory for your rider before and after at 1x, 1.25x, 2x and 3x,
  and frame rate on phone and computer (the town's `@perf` specs). Dec 9 refused remaking everyone's frames for 15 to 100 MB: yours alone is fine.

## The check that stops it coming back
Replace "the grey is no wider than its own" with the thing itself: at the drawn size, compare the pawn on the screen with the same pawn drawn
straight from its shapes at that size (a reference made in the test). A stretched picture, filtered or nearest, must fail it: prove it by
running it on today's main (both Dec 9's and Dec 17's ways fail). Sizes: every key size plus 2000 x 1000 and 1536 x 730, pixel ratios 1, 1.25, 1.5, 2 and 3,
each zoom step, one ride, the cart with his outfit, on foot; the street and one room. Keep it quick (one page, many sizes).
The rule in `docs/rules/eric.md` ("copied whole (nearest)") becomes "drawn from its shapes at the size it shows, never a stretched picture".
Eric's message asks for exactly this; list the old and new checks in the PR body. Update `town/sharp.ts`, `docs/areas/town-square.md` ("Figures sharp"),
a decision note (≤250 words), and the lesson: a rule about HOW a picture is stretched never makes it sharp.

## Order, and what to send
1. Reproduce his still (his outfit and cart, computer, pixel ratios 1 and 1.25, zoomed as his is) and show the size and ratio. Then push WIP.
2. The fix for your own pawn on the street, and send the director a before/after at 6x of the same frame AS SOON AS it works. Don't wait for the rest.
3. The rooms, the maze, the others, the check, the docs.
Branch `claude/pawn-true-size` from main. Lane: targeted, plus `@perf` for the town. PR body at `notes/pr-body-pawn-true-size.md` on
`claude/director-notes` (≤40 lines). History: `docs/decisions/2026-12-09-figures-sharp.md`, `2026-12-17-figures-sharp-down-to-half.md`, `2026-12-18-sharp-pawn-check-one-frame.md`.

Then read `git show origin/claude/director-notes:notes/briefs/rules-common.md` and keep to it.
