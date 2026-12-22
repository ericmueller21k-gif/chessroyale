# Champions: the Goose

Branch `claude/champion-goose`, part of the champions' train, after the Ninja's effects, the Storm Wizard and Reina. Lane: targeted. Note:
`docs/decisions/2026-12-21-champion-goose.md`. One of the two silly champions (Eric, Dec 21): a goose with a long neck, a pilot cap and
goggles, who only quacks. Only testers can fight with him: Settings, Testing, "Champion", or `?champion=goose`.

**His own everything, in the God King's times:** 14 animations drawn fresh, 16 quacks made in code, 165 quack lines, and all twelve chromas
(feathers, wings and scarf, with glass wings in Stained Glass). His raised head stops just under the clock at all 8 sizes
(`raised-closeup-8-sizes.png`).

**His own effects on the board** (`goose-fx.tsx`): Play move is a honk that rolls out to the square in rings. Strike is three pecks with
feathers flying. With no charges left he turns his beak away, offended.

**Where he appears** (`stills/champion-goose`): `sheet-*.png`, every key size, each cell checked by eye: `battle`, `strike`,
`last-stand-banner`, `last-stand-blows`, `last-stand-fallen`, `santa`, `two-boards`, `tower-floor`, `hidden-boss-phase-2` (greyed, as the
King is), `settings`, `shop-tab`, `shop-preview`; `shop-preview-moves*.png` have his moves there. `clips/` has each effect in a real
battle, phone and laptop. The GIFs, sounds, chromas and lines are there too. No sheet: online raids, parties, the Crowd's boss final.

**What a player sees change:** the Goose in the shop's Champions tab, with his preview and his line in the odds. Buying is still closed.

**Known gap:** the boss power tips and the Freeze item's line still put the God King's English in his bubble (`claude/silly-tips` settles it).

**For Eric to judge:** the sounds (measured for loudness, but nobody has listened to them) and his red scarf (white disappears on him).

**Changed checks (old → new):** `boss-dock.spec.ts`, the champion test's list: the Storm Wizard, the Ninja and Reina → those three and the
Goose. Nothing else changed: Reina's version already expects every champion's own effects.

**Run locally,** with Reina merged in: the typecheck and the build; `champions` (with Reina's new check that no frame beside the board passes
column 101), `champion-fx`, `champion-words`, `lazy-art-paint` and `test-switches`; the champion tests in `boss-dock` and `champion-tab` on
phone and desktop (11 passed, 1 skipped). `@perf`, run before Reina was merged: his effects' longest frame is 50 ms against the God King's
67; the Champions tab passes with him in it; a long battle passes with him on; two boards passed with him on before his head was lowered.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtySyuetrSJEgTXjxD
