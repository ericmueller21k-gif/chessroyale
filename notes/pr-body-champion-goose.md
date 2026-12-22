# Champions: the Goose, Reina, the Storm Wizard, the Ninja's effects, silly subtitles and the opening

**This PR holds five others too:** #1621 (the Ninja's effects), #1631 (the Storm Wizard), #1634 (Reina), #1627 (a silly champion's plain
words) and #1615 (opening a champion). Each one's own page says what it does. **Built on** main at 35afa888. Lane: targeted.

**The Goose** (`docs/decisions/2026-12-21-champion-goose.md`): a silly champion (Eric, Dec 21), a goose with a long neck, a pilot cap and
goggles, who only quacks. 14 animations in the God King's times, 16 quacks made in code, 165 quack lines, twelve chromas. Play move is a honk
that rolls out to the square in rings, Strike is three pecks with feathers flying, and with no charges left he turns his beak away.
A line that teaches has the God King's words under his quack (#1627).

**What a player sees change:** the Goose and Reina in the shop's Champions tab, with their previews and odds (buying is still closed). On a
tablet on its side, the God King's bolt, slashes and numbers land on their square; they were two squares low (#1621). Only testers can fight
with a champion or play the opening: Settings, Testing, or `?champion=goose`, `?champion-open=goose:opal`.

**Changed checks (old → new)**
- `boss-dock.spec.ts`, the champion test: the Storm Wizard and the Ninja → and Reina and the Goose. The Storm Wizard's banner "God King" →
  "Storm Wizard". New in it: whose effects are drawn, and with no charges left the God King's shake or the champion's own `cant` (#1621, #1631).
- `tower-party.spec.ts`, the admin and two bots: the God King → a silly champion, his subtitles measured there (#1627); phone → desktop too.
- Only added to: `hidden-boss-room.spec.ts`, the subtitles measured there (#1627); `champions.test.ts`, beside the board no frame passes column
  101 (#1634); `champion-tab.spec.ts`, "Preview Reina", without "the" (#1634). No check was removed. (#1621's unit tests are on main already.)
- `events.spec.ts`: three `INSERT` → `INSERT OR REPLACE`; one failed on CI, its random id taken. `champion-open.spec.ts`: his feet's middle within 2 of his pixels of the base's.
- New files: `silly-fit.spec.ts`, `silly-champions.test.ts` (#1627), `champion-open.spec.ts`, `champion-open.test.ts` (#1615). New tests: the
  sideways tablet in `boss-dock.spec.ts`, the effects in `perf.spec.ts` (#1621), the opening in `perf.spec.ts` (#1615).

**Fixed after the first CI run:** `silly-fit` measures phones in the phone project and computer windows in the desktop one, each checked for its
mouse. A quack's bubble could cover 1.5 px more of a button than it may; its size is now exact. A champion opened stands on the pedestal's middle.

**Run locally:** on the final code, typecheck, `champion-open` and the champion and speech unit tests; before the last merge of main, `silly-fit`,
`events`, `tower-party` and `hidden-boss-room` (their silly checks), phone and desktop. The full unit suite was too slow to finish here: `check`
covers it. `@perf` ran before the merges only: the Goose's effects' longest frame is 50 ms, the God King's 67.

**Stills:** `stills/champion-goose`, every key size, each cell checked by eye; clips, GIFs, sounds, chromas and lines. No sheet: online raids,
parties, the Crowd's boss final. **For Eric to judge:** the Goose's sounds (nobody has listened to them) and his red scarf.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtySyuetrSJEgTXjxD
