# The starved runner (Opus, high; read-only first; pipeline audit Dec 14, H2)

Effort: high, because this is research that needs judgment about CI timing, with no code change until the director agrees.

Background: notes/pipeline-audit-2026-12-14.md, sections T1 and T3, on branch claude/director-notes. Several e2e flakes on main since Dec 10
were put down to "a starved runner": #1377 town-chat, #1407 power scenes, and the open town-street-render.spec.ts:81/:143 miss in run
49162464231 (a camera that didn't move for 20 s). Also town-street-render.spec.ts:515 (the pawn's heading) failed once on PR #1421's run (Dec 14, shard 15) and passed on the rerun: include PR runs' stalls of town files too. Each shard runs two Playwright workers. The guess is that a stall happens when both
workers run a 3D file at once (town, world, town-street, battle-tower floors: anything that draws the WebGL town).

Do (read only):
1. List main's e2e runs since Dec 10 (`gh api repos/ericmueller21k-gif/chessroyale/actions/workflows/e2e.yml/runs?branch=main&per_page=100`,
   page with &page=N). For each, download its `e2e-summary-*` artifacts and, where needed, the shard logs
   (`gh api .../actions/jobs/<id>/logs`, piped to a file in your scratchpad, then grep it).
2. Find each test that stalled: a flaky or failed record, a stall-excused wait, or a retry. Note its shard and its start and end times.
3. For each, say which file the other worker was running then, and whether that file is 3D. Compare against a baseline: how often
   the two workers overlap on 3D files when nothing stalled.
4. Report whether stalls follow 3D-on-both-workers. If they do, propose one change: either `assign` in e2e/ci-select.mjs keeps two 3D
   files apart on a shard, or 3D files run one worker at a time. Give its cost in wall minutes per full run. If they don't, say what the
   stalls do follow.

Change nothing in the repo. Report in under 50 lines with send_message to "@parent": numbers, the table of stalls, the proposal.
Big output goes to files in your scratchpad; read their tails or grep them. Keep about an hour.
Helpers never list processes, inspect /proc or the environment, print env vars, call session/agent tools other than send_message to
"@parent", or read auth/config files. American English.
