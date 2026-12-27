# Brief: beat the Abominable Snowman and he's your champion (Dec 27)

Opus at high. Branch `claude/champion-snowman` from main. Eric's words: `notes/briefs/eric-dec27-new-figures.md`. Read `notes/briefs/rules-common.md`, docs/areas/snowman-quest.md, docs/areas/shop.md (champions), docs/areas/god-king.md ("Adding a champion"), `notes/briefs/champions-1.md` to `-4.md`, `.claude/LESSONS.md`.

**The figure.** The snowman we already have (`dungeon/holiday/abominable-snowman.ts`), as he is, redrawn only where a champion needs it: the champions' 60 x 60 box, all 14 animations at the God King's exact times and cue frames, built from his own frames (his roar, his snowball throw). His own effects (a snowball for Play move, three for Strike), sounds (from his own), lines in his own voice, ten chromas, primary and secondary colors. `line: "silly"`. The God King and the seven others don't change by a pixel.

**How you get him** (calls made; the reasons go in the decision note):
- The first refereed, clean win of his match gives him, in the golden present's own ledger op and behind its own hold: whatever holds the present holds him. A fight on the device wins nothing, as today. Once an account, ever, never tradeable (`no_trade`).
- His color is drawn as the free capsule draws one (his own look comes with any). He is **never** in `READY_CHAMPIONS`: not sold, not in the capsule, the chest or any odds.
- After the present is shown, he comes out with the champions' own opening (`ChampionOpen`). One short line, no pop-up beyond it.
- Players who don't have him don't see him in the Champions tab or the Handbook (Eric, Dec 26: never give away what isn't unlocked). Admins see him.
- Eric's account: one admin-only button by "+100,000 coins" in "Admin: test grants" that gives him to that admin. Nobody touches the live database.

**First** push the mockup to `stills/champion-snowman` (GIF of each animation beside the God King, the sounds, the chroma sheet, him in a battle at 390 x 844 and 1536 x 730) and report it; then carry on without waiting.
Prove: typecheck, the unit tests touched, the champion, dungeon snowman and capsule specs, every mode he shows in at every key size. **Full lane** (stored data, a prize): an independent review follows. PR text to `notes/pr-body-champion-snowman.md`; report to the director (session_01JuCWRvS8s1R844zXALBNfq). Anything someone could abuse: by message only.
