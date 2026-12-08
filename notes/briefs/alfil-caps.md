# Alfil: two Mammoth Slams and two Tusks tries a battle (Opus, effort medium: two caps and a greyed meter; boss lane)

New branch `claude/alfil-caps` from main. Eric, Dec 8 (just played him): "He used his ult 4 times in the match. It should be capped at 2.
It was way too much. And then his pawn fuse ... is 2 attempts max as well ... He tried 3 times, I think ... After he ults twice, it
shows the ult meter gets grayed out."
1. The Mammoth Slam: at most 2 a battle, in every mode (the boss's own cap, `maxUltimates` or the like: find how Timber's/Chandy's
   once-a-battle cap works and use the same). After his second: the meter stays on the bar, empty and greyed, no more charging, the
   test trigger refuses (the generic capped-ultimate path, as the tower's `ultsOnFloorOf`). A tower floor of 3 still caps at 1.
2. Tusks: at most 2 casts (marked pairs) a battle, whether or not they fuse: a new setting `tusksCastsMax: 2` beside `tusksMax`
   (elephants landed; keep 1), counted in his powers' state so a restored battle keeps it. Gate in alfil.ts ~687 (`fused < tusksMax`).
3. Settings in packages/core/src/settings.ts with Eric's words and date. Handbook/area pages (bosses.md) say the new caps.
Prove: boss kit (`packages/chess/test/boss-kit.test.ts`), alfil's unit tests (a battle long enough for 3 Slams gets 2; a third
cast never comes), typecheck, `e2e/boss-smoke.spec.ts` for alfil. A still of his greyed meter on phone and computer.
Decision note ~5 lines. PR body in notes/pr-body.md (Lane: boss). Push, send_message session_01JuCWRuPpvjpkJLcU3sM3cR, stop.
