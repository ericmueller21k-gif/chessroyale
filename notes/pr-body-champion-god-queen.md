# Champions, part 7: the God Queen

Branch `claude/champion-god-queen`, into `claude/gallant-hamilton-laoi45`. Lane: targeted. She merges last, after the Baboon.
Note: `docs/decisions/2026-12-21-champion-god-queen.md`.

**The figure Eric picked (look A, Dec 22):** tall and slender in fitted armor, with long hair. Her standing pose is the mockup, pixel for
pixel. She has every animation the God King has, inside his box, frames and times, plus her own "can't": eyes shut, a small shake of the head.
- **Raised sword:** held upright beside her, below the clock's strip. His own reach over the clock is fixed in `claude/layout-battle`.
- **Light on the board:** a gold crescent that opens like wings for Play move; two cuts and a cross for Strike. Gold with a white core and a
  dark edge, so it shows on light and dark squares and beside white and black pieces.
- **Sounds:** nine are hers (shout, "can't", bolt, hit, slash, Last Stand crash, two grunts, fall). Seven are still his (`null` in her table).
- **Chromas:** all twelve, primary and secondary, on her skirt, sleeves and cape. The closest pair is 0.093 apart (the test's floor is 0.09).

**She and her:** texts about the champion in play read the name and pronoun from the registry. The God King's texts don't change.

**What a player sees change:** the shop's Champions tab now shows her with the others, and the odds list has her. The God King doesn't change.

**Stills** (`stills/champion-god-queen`): every mode at every key size (17 sheets, the shop's three included, each cell checked by eye), clips on phone and laptop, gifs.
There's no still of an online raid with other people, parties, or the seal's shop.

**Measured:** her widest frame ends 12 px inside the window's edge at 900 × 700, solo and on a tower floor.

**Changed checks (old → new):**
- `champions.test.ts`, sounds: every champion makes every cue → a champion listed in `KEEPS_HIS_SOUNDS` (only her) may leave a cue to him.
- `boss-dock.spec.ts`, the champion test: two champions → three, and each one's "tap to summon him/her" label is checked.
- New: a test of the texts that name the champion in play.

**Run locally:** typecheck; every app unit test (4,372 passed); the dock's champion test and the Champions tab, phone and desktop (8 passed); `@perf`
with her on (long battle, two boards, Champions tab: all within budget); line-fit (1,448 checks, all fit).

**For Eric to judge:** her sounds were measured, not listened to. Bosses still call her "King" ("Sorry, King.").
**Seen, not changed:** at 900 × 700 in a raid, the crowd panel covers part of the champion's speech bubble.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRsdHFRZfKyetDUvTe7
