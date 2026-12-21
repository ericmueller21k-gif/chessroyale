# Brief: close calls still get their re-check when the engine server can't (Dec 21)

Full lane (`full-e2e`, an independent review after): it decides who's cut. Branch `claude/host-recheck` from main. Read rules-common.md, wave-dec21.md (rules 4 to 8),
docs/areas/engine.md, reports/engine-budget-plan.md, and on claude/director-notes STATUS.md's Dec 18 entries (grep "step 1b", "re-check").

The problem, from the queue check: when the engine server is out of budget or silent, close calls get no re-check, and top-quarter players are cut 4.6 times as
often. Verify that on main first, with the report's own method. Eric's order (CLAUDE.md, "Computing priorities"): fair scoring first, players' devices
wherever they can do the job, our server when truly needed.

Build the plan's step 1b: the re-check falls back to connected devices, computers before phones, checked against each other, never one player's device
alone deciding his own cut or a rival's. A silent server must not hold a round past its time. Keep the server's path as it is when it answers.
Prove with tests of each path (server up, over budget, silent, too few devices, a device that lies), and one sim run at one setting: the top quarter's
cut rate before and after. No raised caps, no new cost. PR body to notes/pr-body-host-recheck.md. About 2 hours.
