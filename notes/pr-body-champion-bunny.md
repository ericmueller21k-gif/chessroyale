# Champions: the Bunny

Branch `claude/champion-bunny`. Lane: targeted. Note: `docs/decisions/2026-12-21-champion-bunny.md`. A friendly bunny with a basket of colored eggs can
stand in the God King's place, with his own moves, sounds and lines. Only testers can play with him: Settings, Testing, "Champion", or `?champion=bunny`.

**He keeps the God King's timing and place.** All 14 animations are his own, at the King's frame times and cues. The egg leaves his paw exactly where the
King's bolt does. Standing by, his ear tips are no higher than the King's crown, so they stay clear of the clock on a phone.

**His fur is white (Primary) or black (Secondary), in every chroma.** The chroma colors his ears, nose, pads, bow, the basket's ribbon and most of his eggs. All twelve are in; Stained Glass reads as glass on both furs.

**On the board he throws painted eggs** (`bunny-fx.tsx`): one that bursts on the piece for Play move, three different ones on the boss's king for Strike,
in his chroma's colors. With no charges left he looks in his basket and shakes his head (`cant`).

**His 16 sounds** are made in code at the King's lengths and loudness. His lines answer every cue, within a quarter of the King's length.

**Where he appears** (`stills/champion-bunny`, `stills/sheet-*.png`, every key size, each cell checked by eye): `battle`, `strike`, `last-stand-banner`,
`last-stand-blows`, `last-stand-fallen`, `santa` (Royal, Secondary), `two-boards` (his own look, Secondary), `tower-floor` (Stained Glass), `hidden-boss-phase-2`
(greyed, as the King is), `settings`, and the shop's `champions-tab`, `champions-preview` and `champions-preview-secondary-last-stand`. The same branch has clips of the throw, the strike and "can't" (phone and laptop), a GIF of each animation, the sounds, the lines and the chroma sheet.

**What a player sees change:** he joins the shop's Champions tab, on display with his preview, and the odds there count him. Battles change only for a tester who picks him.
**For Eric to judge:** the sounds, which were measured but not listened to.

**Changed checks (old → new):**
- `champions.test.ts`, "no two alike": every pair of chroma looks compared over all the pixels any chroma changes → two looks on the same side compared over the
  pixels that side's chromas change. The floor stays 0.09. (His fur never changes on a side, which hid how different his accents are.)
- `champions.test.ts`, how much a chroma colors: more than 200 pixels of him → more than a tenth of him, on each side (the Bunny 19%, the Storm Wizard 49%, the Ninja 54%).
- `champions.test.ts`, new: his fur is white in every chroma's primary look and black in every secondary.
- `boss-dock.spec.ts`, the champion test: the Storm Wizard and the Ninja → those two and the Bunny.

**Run locally:** typecheck; `champions.test.ts`, `champion-fx.test.ts`, `test-switches.test.ts`; `boss-dock` (his test), `champion-tab` and `king-attack` on phone and desktop; all his
lines whole in his bubble at all 8 key sizes; `@perf`'s long boss battle with him on. On a phone slowed 4 times his strike takes at most 12 ms of drawing a frame (the King's: 10).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuSYtkKCnuTShq77tC
