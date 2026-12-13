# Two power-scene flakes on main (Opus, high, targeted lane)

Main counts a test that passed only on its retry as red (CLAUDE.md). Two since Dec 13:

1. `e2e/bigboy.spec.ts:220` (main 5988759a, phone): `seen` had every stage but `piece` (`.bb-layer piece.bb-piece` never drawn).
   Lead (director's read, unproven): when the host's engines give no pick in time on a busy runner, `bounceResult` gets
   `picked = null`: no moves, and `bounceSpots` puts all three spots at random on the crowd's ranks 1-3. A spot on rank 3
   covers ranks 3-4; after 1. Nf3/Nc3-type openings, three spots such as a3, d3, g3 cover no piece, and the crash block (d4-e5)
   is empty too, so no flyer exists (`bounceFlyers`, packages/app/src/components/BigBoy.tsx:121). Confirm from the run's trace
   or by forcing `picked = null` with such a seed. Then decide the cause fix: a bounce should always knock something up
   (e.g. the free spots only where a crowd piece stands, kings excepted), which is game behavior: record the call in
   docs/decisions/. Also find out why the pick was null (engine timeout on the runner?) and whether a real player could hit it.
2. `e2e/pig.spec.ts:263` (main 0446b622): Wrangler's SHOWDOWN windup seen; the yank and DRAW! never seen. Find whether the
   same thing happens (the power fired with nothing to act on, or the moment cut short; #1396 ult-quiet is the merge both
   followed: check `dueStep`/`quietOf`/`ultEffect` in the runner).

Fix the causes, not the tests, unless the test asks for something the game rightly doesn't promise. Proof: the unit tests of
what you change, the two specs run 10x each locally under the e2e lock (`--repeat-each 10 --project phone`). Push, write
`notes/pr-body-ult-scene-flakes.md`, report with send_message. Don't edit guard tests listed in docs/rules/eric.md.
