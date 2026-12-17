# Your pawn at 3/4 of the boss beside it (Dec 5, 2026)

Eric, Dec 5, on #1262's result sheet: "it should just be relative to the size of the boss ... the pawn just needs to be a bit bigger ...
not take up the entire space ... about 3/4 the height of the average boss." Then, on the first try (sized from the bosses' average, and
shrunk with Chandy's wide drawing): "you're looking at the actual box that the bosses are drawn in. Because, like, the gator is drawn in a
big box because of his gun. So the pawn gets smaller ... you need to measure and look at ... the boss's head and ... his feet. And then
that's how you estimate the size of the pawn." (Both replace the brief's earlier "fill the room" plan.)

- **Per boss.** On the result screen your pawn's drawing is 0.75 (`--pawn-share`, styles.css) of this boss's body height as he's drawn
  there. `bodyHeight` (packages/app/src/characters/body.ts) works it out from his idle's pixels: his frame's foot row (the shadow under his
  feet left out) up to the highest drawn pixel in the columns over his feet (his foot's x, a fifth of his drawing's width each side, at
  least 12 px). The band keeps a prop off his head: Chandy 76 (his rifle's tip made it 84), Folio 74 (his raised wing tips 81), Ginger 58
  (62); every other boss is his whole idle's height. No number typed per boss; a unit test (`body-height.test.ts`) keeps one for every
  boss.
- **The row** (end-screen.css): ResultDuo passes his body as `--rd-bh`; the pawn's art box is 0.75 × it / 0.711 (its drawing's share of
  the box's height). The 16 px between them are now between the two drawings (the pawn's drawing is 0.544 of its box's width), and the
  pawn's art box keeps inside the row; its empty side may lie over his frame's empty room. So a wide prop no longer shrinks the pair: at
  2.25 (his usual scale) the row only shrinks both where his drawing and your pawn's truly don't fit side by side by width.
- **His idle, not the pose he rests in.** After a loss he rests in his victory, which raises an arm or a prop over his head for some
  (Tiger 90 against an idle of 72, Don Dough 90 against 74, Chub & Chirp 78 against 71). The pawn goes by his body standing; the check does too.
- **Not changed: the match** (the director's scope). There the boss and the God King with your pawn are fitted to their own sides
  (`sideSizes`), and a phone's boss stands in his bar; notes/briefs/boss-stage-center.md. The tower's lineup (`EndDuo`) is left too.
- **The guard:** `e2e/boss-side.spec.ts`, the Dec 5 key-size test, on the result screen at every key size: your pawn's painted height over
  his idle body's height at the scale he's drawn there is 0.75 ± 0.04. Its result frames are now the ones a loss shows him in (idle and
  victory), as ResultDuo places him; it counted his defeat's too, which a loss never shows.
