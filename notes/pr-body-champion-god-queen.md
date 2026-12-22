# Champions, part 7: the God Queen

Branch `claude/champion-god-queen`, with main as of `5f49cace7` (the free champion capsule, the new two boards) in it. Lane: targeted.
Note: `docs/decisions/2026-12-21-champion-god-queen.md`.

**The figure Eric picked (look A, Dec 22):** tall and slender in fitted armor, with long hair. Her standing pose is the mockup, pixel for
pixel. She has every animation the God King has, inside his box, frames and times, plus her own "can't": eyes shut, a small shake of the head.
- **Raised sword:** held upright beside her, below the clock's strip. His own reach over the clock is fixed in `claude/layout-battle`.
- **Light on the board:** a gold crescent that opens like wings for Play move; two cuts and a cross for Strike. Gold with a white core and a
  dark edge, so it shows on light and dark squares and beside white and black pieces.
- **Sounds:** nine are hers (shout, "can't", bolt, hit, slash, Last Stand crash, two grunts, fall). Seven are still his (`null` in her table).
- **Chromas:** all twelve, primary and secondary, on her skirt, sleeves and cape. The closest pair is 0.093 apart (the test's floor is 0.09).

**She and her:** texts about the champion in play read the name and pronoun from the registry. The God King's texts don't change.

**What a player sees change:** the free champion capsule can hold her: seven champions, 14.29% each (it was six, 16.67%), and the Handbook names her. The Champions tab
and its previews show seven. The Shop doesn't sell her yet: `SHOP.champions.roll` is empty, and needs `god-queen` when it's filled. The God King doesn't change.

**Stills** (`stills/champion-god-queen`), each checked by eye. From the final commit: the new two boards (390x844, 768x1024, 1536x730, 900x700) and the capsule (360x640 and
900x700, light and dark). From earlier merges: 23 sheets at all eight key sizes. None of an online raid with other people, parties, or the seal's shop.

**Changed checks (old → new):**
- `champions.test.ts`, sounds: every champion makes every cue → a champion listed in `KEEPS_HIS_SOUNDS` (only her) may leave a cue to him.
- `boss-dock.spec.ts`, the champion test: six champions → seven, and each one's "tap to summon him/her" label is checked.
- `champion-open.spec.ts`, feet on the base's middle: soles read on the lowest row → on the row above it when that one shows no sole (her heels). Same 2-pixel limit.
- `champion-capsule.spec.ts`: its odds list six names at 16.67% → seven, with God Queen, at 14.29%. The server's capsule test: "all six champions" → "all seven", in its title.
- New: a test of the texts that name the champion in play.

**Run locally, on the final commit:** typecheck; app (4,565), core and server (3,785) unit tests; `champion-capsule`, `champion-shop` and `champion-tab`, phone and desktop;
140,000 capsule rolls, each champion within 0.1 points of the odds shown. On `0627b88ae`: the full CI run (1,676 passed). Earlier: line-fit, and `@perf`: the long battle
with her on passed 3 of 4 (a boss turn of 50 ms, limit under 50; the God King 2 of 3), and the Champions tab's preview failed 2 of 4 with or without her.

**For Eric to judge:** her sounds were measured, not listened to.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRsdHFRZfKyetDUvTe7
