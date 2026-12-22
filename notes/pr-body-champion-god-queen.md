# Champions, part 7: the God Queen

Branch `claude/champion-god-queen`, with main as of `750be6648` (#1656) in it. Lane: targeted.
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

**Stills** (`stills/champion-god-queen`), taken again with every champion merged in (the Last Stand's on the final commit): 22 sheets, each at all eight key sizes, each cell checked by eye. New: the opening, Play move,
her longest line and word. No still of an online raid with other people, parties, or the seal's shop. Clips and gifs are from before the merge.

**Measured (before the merge):** her widest frame ends 12 px inside the window's edge at 900 × 700, solo and on a tower floor.

**Changed checks (old → new):**
- `champions.test.ts`, sounds: every champion makes every cue → a champion listed in `KEEPS_HIS_SOUNDS` (only her) may leave a cue to him.
- `boss-dock.spec.ts`, the champion test: six champions → seven, and each one's "tap to summon him/her" label is checked.
- `champion-open.spec.ts`, feet on the base's middle: soles read on the lowest row → on the row above it when that one shows no sole (her heels). Same 2-pixel limit.
- New: a test of the texts that name the champion in play.

**Run locally, on the final commit:** typecheck; every app unit test (4,531 passed); `boss-dock` (her test), `champion-tab`, `champion-open` and the `boss-speech` long-word test,
phone and desktop (9 passed). Just before main's last layout fixes: line-fit (1,448 checks, all fit) and `@perf`: two boards passed; the long battle with her on passed 3 of 4 (the failed run's boss turn
was 50 ms, limit under 50; with the God King 2 of 3, same number). The Champions tab's preview fails about half the time with or without her (2 of 4 each): one frame of 50 to 67 ms.

**For Eric to judge:** her sounds were measured, not listened to.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRsdHFRZfKyetDUvTe7
