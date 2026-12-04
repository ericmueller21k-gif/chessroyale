# Boss select: every boss centered on its platform at every size, and nothing overlapping (Eric, Dec 4)

Eric, Dec 4, with three screenshots of hunchess.com/boss: "Another bug, another day... we need to go through every fucking screen size
and make sure that these bosses are standing in the center. I mean, this is just ridiculous."

What the shots show:
1. Wrangler stands left of his platform's middle; his green "beaten" ribbon peeks out from under his feet.
2. Dash at a wide window (about 1477 px): his feet are near the middle, with the ribbon at the platform's left.
3. A computer window about 890 px wide (side menu and chat open), where the tiles go to 4 rows of 6:
   - START covers the boss's difficulty row ("MEDIUM" and its arrows);
   - the stage crowds under the tiles.

Causes already read in packages/app/src/components/BossStage.tsx placeOnStage():
- **Feet:** a boss's feet are taken as `ch.foot[0]`, which for many drawings isn't between the feet. Only Big Boy has a hand override
  (STAGE_FOOT_X). That is the cause that keeps coming back, one boss at a time.
  - Fix: work out every boss's feet middle from its own idle frame (the opaque pixels in its bottom rows at foot[1]; props left out as the
    height already does). Drop the hand table.
- **Wide figures:** a wide figure (Wrangler's lasso, props) is clamped to stay on the stage by SLIDING it (the `Math.max(-x0*px, Math.min(100-(x1+1)*px, ...))`),
  which moves its feet off the middle.
  - Fix: keep the feet on FOOT_AT always, and size the figure so both sides fit (px capped by FOOT_AT/(footX-x0) and
    (100-FOOT_AT)/(x1+1-footX)).
- **Overlap:** the overlap at mid widths is a layout bug in BossSelect.tsx and styles.css (.bs-*). Find why START can sit over the difficulty row and fix it so it cannot at any size.
  - Containers keep their size and place (Eric's rule).
  - No page scroll (boss-select.spec's existing checks).

Proof (targeted lane, boss lane rules for visuals):
- One focused check in e2e/boss-select.spec.ts: for EVERY boss, at a sweep of sizes, the feet middle is within 2 px of the platform's middle, and START doesn't overlap the difficulty row or the stage.
  - Phone sizes: 360x640, 390x844, 428x746.
  - Computer sizes: 1024x768, 1280x800, 1366x768, 1536x864, 1920x1080.
  - Plus a window around 900 px wide with the side menu and chat.
- Stills for Eric:
  - one sheet of every boss on its platform at 390 px;
  - a full screen at about 900 px and at 1536 px, with Wrangler picked.
- Eric's guard tests in boss-select.spec (Big Boy centered, Oct 25; sizes, Nov 12; two rows, Nov 2) must still pass unchanged.
- The PR lists any check changed.

Effort high (rendering and layout). Opus. Lessons: .claude/LESSONS.md; docs/areas/ (the boss select's page).

## More from Eric, Dec 4 (three more shots: Zebra, the Stranger, Moo & Moon)

"Just massive fucking inconsistencies here. The zebra has a gray shadow underneath him. The stranger has just a flat bar and he sits lower.
And then the cow sits really high up above this thing. They should all look it. Why is this so fucking difficult? ... why do they have
shadows on top of shadows? So they don't need like these black shadows anyway on this page. And they should all have the exact same
position with their feet in the center. Like it's centered from their body, not from their character drawn model ... wherever the center of
their kind of whole body is ... And then they should all be down on the platform the same amount. Like just go through and measure it."

So, for EVERY boss on the select stage:
1. **No drawn ground shadow:** the platform's own shadow is the only one.
   - Many drawings carry a shadow part (`shadow` layers: smudgy, birdie, timber, dash-lie, ...); others draw a dark bar or line under the feet inside a body part (the Stranger's black bar, Zebra's gray line).
   - Leave them out on the stage only, the way `barProps` already filters layers. Where a shadow is baked into another part, measure and drop those pixels (a stage-only mask of the frame's ground rows), and say per boss what you did.
   - The match and its other screens keep their shadows.
2. **Centered by the body:** the body's middle (the figure without props, lassos, rifles, held items; Moo's moon is a prop if it isn't part of him) goes over the platform's middle. Not the frame's middle and not `foot`. Measure it from the idle frame's opaque body pixels (e.g. the middle of the feet's span, or the body's middle column; pick one rule that reads right for all, and show it).
3. **The same depth on the platform:** the lowest body pixel (the soles, with the shadow gone) sits on the same line for every boss: Moo floats now, the Stranger sinks.
4. **No hand table per boss:** the rule computes all of it from the drawings, so a new boss is right with no edit.
   - If one boss truly needs an exception, it goes in its kit (kits.ts) with the reason, and the sheet shows it.
5. **Measure and show it:** a table in the PR of every boss (body middle vs platform middle in px, soles' line vs platform line) at 390 px and at 1536 px. Then the contact sheet of every boss on his platform, the same crop for each.

Eric's shots: scratchpad eric-shots/100-105.png (the director has them; ask if you need them described).

## And in the match (Eric, Dec 4, three shots of a Stranger battle on a computer at two window sizes)

"just look at how when I change the screen size, it shows those things underneath the king ... how are they being covered up? And this
shadow issue, like ... why does the stranger here need this shadow? Like, what's it actually doing? Is there a place where we need these
shadows underneath their legs? I mean, I just don't understand where it's doing us any good."

6. **The God King's charges** (`.gk-unit-charges`, the gold pips at his feet, BossDock.tsx GodKingUnit) are cut off at the bottom in a
   smaller computer window: half covered by his own box. They must show whole at every size, phone and computer, without shifting
   anything else. Find why the box clips them and fix that.
7. **No drawn ground shadows on any boss anywhere** (the director's call, answering Eric: a boss stands on the page's plain background in
   the match, so the shadow reads as a black bar under him, the Stranger's most of all).
   - One rule in the shared drawing path (the sprite renderer or `artOf`), not a per-screen filter: leave out every standing shadow layer, and the baked-in shadow rows step 1 finds.
   - The one exception: where an animation uses the shadow to show the boss is off the ground (a jump: smudgy's and timber's `air`, birdie's flight), it may stay during that beat only. List each one you keep.
   - The select stage's platform keeps its own shadow ellipse.
   - Stills: the Stranger, Zebra and Moo in a match, on a computer and a phone, before and after.

## And (Eric, Dec 4, more shots)

8. **The pawn's size against the bosses, the same on every screen.** "look at their size comparison here. Like, why the fuck would it
   just change? Their ratios should not change just because it goes to a different screen."
   - In the match (a computer), your pawn stands about as tall as the God King and close to the Stranger. On the boss select it stands differently, and on the result screen it's half the boss's height.
   - Build the shared rule (docs/rules/eric.md, "A figure keeps its size against the others on every screen"): the pawn has one size of its own in the bosses' pixels, every boss and the God King have theirs, and a screen picks ONE scale for all of them.
   - Take the match on a computer as the reference ratio.
   - This job: the select stage and the match. The result screen's job (notes/briefs/boss-result-tidy.md) uses your rule, so build it as one shared function or setting and name it in your report.
   - Add the guard test: pawn height ÷ boss body height is the same (±5%) on the select stage and in the match, for five bosses of different heights.
9. **The boss's speech bubble follows him** (Eric, shot of the Stranger's sword attack: he's on the board at e4 and his bubble "Twin
   blades. One end." still floats at his home spot left of the board: "it should be either we get rid of it or it just ... needs to
   follow him").
   - The director's call: it follows him while he's away from his spot (any boss, any move onto the board), placed above his head as at home and kept on screen.
   - If a beat can't be followed cleanly, the line waits until he's back. It never shows where he isn't.
   - One rule in the shared boss character/speech code, not per boss.
10. **Every key size** (Eric's standing rule, Dec 4; `KEY_SIZES` in scripts/key-sizes.mjs on branch claude/key-sizes, soon on main):
    - the PR carries the sheet of the boss select and of a match at all 8 sizes;
    - you look at every cell against items 1-9 before you report.
