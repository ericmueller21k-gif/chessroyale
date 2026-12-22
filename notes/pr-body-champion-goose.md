# Champions: the Goose

Branch `claude/champion-goose`. Lane: targeted. Note: `docs/decisions/2026-12-21-champion-goose.md`. Base: it contains
`claude/gallant-hamilton-laoi45` (the champions' base), so merge that first or together. One of the two silly champions (Eric, Dec 21): a goose
with a long neck, a pilot cap and goggles, who only quacks. Only testers can pick him: Settings, Testing, "Champion", or `?champion=goose`.

**His own everything, in the God King's times:** 14 animations drawn fresh, 16 quacks made in code, 165 quack lines, and all twelve chromas
(feathers, wing feathers and scarf; the leather cap keeps its color). His bolts leave his beak at the King's sword tip.

**His own effects on the board** (`goose-fx.tsx`): Play move is a honk that rolls out to the square in rings. Strike is three pecks with
feathers flying. With no charges left he turns his beak away, offended.

**Where he appears** (`stills/champion-goose`): `sheet-*.png`, every key size, each cell checked by eye: `battle`, `strike`,
`last-stand-banner`, `last-stand-blows`, `last-stand-fallen`, `santa`, `two-boards`, `tower-floor`, `hidden-boss-phase-2` (greyed, as the
King is), `settings`. The sheets were taken before his effects were added. `clips/` has each effect in a real battle, phone and laptop. The
GIFs, sounds, chromas and lines are there too. No sheet: online raids, parties, the Crowd's boss final.
**What a player sees change:** nothing. Only a tester can turn him on.
**Known gap:** the boss power tips and the Freeze item's line still put the God King's English in his bubble (`claude/silly-tips` settles it).

**For Eric to judge:**
- The sounds: measured for loudness, but nobody has listened to them.
- On phones his raised head covers part of the clock during a Strike, while the clock is stopped. A lower beak would clear it, but then his
  bolts wouldn't leave from the King's spot.
- His scarf is red, as white disappears on a white goose.

**Changed checks (old → new):** `boss-dock.spec.ts`, the champion test: the Storm Wizard and the Ninja → those two and the Goose.
**When `claude/champion-fx` merges:** its version of that test has `own = champion === "ninja"`. It must include `"goose"`, or his test fails.

**Run locally:** typecheck; `champions`, `champion-fx`, `lazy-art-paint` and `test-switches` unit tests; `boss-dock`, `boss-speech` and
`king-save-altered` on phone and desktop (30 passed, 3 skipped), then the Goose's and the Ninja's dock tests again on desktop with the
newest base and his effects. All his lines fit his bubble at all 8 key sizes. `@perf` with him on: a long battle and two boards pass, and
his effects' longest frame is 83 ms against the God King's 100.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtySyuetrSJEgTXjxD
