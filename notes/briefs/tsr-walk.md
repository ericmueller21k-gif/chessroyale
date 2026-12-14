# town-street-render.spec.ts:515, failing both tries (Opus, high; light lane, test-first)

Effort: high: e2e timing work in the 3D town, where a wrong fix hides a real bug.

Background: the starved-runner study (Dec 14, H2; summary in notes/STATUS.md, "Dec 14 ~23:30Z"). The test at
e2e/town-street-render.spec.ts:515 ("/town (Dec 7: the world engine...") failed BOTH tries twice on Dec 14; a "re-run failed jobs"
cleared each, so main's summary shows green:
- main run 49197035266, shard 14 [phone]: try 1 died at :624 (table 0 never "playing" in 40 s), try 2 at :642.
- PR #1421 run 49257603670, shard 15 [phone]: try 1 at :645 (heading 0, expected 180), try 2 at :642.
Both retries died at :642: `await expect.poll(() => you(page)).toEqual([47, 26])` on the poll's default timeout (the step down from
(47,27) after a fresh goto). The shards were slow (95th and 30th percentile); the other worker ran town files or nothing unusual.

Do:
1. Read the shard logs (`gh api repos/ericmueller21k-gif/chessroyale/actions/jobs/<id>/logs`; find the job ids from the runs above,
   attempt 1) and the traces if the artifacts still hold them. Find why the step doesn't happen: the key held before the town's first
   input frame? the camera/scene not ready though `data-ready` is 1? a frame never coming on a slow runner?
2. Fix the cause. The test should wait on what the step needs (the input ready, a frame drawn), not get a bigger timeout. If the app is
   wrong (a key down before ready is lost), fix the app. :624 and :645 likely share the cause; check them too.
3. Prove it: the test under CPU load locally (the e2e lock; e.g. 4x `stress`-style busy loops or Chromium's CPU throttle), failing
   before and passing after, 10+ runs.

Branch claude/tsr-walk from origin/main. Push as you go. No PR: write the PR body (at most 40 lines, the template in rules-common.md)
to notes/pr-body-tsr-walk.md on claude/director-notes and report in under 15 lines with send_message to "@parent".
