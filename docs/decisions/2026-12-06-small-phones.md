# Really small phones: the easiest fix that makes sense (Dec 6, 2026)

- Eric, Dec 6: "for these really small phones, you can just do what you want ... just do what's the easiest fix that makes the most sense. I don't want to fuck around with small phones." A really small phone is a window under 900 px wide and 650 px tall or less (360 × 640). Now a standing rule in `docs/rules/eric.md`.
- First use, Eric's pick: a plain boss battle's result (two stacked buttons, the boss row) ran 82 px below at 360 × 640 with two quest rows (its last button's foot at 722). In end-screen.css's 650 px query the boss's scale is capped so his body and the rows under his feet are at most 54 px tall (`--rd-kh`; Gingerbread 0.86, was 2.25). Your pawn is drawn at his scale, so the pair shrinks together, and the row's width fit still keeps 16 px between them and the gutters.
- Call made: the cap is per boss from his body's height (`--rd-bh`), so every boss's row is about the same height there and fits. Measured with Gingerbread, the last button's foot is now at 632 and the screen's 8 px foot ends at 640. Taller screens are unchanged.
- Check: `e2e/quests.spec.ts` (two quest rows at 360 × 640): the last button's foot within the 640 px window.
- Since Dec 24 the 54 px is their least size, not their size: they're as big as Home, or else Play again, leaves room for ([17b](2026-12-24-layout-fixes-17b.md)).
