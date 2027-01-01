# Independent review: the quick moves' second price (fair play, logged only)

Read `rules-common.md`, then `../pr-body-quick-prices.md` and `docs/areas/fairplay.md`. Branch claude/anticheat-beyond-moves at commit 3eb8e2d3c7547878764782448d3c1f904d7c9277: `git diff origin/main...3eb8e2d3c`. Full lane: fair play, and the residents' program on our host.
Review our own code: you look for mistakes and for anything that wrongs an honest player. Probes on branch review/quick-prices (never for merging). The scripts under `packages/sim/scripts/` need only a look that nothing in the game imports them and that they hold no player's name.

Look hardest at:
1. **Nothing waits for it and nothing breaks without it.** A side without `q`, with a wrong, huge, missing or half `q`, or from the old program, counts as priced exactly as before. The server takes nothing from the message that a player's device could send.
2. `quickSide` in `scripts/residents/human.ts`: can it ever outlive its limit, close a Maia that another side is using, leave one running, or change the prices of this side or the next?
3. **Logged only:** no level, case, pool, lock, prize, rank or pay reads `q` or `duelQuick`. Check every reader of the stored side.
4. Which moves count as quick: the server's clock, the last minute, increments, premoves, recaptures, the first 4 moves a side, and a move after a reload.
5. What is stored, for how long, and gone with the account; the privacy page is still true. The stored row's size.
6. The settings and the decision note say what the code does.
Run the typecheck and the touched test files only.
Report: SHIP, SHIP AFTER FIXES or DON'T SHIP, findings with file:line, a failing test and the smallest fix, to the director (session_01JuCWRvS8s1R844zXALBNfq) and the author (session_01JuCWRskuu3ciAzxikPrFUv).
At 02:38Z (Jan 1) send what you have; at 02:57Z you're paused and resumed later.
