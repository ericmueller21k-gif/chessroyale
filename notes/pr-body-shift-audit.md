Title: Nothing shifts as a game goes on: the audit, the containers map, five small fixes

Eric (Dec 4): containers "should not be moving just because the game progresses". Every match screen and the front door, played a few
moves on at all 8 key sizes, each box sampled every 100 ms (a throwaway sweep, not in the PR). The map and the findings:
`docs/areas/screen-containers.md` (linked from docs/areas/README.md). Decision: `docs/decisions/2026-12-11-shift-audit.md`.

**What players see change**
- 1 v 1 on a phone: the status line and Offer a draw (greyed until play) keep their room from the vote through the Timer, so the
  chat no longer jumps 46 px (`Duel.tsx`, `.dv-draw-slot`). Same as a computer's panel already did.
- Queue: the count keeps its total's digits of room, so "/ 100" no longer slides as seats fill (`Queue.tsx`, `.fd-count-n`).
- 50 v 50 standings: a finished player's ✓ now sits after the name, so names stop jumping 15 px right (CSS `order`).
- Squads: the board's number sits at the status row's left edge, the words centered, so it stays put (it moved up to 89 px).
- 50 v 50 phone scoreboard header: the fold arrow at the right end; Chat's unread count no longer pushes it 20 px.

**Open findings for their own briefs** (stills on `stills/shift-audit`)
1. Squads at 900–1099 px: the panel swaps rules line / duty card each half and the squads strip under it jumps 94 px (still 1).
2. 50 v 50, all sizes: the other team's clock pill over the board grows 32 px leftward when its seconds show.
3. 1 v 1 computer and tablet across: the "Your move" chip changes width (88–172 px) and the name box with it (still 3).
4. Squads computer left column: each squad's clock widens 11 px with its drain arrows.
5. Small: the boss dock's status line grows 3 px; a tower boss's prop room moves 5 px at 360 px.

**Changed checks (old → new); none removed, no guard test of docs/rules/eric.md touched**
- `squads-play.spec.ts` "the clock line never moves": both squads' clock-line edges within 1 px → those and the board number's edges.
- `ranked-1v1.spec.ts` "resigning, then a flag": new: the phone footer and chat keep their box (1 px) from the vote into play.
- `front-door.spec.ts` "the queue": new: "/ 100" at the same x (1 px) at count 1 and at 100.
- The ✓ and the fold arrow have no focused check (the live round passes too fast under the test pace; the sweep shows both fixed).

**Tests**: typecheck clean; locally (phone) the three changed tests pass. Sweep before/after: 35 + 47 runs (the after-pass's tower
at 900 × 700 missed its clerk, a sweep-driver issue). Lane: light to targeted (CSS plus small markup in Duel.tsx and Queue.tsx):
targeted suggested.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuyqaTn5VruaCdKhRi
