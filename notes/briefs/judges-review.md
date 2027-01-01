# Independent review: the judges' checks

Read `rules-common.md`, then `../pr-body-judges.md` and `../anticheat/judges.md`. Branch claude/anticheat-judges at 046e358bfc4f5097c33af34e83fa59c08696bf73 (`git diff origin/main...046e358bf`). Full lane: fair play and how moves are scored.
Review our own code: you look for mistakes and for anything that wrongs an honest device. Probes on branch review/anticheat-judges (never for merging). Anything that would show a way around the checks goes by message only.

Look hardest at:
1. An honest device never gets a strike or a note it wouldn't have got before: slow phones, a phone asleep, a lost line, a rejoin mid-round, a device that answers just after its window.
2. Scores stay right and come in time: the added search failing, late or over the 12 s limit; the engine server down; two devices in the lobby, one, none. No round waits longer than today's worst case.
3. Who is drawn: a quiet device passed over is drawn again once it answers; no lobby ends up with nobody to judge; small lobbies and raids.
4. The dispute with a silent third device: the engine server's verdict used once, never twice, and never after the round is scored.
5. What a save and restore of the lobby mid-check does to the new fields, and a lobby saved before this change.
6. Cost: the same number of requests to the engine server, and about 0.7 s more a check as claimed.
Run typecheck and the touched test files; CI does the rest. Report: SHIP, SHIP AFTER FIXES or DON'T SHIP, findings with file:line, a failing test and the smallest fix, to the director (session_01JuCWRvS8s1R844zXALBNfq) and the author (session_01JuCWRtWVkafY8ikhuYHd1q).
At 02:40Z (Jan 1) send what you have; at 02:57Z you're paused and resumed later.
