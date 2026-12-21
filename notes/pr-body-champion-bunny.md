# Champions: the Bunny

Branch `claude/champion-bunny`. Lane: targeted. Note: `docs/decisions/2026-12-21-champion-bunny.md`. A friendly bunny with a basket of colored eggs can
stand in the God King's place, with his own moves, sounds and lines. Only testers can pick him: Settings, Testing, "Champion", or `?champion=bunny`.

**He keeps the God King's timing and place.** All 14 animations are his own, at the King's frame times and cues. The egg leaves his paw exactly where the
King's bolt does. Standing by, his ear tips are no higher than the King's crown, so they stay clear of the clock on a phone.

**His fur is white (Primary) or black (Secondary), in every chroma.** The chroma colors his ears, nose, pads, bow, the basket's ribbon and most of his eggs.

**His 16 sounds** are made in code at the King's lengths and loudness. His lines answer every cue, within a quarter of the King's length.

**Where he appears** (`stills/champion-bunny`, `stills/sheet-*.png`, every key size, each cell checked by eye): `battle`, `strike`, `last-stand-banner`,
`last-stand-blows`, `last-stand-fallen`, `santa` (Cobalt, Secondary), `two-boards` (his own look, Secondary), `tower-floor` (Inferno), `hidden-boss-phase-2`
(greyed, as the King is), `settings`. The same branch has a GIF of each animation, the sounds, the lines and the chroma sheet.

**What a player sees change:** nothing. Only a tester can turn him on.
**For Eric to judge:** the sounds, which were measured but not listened to.
**Still to come on this branch:** his own effects on the board and his own "can't".

**Changed checks (old → new):**
- `champions.test.ts`, "no two alike": every pair of chroma looks compared over all the pixels any chroma changes → two looks on the same side compared over the
  pixels that side's chromas change. The floor stays 0.09. (His fur never changes on a side, which hid how different his accents are.)
- `champions.test.ts`, how much a chroma colors: more than 200 pixels of him → more than a tenth of him, on each side (the Bunny 19%, the Storm Wizard 49%, the Ninja 54%).
- `boss-dock.spec.ts`, the champion test: the Storm Wizard and the Ninja → those two and the Bunny.

**Run locally:** app typecheck; `champions.test.ts`; `test-switches.test.ts`; `boss-dock`'s champion test on the phone; all his lines measured whole in his bubble at all 8 key sizes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuSYtkKCnuTShq77tC
