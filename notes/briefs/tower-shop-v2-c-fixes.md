# Fix round: PR #1319, tower shop v2 phase C

Model Opus, effort **xhigh** (the runner's best-move count, tickets, fair play). Branch `claude/tower-shop-v2-c`, head 494bd180. The
review: `notes/review-tower-shop-v2-c.md` on `claude/director-notes`. Read it in full first. `node scripts/impact.mjs` on the files you
plan to change, `--diff` before pushing. Time box about an hour.

## The director's calls (each at its cause, each with a test that fails without its fix)
- **m1:** do the review's fix: candidates where the count is now, applied after the board loop, skipping the boards in `crossed`. Test as
  the review says (a Folio floor whose Revision crosses out a best move: no ticket).
- **m2:** on a turn where anyone's move was helped by a Crystal Ball, no best move counts for anyone. Test: Ann uses the ball and Bo plays
  the same move: neither earns one.
- **m3:** add `picked` to `UseNow`; once your pick is in, the Crystal Ball row greys "Your move is in.". Unit case in
  `tower-item.test.ts`; one still at one phone and one computer size (stills to `notes/assets/tower-shop-v2/` on director-notes).
- **m4:** the result line names the floor's tickets: "2 of the 7 you won came from best moves." / "1 of the 7 you won came from a best
  move.". Update its unit check, and the result sheet if the line's length changes it (check the 360 x 640 cell).
- **Nits:** fix the area page's doubled heading and lost indent; `boss-guard.ts:39`'s comment; one clause in `lobby.ts:5230`'s comment
  naming the Crystal Ball's helped picks; the Handbook line as the review suggests; a short line when a solo ask answers no or fails
  (e.g. "The Crystal Ball can't be used now.") so the tap never does nothing. In the decision note (250 words or fewer): the review page's
  row is enough for helps (no reason-line change), and solo's best-move count is the device's word like the solo win itself, capped at 3.
  Leave the `tower.ts:834` retry nit.

## Rules
No guard test of Eric's rules may change. Tests that draw from a random counter deal slot items only. Commits end only with
`Claude-Session: <your session URL>`, no Co-Authored-By. Push at each real step. When done, write `notes/fixes-1319.md` ON THE PR BRANCH
(each finding and its fix, new tests, changed checks old → new), push, and stop.
