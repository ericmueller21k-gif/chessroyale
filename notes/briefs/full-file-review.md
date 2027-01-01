# Independent review: the full file (fair play)

Read `rules-common.md`, then `../pr-body-anticheat-full-file.md` and `docs/areas/fairplay.md`. Branch claude/anticheat-full-file at commit ed5519f0e88347eaa2159779e4d821c42efc56cb. It holds claude/fair-reviews (reviewed on its own): review only what stands on top, `git diff origin/main...ed5519f0e -- packages docs e2e` less `git diff origin/main...origin/claude/fair-reviews`, and leave main's own merged commits out. Full lane: a new table and fair play.
Review our own code: you look for mistakes and for anything that wrongs an honest player. Probes on branch review/anticheat-full-file (never for merging).

Look hardest at:
1. Nothing reads the file to decide: no level, case, pool, lock, prize, rank or pay can change because a file exists, is being built or is missing. Check every reader of `fairplay_files`, and that building one asks for no deep read.
2. Who gets one: two different reporters within 30 days, each within the report limits; two accounts on one device are one person. A friend group or one person with several accounts can't make one for somebody else more cheaply than that. Never a resident. Crowd watches never.
3. `REPORT_COUNTS` and the split SQL in fairplay.ts: every place that used the old rule gives the same answer as before (try it on random reports, old against new).
4. What is stored, for how long, and gone with the account; the download leaves it out and the privacy page is still true; no other player's name or id in it.
5. The page's words: each sentence true for a player with no games, one game, only crowd matches, or checks missing. A `trial` reading is never on the page or in the sum.
6. The 15-minute job: 3 a run, a player with very many games, an error in one file doesn't stop the others or the rest of the schedule, and what it costs in database reads.
Run the typecheck and the touched test files. Known: one comment above the schedule step in index.ts is out of date, and is fixed in a follow-up.
Report: SHIP, SHIP AFTER FIXES or DON'T SHIP, findings with file:line, a failing test and the smallest fix, to the director (session_01JuCWRvS8s1R844zXALBNfq) and the author (session_01JuCWRs3axvKCT5PbJUkcMH).
At 02:40Z (Jan 1) send what you have; at 02:57Z you're paused and resumed later.
