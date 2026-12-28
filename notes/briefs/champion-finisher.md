# The champion's finisher (Eric, Dec 28)

**His words:** "on the end game screen, it could just sort of fall down from the top of the screen … they could each have their own like appearing animation there on that screen, and then their own attack animation … when they're done, they have like an exit … if it's just its own layer on the screen, then nothing could possibly get moved, because it won't push anything." Then: "definitely we can start with the 1v1 and the lose one. We can probably do the other ones later. For the end game screen … whatever you think. Something good, something cool."

**What's decided (director):**
- **A working draft** is in `finisher-mock.patch.md` (`git apply notes/briefs/finisher-mock.patch.md` from a copy of the file: it applies on main; open `?scene=boss-win&finisher&who=ninja&boss=gingerbread` with vite): `Finisher.tsx`, `ResultDuo.tsx`, a `hold` that keeps the boss standing until the third hit. Videos went to Eric on Dec 28. Keep its look and times; replace what's marked MOCK.
- **Part 1, one PR: a Boss Battle's end page, win and loss.** Your worn champion (the God King if none), on your device only.
  - Win: he drops in, lands (the boss jolts), three hits of his own (`fxIn(c, "strike", …)`), the boss falls on the third, a cheer, he leaps off. About 4 s.
  - Loss: after the boss's attack on your pawn, he drops in beside your pawn, helps it up, shakes a fist at the boss (`raise`/`cant`), leaps off. Nothing hits the boss. The boss keeps his victory.
  - A draw: nothing.
- **Part 2, its own PR: 1 v 1.** The winner's champion does it to the loser's king or pawn on both players' end pages, so his champion, color and coloring must reach the other player: a new optional field, full lane with an independent review.
- Later, not now: a Chess Town button, special finishers for rare colors, a different arrival for each champion beyond his own drop and landing frames.

**Must hold:**
- Nothing on the page moves or waits: XP, coins, quests and the buttons keep their times and places. The layer takes no taps (`pointer-events: none`). Leaving the page or Play again ends it at once.
- It plays once per result, never on a page opened again later or a reload.
- Reduced motion: no drop or leap; he fades in, one hit, fades out.
- His file not loaded in time (a slow phone): the page plays as it does today, the boss falls at once. A throw does the same (`withChampion`).
- The boss may already have fallen on the board at a mate: decide how he's standing again on the end page, so it doesn't look like a jump. Bosses with fall lines or a cutscene (the Hidden Boss, Moo & Moon, Chandy, Birdie) need a look each.
- His size against the boss: the draft draws both at the same px scale. Check it against the battle's dock at every key size.
- No sound doubled with the boss's defeat sounds. Champion's sounds follow his volume.
- Frames: his pictures are drawn ahead in slices (`inSlices`), nothing over a frame's budget on a slow phone.
- A tower floor's end page (`EndDuo`, up to three bosses) and a raid's: not in part 1. Say in the PR what they'd need.
- `docs/rules/eric.md` first; `docs/decisions/2026-12-13-end-screen-buttons.md` is his. Guards must pass unchanged.

**Tests:** one spec (`e2e/finisher.spec.ts`, placed in `e2e/areas.json`): nothing on the page moves during it (boxes before, during, after), Play again works mid-way, win and loss, reduced motion. A unit test of its timeline for every champion.
**Deliver:** key-size sheet of the landing and the third hit, a phone and a computer clip, PR text.

**You build part 1 only** (branch `claude/champion-finisher`, from main). Report after the loss version's first clip so the director can look before you polish. Read `notes/briefs/rules-common.md` first. The town, tower and raid pages stay as they are.
