# The battle's layout fixes: the status line, the clock, two boards, the lists

**What players see**
- Phones: a champion's raised sword, wand or staff passes behind the clock, so the time stays readable.
- The status line is no longer cut on phones and small windows. It uses fewer words first, then 12 or 11 px, then leaves out its second part. The box keeps its size.
- Two boards: "left" and "right" when side by side, "top" and "bottom" when stacked, also after resizing.
- A computer's raid list has no average, so names fit. A party's list on the small phone has no rating.
- Phones and the upright tablet: his words no longer jump left as the Last Stand's screen comes.

**The status lines** (all 152, with the longest names and moves, at four sizes: `stills/status-lines.md` on `stills/layout-battle`). The main short forms:
- He strikes the boss! → He strikes! / He takes the blow! → He takes it! / is taken back → taken back
- The Storm Wizard has fallen → He has fallen / He leaves you ⚡×3 → ⚡×3 for you / The crowd picks again → Pick again
- The Storm Wizard answers the call… → He answers… / Storm Wizard plays Nbxd7+ → He plays Nbxd7+
- Blunder: b3 · Your chances → ?? b3 · Chances / 3.8 not counted · opening → 3.8 not counted / You watched · best → Best:
- 10:00 on your clock · Freestyle · No added time. → 10:00 · No added time. / Your move on the bottom board → Your move: bottom board.
- Still cut: "Struck down:" with a 20-letter name in wide letters, which ends in "…" as before.

**With main:** #1619 fitted some of the same lines its own way (`dock-roomy`, `dock-long`). One way is left, `DockWords.tsx`, with #1619's names and pronouns.

**Checks changed:** none. Added to existing specs: `boss-dock` (the clock over the sword; the lines whole at 360, 390 and 430), `two-boards` (the boards' names, also resized), `boss-side` (his words stay put).

**Tests:** typecheck passes. App unit tests on the merge: 4383 passed, 8 skipped. The touched e2e checks pass.
`crowd-scoring.spec.ts:107` (phone, 320 px, the scoreboard's fire) fails here every time, and also on small-window's code without this branch, so it isn't from this change.

**Not in this PR**
- Finding 24 (three columns from 1100 px) should be its own PR. About 25 width rules and four script constants share that number with 50 v 50, Squads and tablets, and board-size checks at 1280 x 800 (one guards an eric.md rule) would change.
- Finding 8 is pictures only: `stills/7-tablet-before-after.png`.
- The director's later additions (last words over the pawn and badge, words over the Moves list, Timber's, Grex's and Dash's bars) come in a second PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuuLi5KofLDtFcTdwH
