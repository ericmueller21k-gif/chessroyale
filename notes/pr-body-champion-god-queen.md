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
and its previews show seven. The Shop doesn't sell her yet: `SHOP.champions.roll` is empty, and needs `god-queen` when it's filled. The gray shadow drawn under every champion beside the board is gone (Eric, Dec 13: none beside the board). The God King loses the
sliver of it that showed beside his shins; nothing else about him changes.

**Stills** (`stills/champion-god-queen`), checked by eye. From the final commit: `no-ground-dock` (all seven and the God King, 390x844 and 1536x730, light and dark) and
`no-ground-modes` (two boards, raid, tower). The other sheets are from earlier commits and still show the gray shadow. None of an online raid with others, or parties.

**Changed checks (old → new):**
- `champions.test.ts`, sounds: every champion makes every cue → a champion listed in `KEEPS_HIS_SOUNDS` (only her) may leave a cue to him.
- `boss-dock.spec.ts`, the champion test: six champions → seven, each one's "tap to summon him/her" label is checked, and the button he, she or the King stands on has no background.
- `champion-open.spec.ts`, feet on the base's middle: soles read on the lowest row → on the row above it when that one shows no sole (her heels). Same 2-pixel limit.
- `champion-capsule.spec.ts`: its odds list six names at 16.67% → seven, with God Queen, at 14.29%. The server's capsule test: "all six champions" → "all seven", in its title.
- New: a test of the texts that name the champion in play.

**Run locally, on the final commit:** typecheck; app unit tests (4,565); `boss-dock`'s champion tests, phone and desktop. On `8fb90e056`, before the shadow went: core and
server unit tests (3,785); `champion-capsule`, `champion-shop`, `champion-tab`; 140,000 capsule rolls within 0.1 points of the odds shown. On `0627b88ae`: the full CI run
(1,676 passed). `@perf`, earlier: the long battle 3 of 4 with her, 2 of 3 with the God King; the Champions tab's preview 2 of 4 with or without her.

**For Eric to judge:** her sounds were measured, not listened to.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRsdHFRZfKyetDUvTe7
