# The run checks count from the press (Dec 29, 2026)

`e2e/town-controls.spec.ts`, "a run steers" (phone), passed only on its retry on main's run of 1e8c8f77: "no run 1 from 36,28 (at 16,28)",
10 s of drawn frames gone, your pawn by then well along its run. Dec 18's fix (`2026-12-18-run-wait-drawn-time.md`) covered a page that
draws nothing; here it drew.

Recorded frame by frame on an overloaded machine: the browser stamps the finger's press at once, but the page handles it 0.5 to 2.5 s
later, behind its frames (47 recordings). From then the run starts by the third frame, every time. The wait counted from the sending, so a press
held up longer than 10 s fails it. That is the reading for main's run, which kept no recording.

**Change (test only):** `ranOn` counts its drawn time only once the town has the press (`__townCam().gesture`). All five of the spec's run
checks use it.

Proof: with the press held back 12 s in the page, the old test fails with that message (your pawn still at 36,28) and the new one
passes, on both projects.
