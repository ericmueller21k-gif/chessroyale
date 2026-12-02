# Review: #1157, an anchored 1 v 1 game read for a review at the top of the rating. Read-only. Opus, xhigh. About 50 minutes

Full lane: fair play. `claude/anticheat-anchor-review` (body: `gh api repos/ericmueller21k-gif/chessroyale/pulls/1157 --jq .body`; decision
`docs/decisions/2026-12-02-anticheat-anchored-review.md`). It comes from Fable's whole look (review/fable-anticheat-whole, point 5 with 1.2).
Look hardest at: honest improvers (the sim's held-out improvers go 244 -> 590 per 1,000 reviewed; real improvers read unanchored were 0 of
51 and 0 of 103: does the evidence really carry over to this read, and what in our own game could make a real climber look like the sim's?);
the second pricing (`T`, `Thi`, `ht`, `dht`, `topPrices`): devices, the deep check and residents asking and answering it, missing or late
top prices (the level holds while they wait: can it hold forever? can a player stall it?), the device numbers' trust; the 2nd/3rd check's
review and the past-range runs at the top; cost (a second Maia pricing per anchored side); the pool sim's honest 28.6 per 1,000 at the
shipped bars (sim people) and `lockTimes` 2. Revert-probe the main guards. Typecheck and the touched tests; any sim on Actions via batch.yml.
≤ one page `review.md` on orphan branch `review/anticheat-anchored-review` (must / should / nits, file:line, a failing case each).
Commits end only with `Claude-Session: <your session URL>`. American English.
