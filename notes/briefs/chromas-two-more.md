# Brief: two more chromas, Royal and Stained Glass (Dec 21)

Fresh helper. Model claude-opus-5-6, effort high. Targeted lane. Start from `claude/champion-chromas` (PR #1604, close to merging), on your own branch
`claude/chromas-two-more`; never push to the one you start from. Keep wave-dec21.md and rules-common.md. Read champion-chromas.md (the brief), the
chromas' decision note, `characters/champion-chromas.ts`, core `CHROMAS`. **Be quick: five champions and the shop are building on this now.**

Eric, Dec 21, word for word: "add 1 more that's a 2%, and then a super rare one that's a 1% that has a very unique color scheme. You could have
like several different colors. I just don't know what that would look like or what it would be called, but we should have something cool.
[...] odds change as well there, but we can just take those odds from like the top end"

1. **The odds:** Royal 2%, Stained Glass 1%. The 3% comes from Red and Yellow evenly, so each is 28.25%; the other eight keep theirs; twelve in all, exactly 100.
2. **Royal** (2%): deep royal purple cloth, rich gold trim, a crimson lining. A king's robe. Secondary: near-black purple with old gold.
   It must not be taken for Pearl's lilac or Midnight.
3. **Stained Glass** (1%): a church window worn as an outfit. The cloth is panels of jewel colors, each panel one flat color with a light and a shadow of its
   own: ruby, sapphire, emerald, amber, amethyst. Thin gold lines part them, like a window's lead, and the trim is gold. Secondary: the same window at
   night, the jewels deep and the lines silver. It should look like nothing else in the game, and nothing like the boss rides' Rainbow.
   - It needs more than one cloth color, so build it once, in the shared code: every champion, the five being drawn now included, gets it from the cloth
     keys he already has, with no repainting of his own. Panels belong to the figure: they move with him, don't crawl or flicker from frame to
     frame, and his folds still read. Skin, hair, beard, fur and weapon stay his own.
   - Keep it cheap: painted into the cached frames once, nothing worked out per frame while he plays.
4. **The tests that say ten say twelve,** read from `CHROMAS`. No two alike holds for all twelve.
5. Any text or odds line reads the list, never a typed number.

Mockup first: both chromas, primary and secondary, on the Ninja and the Storm Wizard at 3x and at board size, plus a GIF of each moving in Stained
Glass, to `stills/chromas-two-more`. Send it to the director the moment it's pushed (Eric is waiting to see it), then finish.
Tell the director in one line what, if anything, a champion's file must do for it. PR body to notes/pr-body-chromas-two-more.md. About an hour.
