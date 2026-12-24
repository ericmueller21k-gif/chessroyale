# Champions, the two-board match and trades load when needed

**What changed.** Every visitor's first download held all seven champions, the two-board match and the trade page. Each now loads when it's needed.
- Each champion is one file (`characters/champion-<id>.ts`). `champion-load.ts` asks for the one you wear as the account says who he is, and every battle's screens wait for him with their own code.
- If his file fails twice, or takes 10 s (`FRONT_DOOR.championWaitMs`), the God King stands in for that whole battle. The file is asked for again at the result. A two-board match's own Try again keeps the figure it opened with.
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
With his file held 4 s: two boards, the boss and tower tutorials, two dungeon fights and the shop only ever showed the right champion.

**Checks.**
- New: `champion-load.test.ts`; `first-load.test.ts` (nothing of a champion's on the first load); one test in `champion-shop.spec.ts` (a slow file, then a failed one). Each half fails without the wait.
- Changed: imports only, in 8 unit tests and 7 e2e files, as the champions now come from `champions-all.ts`. `champion-worn.test.ts` loads two champions. No assertion changed or removed.

**Lane.** Targeted. `main.tsx` changed, so every e2e spec runs. Locally: this test on both projects, `trades.spec.ts` on the phone, the champion, trade, sound and loading unit tests, typecheck.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRt3Ht6ZAuurJeH9ahP
