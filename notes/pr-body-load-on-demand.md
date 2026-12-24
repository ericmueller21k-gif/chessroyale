# Champions, the two-board match and trades load when needed

**What changed.** Every visitor's first download held all seven champions, the two-board match and the trade page. Each now loads when it's needed.
- Each champion is one file (`characters/champion-<id>.ts`). `champion-load.ts` asks for the one you wear as the account says who he is. Only a boss battle waits for him: a 1 v 1, Squads, spectating and the 50 v 50 never do.
- If his file fails twice, or takes 10 s (`FRONT_DOOR.championWaitMs`; 3 s, `championWaitOnlineMs`, once an online battle's clock runs), the God King stands in. The figure and colors a battle opens with stay until its result, whatever comes meanwhile, and the file is asked for again then. A two-board match's own Try again keeps the figure too.
- A failed file is asked for again by another address (`afresh`, now shared with the languages' words): Safari and older Chromium never ask the server for the same one again.
- The device remembers who you wear, so a reload into a battle asks for him before the account answers.
- `trade.css` loses five declarations that `styles.css` always overrode, so the trade page looks the same whichever file loads first.
- Santa's match keeps its 2 kB in the main file.

| | Before | After |
|---|---|---|
| Main file | 2,513 kB | 2,202 kB |
| Main file, gzip | 878 kB | 760 kB |
| Home's first visit, everything until 3 s after PLAY shows | 1,258 to 1,260 kB | 1,141 kB |
| Time to home (4x slower phone, 1.6 Mbps), three runs | 7.57, 7.66, 7.52 s | 7.16, 7.03, 6.88 s |

**Player-visible changes.** Home shows about half a second sooner on a slow phone. On a slow connection the locker's Champions tab shows its loading view for a moment. No new text.

**Looked at.** Before and after at 440x786, 375x600 and 1886x959: home, shop, locker, trades and a battle's first frame. Every box and style is the same but for live games, random colors and animation frames. Stills: branch `stills/load-on-demand`.
With his file held 4 s, only the right champion ever showed: two boards, the boss and tower tutorials, dungeon fights (one through the street's gate), a boss from the town, an online raid and the shop.
A reload into an online raid, until the board shows: 2.3 s on main and here, 4.7 s with the file held 4 s, 5.2 s if it never answers. Meanwhile the waiting page shows, and the raid's clock runs.

**Checks.**
- New: `champion-load.test.ts` (with a file that never answers, a 1 v 1's screen and search go on at once); `first-load.test.ts` (nothing of a champion's on the first load); one test in `champion-shop.spec.ts` (a slow file, then a failed one). Each half fails without the wait, and the second without `afresh`.
- New, in `trades.spec.ts`'s trade through the screens: the profile's Trade button is as wide as its row before the trade page has loaded. Fails without its two rules in `styles.css`.
- Changed: imports only, in 8 unit tests and 7 e2e files, as the champions now come from `champions-all.ts`. `champion-worn.test.ts` loads two champions. No assertion changed or removed.

**Lane.** Targeted. `main.tsx` changed, so every e2e spec runs. Locally: this test and two of `tutorial-boss.spec.ts` on both projects, `trades.spec.ts` and two of `back-into-match.spec.ts` on the phone, the champion, trade, sound and loading unit tests, typecheck.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRt3Ht6ZAuurJeH9ahP
