Your champion finishes a Boss Battle on its end page (Eric, Dec 28; part 1: a win and a loss).

**What players see** (alone against one boss, in Boss Battle, Chess Town's challenges and the Holiday Dungeon)
- **A win:** the champion you wear (the God King if none) drops in, hits the boss three times with his own attack, and the boss falls on the third hit. He cheers and leaps off, about 4 seconds in all.
- **A loss:** the boss's last blow now knocks your pawn over. Your champion drops in, helps it up, shakes his weapon at the boss and leaves. He never hits the boss, who keeps his victory.
- **A draw:** nothing new. No new text anywhere.
- It plays once, on the page the battle was fought on, never after a reload. Play again or leaving ends it at once.
- Reduced motion: he fades in, hits once on a win, and fades out. Your pawn stays standing.

**Calls made**
- A boss who already fell on the board (the Hidden Boss's phase 2) isn't stood up again: the champion lands, cheers and leaves.
- He is at the boss's scale, but never smaller than your pawn, nor more than 1.39 times its height. That is his size beside Ginger, the most in an ordinary Boss Battle (`FINISHER.most`); the dungeon's little minions had made him 2.1 to 2.2 times. Alfil's and Ginger's pages don't change by a pixel.
- If his pictures aren't ready in 1.5 seconds, or his drawing fails, the page plays as it does today.
- Rides aren't drawn on this page, so a ride never tips over.

**The tower and raids (not in this PR)** have their own row (`EndDuo`) with several bosses. They would need to say which boss he hits, a hold on every boss's fall until the third hit, and a place for him to stand between a lineup and your pawn.

**Checks changed (Eric's OK, Dec 28):** `e2e/boss-side.spec.ts`, "every key size": the lose screen measured right after the boss's attack → once your champion has helped your pawn up and gone. The same measurements and limits. Added: `e2e/finisher.spec.ts` (win, loss, reduced motion, no replay, two real battles with Play again mid-way; no part of the page moves in any frame) and `packages/app/test/finisher.test.ts` (every champion's times, and his size beside every boss).

**Results:** typecheck clean. Unit: finisher 45 of 45; first-load, scenes and boss-character 159 of 159. e2e on phone and computer: the new spec and `boss-result.spec.ts`'s win and loss tests, 14 of 14. After the size cap, the new spec passed again on the phone (5 of 5). Its other layout tests passed before the last change to the pawn's fall. The eric.md guards (`xp`, `boss-side`, `formats`, `match-menu`, `boss-powers`) were not run locally: CI runs them.
`boss-result.spec.ts` caught one bug on the way: the pawn swung to 14.9 px from the boss instead of 16. The fall was fixed; the check is unchanged.

**Looked at:** all 10 champions, win and loss; 24 bosses, win and loss (before the last changes to the pawn's fall and his least size; the Stranger and the Hidden Boss again after); all 8 key sizes, every other one dark; outfits; real town and dungeon fights. Not checked: the sound by ear, and a real phone.
**Stills:** branch `stills/champion-finisher` (3 clips, 3 key-size sheets).

**Lane:** targeted. The impact map hints "full" only because `settings.ts` is shared; this adds the `FINISHER` numbers alone. Decision: `docs/decisions/2026-12-28-champion-finisher.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
