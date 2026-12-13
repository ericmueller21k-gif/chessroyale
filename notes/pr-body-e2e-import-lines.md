# E2E checks read the game's boss lines, not copies

Branch `claude/e2e-import-lines` (head 844de034, from main f345b878). Lane: light, as the brief says. Test code only: no app code, no player-visible change.

## What changed

- `e2e/helpers.ts`: `anyOf(lines)` matches the whole text to one of the lines (`^(…)$`, as before), `inText(lines)` finds one of them inside the text (a contains check, as before), and `lineAlt` is the escaped alternation both use.
- 13 e2e specs now read the lists the game already exports (`characters/*-lines.ts`, `godKing.ts`, `boss-select.ts`, `power-tips.ts`, `town/shops/challenge.ts`, `town/shops/zebra-lines.ts`), not copies of the words. Nothing under `packages/` changed.
- `docs/decisions/2026-12-13-e2e-import-lines.md` (the decision note).
- Player-visible changes: none.

## Checks changed, old → new

The accepted words are the same as before in every row, except where the row says otherwise.

| Spec (test) | Check | Old | New |
|---|---|---|---|
| pig (SHOWDOWN!) | Wrangler's ready line in the bubble (contains) | 3 literals | `inText(PIG_LINES.ready)` |
| recluse (admin fight) | God King's intro, his usual intro, Mock, blocked, bullet, bulletPlus (contains) | 6 literal regexes | `inText` of `KING_VS_RECLUSE.intro`, `KING_LINES.intro`, `RECLUSE_LINES.mock`, `KING_VS_RECLUSE.blocked`, `RECLUSE_LINES.bullet`, `RECLUSE_LINES.bulletPlus` |
| recluse (bullet line) | the bullet line (contains) | dropped two alternatives the game never says ("thinking too much", "staring at the board") | the three bullet lines |
| recluse (out of hearts) | last-heart line (contains) | 3 literals | `inText(RECLUSE_LINES.slash.last)` |
| sawyer (split) | split line (contains) | 4 alternatives | `inText` of `SAWYER_LINES.split` plus the split's power-tip line from `TIPS`; the same four |
| sawyer (board saw) | ultimate (contains) | 4 literals | `inText(SAWYER_LINES.ultimate)` |
| sawyer (Saw Swap) | Saw Swap line (contains) | 4 literals | `inText(SAWYER_LINES.sawSwap)` |
| battle-tower (shared floor) | Sawyer's power words (membership) | local 4-item array | `SAWYER_LINES.power` |
| bigboy (snack) | snack line (contains) | 3 literals | `inText(BIGBOY_LINES.snack)` |
| bigboy (toy block) | power line (exact) | `^(…)$` literal | `anyOf(BIGBOY_LINES.power)` |
| birdie (power tip) | his tip line and the God King's answer | 2 string constants | read from `TIPS` (birdie, train) |
| boss-select (stage) | each boss's stage line (membership; Moo as plain text) | 7 local arrays | `SELECT_LINES`: clown, hollow, smudgy, moo (through `plainLine`), gardener, tiger, recluse |
| boss-challenge (Alfil) | Alfil's intro line kept out of chat (negative) | literal | `BOSS_INTROS.alfil.line` |
| boss-challenge (Alfil) | Alfil's goodbye (exact) | `^(…)$` literal | `anyOf(GOODBYE_LINES.alfil)` |
| boss-challenge (Babur) | Babur's intro line kept out of chat (negative) | literal | `BOSS_INTROS.tiger.line` |
| boss-challenge (Smudgy) | reveal chant (exact string) | `toBe("…")` | membership in `BOSS_INTROS.smudgy.chant` |
| boss-challenge (Grex) | one of his four calls (exact list) | literal list | `BOSS_INTROS.grex.lines` |
| boss-challenge (Ginger) | intro line (exact) | literal | `BOSS_INTROS.gingerbread.line` |
| boss-challenge (Big Boy) | intro line kept out of chat (negative) | literal | `BOSS_INTROS.bigboy.line` |
| boss-challenge (Timber) | intro line kept out of chat (negative) | literal | `BOSS_INTROS.timber.line` |
| boss-challenge (Boingo) | intro line (`toMatchObject`) | literal | `BOSS_INTROS.clown.line` |
| chandy (mate) | the opening's mate pair | 2 literals | `CHANDY_MATE_LINES[0]` (the first pair) |
| dash (Scramble Rush) | rush lines (contains) | 6 literal fragments | `inText` of `DASH_RUSH_LINES.close` and `.far`, whole lines now; the fragments still match |
| hidden-boss-room (his room) | the intro lines at 640 and 1640 ms (exact) | literals | `KING_VS_RECLUSE.intro[0]` and `[2]` |
| stranger (locked card) | floor pair, farewell line, farewell pair (exact) | 3 literal sets | `STRANGER_FLOOR_LINES[0]`, `STRANGER_FAREWELL_LINES[0][0]`, `STRANGER_FAREWELL_LINES[0]` |
| zebra-home (Rolling Dough) | Zebra's three lines (exact list) | local object | `ZEBRA_TALK.{draw,relax,challenge}.text` |

## Left alone, and why

- **Guard tests (eric.md), not touched:** `formats.spec.ts` (line 271, the Last Stand test, which holds the end-card width guard) and `hollow.spec.ts` (the taunt list, the forced and blackout checks; its "Hollow's dark, Boss alone", "Hollow's bulbs" and "Hollow online" tests are guards). Both still spell their lines, with the same words as the game. Changing them needs Eric's OK. Both files are back to main.
- **Lists in components, not imported:** `Hollow.tsx` (`HOLLOW_BULB_LINES`), `Boingo.tsx` (`FUNHOUSE_LINES`), `Grex.tsx` (`FIREPROOF_LINES`). Those are exported already, but e2e can't import a component: `Stranger.tsx` imports a `?url` `.webp` and Playwright's loader can't parse it. The fix is to move the three data lists into `.ts` modules with no words changed. That touches app files, so it needs a go-ahead. Affected: `boss-powers.spec.ts` (Funhouse, about line 505) and `grex.spec.ts` (Fireproof, about line 226), both unchanged.
- **`recluse.spec.ts` dock check (about line 560, `dockRepeat`):** "Mind and engine", "Phase 2!" and "Every board must be won" are not in the game any more, so the regex can't match. It asserts `dockRepeat: false`, so it passes trivially. Pointing it at live lines would make it a real check that may fail; that's a decision for the director.
- **`stranger.spec.ts` storm dock words (about line 151):** inline strings in `Stranger.tsx`, not a list.
- **`battle-tower.spec.ts` dice regex (about line 1983):** a page-wide scan over `dice-lines.ts` templates with `{piece}`.
- **Inputs echoed back and checked** (`sayKing` in battle-tower about line 1988, `sayBoss` in recluse about line 1013, boss-bubble-header about line 23, dash about line 193): identity checks, not copies of a list, so a new line can't break them.
- **`smudgy.spec.ts` `LONG` (about line 481):** game lines used as inputs to a layout test. Left.
- **`boss-side.spec.ts` (about line 431):** test-only sample text, not a game line.
- **UI text or code templates, not lines:** `pig.spec.ts` (duel note), `ginger.spec.ts` (banner), `grex.spec.ts` (Charred template).

## Guards and removed checks

- Guard tests touched: none. The two guard files were reverted to main (see above).
- Not guards, changed: `hidden-boss-room.spec.ts` (eric.md: "not guards since Eric, Nov 14"). Its changed line is in a test that eric.md doesn't name.
- Removed checks: only the two dead bullet alternatives in recluse (above). Every other row keeps its accepted words.

## Tests run

- `npm run typecheck`: passes on the final commit.
- Changed tests, run locally under the shared lane (`notes/tools/e2e-quick.sh` on director-notes, prebuilt app, phone unless noted). Results: 28 passed on phone, 1 passed on desktop, 0 failed. The phone run's skip was the desktop-only test, which then passed on desktop.
  - Phone: boss-select stage (line 39); Wrangler SHOWDOWN (pig 264); Big Boy snack (32); Sawyer split (64), board saw (143), Saw Swap (514); Chandy mate (347); Zebra Challenge (302); Alfil (111); Recluse out of hearts (1170); Recluse admin fight (92); Hidden Boss room (136); Grex (793), Ginger (880), Hollow intro (341), Timber (1197), Boingo (1310), Big Boy (982), Babur (280) intros in boss-challenge; Scramble Rush (dash 290, three cases); Stranger locked card (272); Birdie tip (486); Battle Tower shared floor (923).
  - Desktop: Hollow online (462).
  - Ran with edits since reverted: Hollow dark alone (77), Hollow taunts (195), Last Stand (formats 236). Those files are back to main, so those results don't cover the reverted state.
- Not run locally: the other tests in the changed spec files. The lane caps a run at 15 tests and 10 minutes, so CI should run the changed specs.
- Environment: the pinned Playwright's headless shell isn't installed here, so the run used a wrapper around `/opt/pw-browsers/chromium-1243`. Repo config unchanged.

## CI

`e2e/ci-select.mjs files` picks 23 specs for this diff: the 13 changed specs, plus the specs that use `e2e/helpers.ts`. Not a required check yet.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
