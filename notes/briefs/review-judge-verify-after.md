# Independent review: PR #1249, the judges' audits verify after (Dec 4)

Fresh, read-only reviewer. Opus, effort xhigh. This is the full lane: fair play, stored data (a new D1 table), the residents' host and
the engine. Review branch `claude/judge-verify-after` (head 500d6a53) against main. Its CI is green (1,326 passed, 0 flaky).

Read first: CLAUDE.md; `.claude/LESSONS.md`; `docs/areas/engine.md` and `docs/areas/fairplay.md`; the brief
`notes/briefs/judge-audits-verify-after.md`; the design `notes/design-judge-verify-after.md` (on `claude/director-notes`); the PR body
`notes/pr-body-judge-verify-after.md`.

Look hard at:
1. **Correctness of the switch:** only audits drawn, refused for the budget, or owed from a rest go to the queue. Rests, the
   container's 400 and disputes with no verdict still fail closed. A job settles on the devices' numbers exactly as an unaudited one
   would. No path pays a pair as solo, benches anyone or marks them unaudited because the budget ran out.
2. **The queue and replay:** the rows, the 24 h drop, the refused late answer, a deleted account taken out, the strike accounting
   (both judges for an audit, only the answering account for a lone answer), and idempotency if the host answers twice.
3. **The residents' host:** the Stockfish download (pinned SHA-256), running `engine/server.mjs` at low priority, and that the host can't
   be made to strike someone with numbers it didn't compute (auth on the route, who can post an answer).
4. **The D1 migration and the account data:** the new table in account export and delete, the pinned columns test, and privacy.
5. **The three open calls** in the design's section 8. Give your recommendation on each.
6. **The 50-point line (`ENGINE_SERVER.soloBlame`).** Measured against the real engine server, an honest phone came out 50.3 points
   off on 1 of 300 jobs, so live audits already strike honest pairs about 1 time in 300. The old 47.5 figure was measured against a WASM
   stand-in. Recommend a number and give the reasoning: what a cheater gains in the 50-60 band, against false strikes on honest
   players. "Never compromise the game" cuts both ways.

Testing budget: typecheck, plus the server and core unit tests. Run the parity script once if it's cheap. No e2e, no sims.

Write the verdict to `notes/review-judge-verify-after.md` on `claude/director-notes` (`git pull --rebase` before pushing): "merge" or
"fix first", with numbered findings (V1, V2, …), each with its file:line, a concrete failing scenario and its severity. Commits end with
only `Claude-Session:`. Report the verdict in your final message.
