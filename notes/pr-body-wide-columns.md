# Boss battles: the board never shrinks as a computer's window widens

A boss battle's three columns now start where they leave the board as big as two columns do, so the board never shrinks as the window widens (finding 24). What changes at 1280 px wide:

| Board, px | 1280 x 720 | 1280 x 800 |
|---|---|---|
| Raid with bots | 504 to 536, now two columns | 504 to 536, now two columns |
| Online raid | 504, unchanged | 504 to 528, now two columns |
| Tower party | 504, unchanged | 504, unchanged |
| Boss alone, tower floor, Hidden Boss | unchanged | unchanged |

- **From 1100 px up to the switch:** two columns stay, with the board's 1099 px size. At 1100 x 800 an online raid goes from 320 to 528 px and Boss alone from 424 to 600, and the raid's chat is back.
- **The switch:** 1312 px wide for a raid and 1276 for Boss alone, sooner in a short window, but never before an online raid's or tower party's chat has two whole lines. One flat width would shrink boards: 1320 takes an online raid at 1280 x 680 from 504 to 408.
- **The raid's boss** keeps today's 96 x 120 px from 1100 px up. The boss, the board and the side column are one block, centered in the room right of the menu. All 22 boss figures were played in a raid with bots at 11 window sizes: the widest frame of each is at least 8 px clear of the side menu. The side menu shows icons only until the three columns, in every boss battle.
- **Sideways moves:** from 1099 to 1100 px wide a raid's board moves right by 84 px with bots and 81 to 93 px online, as the boss doubles in size (on main: 300 px, at 1100 x 800 with bots). At the switch to three columns it moves 132 px with bots at 800 tall. Boss alone moves 14 px there. Under 1100 px everything stays where main has it.
- **How:** `wide-columns.ts` decides from the window's size and the kind of match. The CSS (`data-wide`) and the code (`useWide()`) read that answer.
- **Same as before:** at all eight key sizes, 1536 x 730 and 1024 to 1099 px, in 14 modes, old and new CSS were swapped on one frozen page. No element's box or style differed. The last round was measured again in raids at 900 to 1920 px wide, 700 to 1080 tall: with bots every box matches main, and online only the boss bar's height differs, by the boss met.

**For Eric to know**
- Don Dough's oven timers were missing on main in a raid under 1100 px (played at 900 x 700 with dough on the board). They now show in his bar, and at his feet from 1100 px. Two at once clear the status text.
- The 50 v 50 has the same drop and is left alone: 624 px at 1099 x 800, 320 at 1100, 504 at 1280. Eric approved its frame on Nov 26.
- An online raid with chat turned off keeps the same columns, so in a short window its board can still step down at the switch. It is never smaller than today. In a window about 600 to 670 px tall, an online raid keeps two columns a little longer for its chat (up to 1177 px at 600 tall), so its board there can be up to about 66 px smaller than today. Under 1100 px in such a window the menu's labels are now icons.

**Needs Eric's OK before it merges:** his column rule (Nov 25, `docs/rules/eric.md`: every computer game screen's columns share the board's top and bottom line, with equal gaps). Between 1100 px and the switch every boss battle leaves that frame (Boss alone, Last Stand, the Hidden Boss, tower floors and parties too). A raid: no scoreboard on the left, unequal gaps, and online the scoreboard and chat sit under the board. The rule's guard test is unchanged: it measures 1536 x 730 and 1920 x 960 only. Checks were added to `battle-tower.spec.ts` and `boss-side.spec.ts`; `desktop-board.spec.ts` is below.

**Changed checks, old to new**
- `profile.spec.ts`, an online raid at 1280 x 800: tap a name in the column beside the board to tap the scoreboard under the board, then the name in the full-size leaderboard (two taps, as under 1100 px already), on your move. The old tap is kept at 1366 x 768.
- `desktop-board.spec.ts`, a raid at 1280 x 800: board 504 to 536; moves 28 px off the board to 11 to 16.5; the moves' foot 12 px over the God King's frame is no longer checked there. New: whether the scoreboard column shows.
- `board-layout.spec.ts`, a raid at 1280 x 800: board x 458, 504 px to x 311, 536 px; scoreboard on the left to under the moves; the moves' gap and height as at 1024 x 768. Two unused rows of `MAIN_TOWER` removed. `tiger-wired.test.ts`: the pump's `--bd-h` text now has the `--bd-most` cap; the share it checks is the same.
- **New:** `boardNeverShrinks` walks 1024 to 1400 px at two heights, light and dark, in seven boss battles: the board never shrinks, the boss never does from 1099 px or stands over the menu, nothing passes the window's edge, the menu has no labels beside two columns, the God King's longest words stay off the scoreboard under the moves (a raid with bots) and the chat has room for two lines. `boss-side.spec.ts` checks the widest bosses in a raid. Also `wide-columns.test.ts`.

**Tested here:** typecheck, the app's 4,714 unit tests, the changed tests, and on desktop boss-bar, live-window, match-menu, side-same-size, tiger and zebra. CI is green on 93dbc87a6. Targeted lane. Stills: branch `stills/wide-columns`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu1mP4hBkRDvWzp3w6
