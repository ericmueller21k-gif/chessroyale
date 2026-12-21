# Champions, part 1: another figure can stand in the God King's place

Branch `claude/champions`. Lane: targeted. Note: `docs/decisions/2026-12-21-champions.md`. The Storm Wizard is the first champion. He keeps
the God King's name, lines and sounds. Only testers can pick him: Settings, Testing, "Champion", or `?champion=storm-wizard`.

**With the God King on, nothing changes.** `champions.test.ts` draws every frame of his 14 animations through the new path, in both colors,
and compares times, cues and pixels with hashes taken from main. Nobody but a tester can have another champion on.

**A champion can't break a battle.** One that throws as he's drawn, drawn ahead or sounded gives way to the God King for the page (tested
for drawing and drawing ahead; the sound path falls back too, with no test of its own yet, as the wizard has no sounds of his own).

**Adding one:** a drawing file, a row in `CHAMPIONS` and a row in `CHAMPION_VOICES`. The recipe is on `docs/areas/god-king.md`. The test holds
each to the King's animations, lengths, cue times and reach, sounds within 10% and lines within 25%.

**Where he appears** (sheets at every key size on `stills/champions`, `stills/sheet-*.png`; each cell checked by eye):
- Boss Battle, alone: `battle`, `strike` (and the King's own, `king-strike-compare`: his sword covers a phone's clock the same way)
- Last Stand: `last-stand-banner`, `last-stand-blows`, `last-stand-fallen`
- Holiday Dungeon: `dungeon-santa`; its two-board rounds: `two-boards`
- Battle Tower: `tower-floor`. Hidden Boss, phase 2 (greyed, as the King is): `hidden-boss-phase-2`. The setting: `settings`
- No sheet of their own: online raids, parties and the Crowd's boss final (the same dock and reveal), and the King effect preview in the
  shop and locker (a new account owns none, so it doesn't show)

**What a player sees change:** nothing. The names in the dock, banners and labels now come from the champion, "God King" for everyone.

**Changed checks (old → new):** none. Added: `champions.test.ts`, and one test in `e2e/boss-dock.spec.ts` (the wizard at the King's exact
place and size, his strike, no page error).

**Run locally:** typecheck; the touched unit tests; e2e `boss-dock`, `boss-speech`, `king-save-altered` on phone and desktop; the long boss
battle and two-board `@perf` specs, once each, with the God King on (95th percentile frame 17 ms). CI runs the rest.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtPECLAyQwqhuvAEn1
