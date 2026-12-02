# Flake: zebra-home.spec.ts:285, the boss's music never starts (main, Dec 2). Opus, high. About 45 minutes

Main's run 46910634196 on 2e4c6caa (job 143565239706, phone) turned red: `e2e/zebra-home.spec.ts:285` passed only on its retry. At line 382
the music log (`window.__soundLog`, "music:" entries other than level/load/town) stayed `[]` for the whole 5 s, expected
`["music:splash:zebra", "music:carry:zebra"]`, while the battle was already on screen. A boss's theme loads as you challenge him since
e000f466 (Nov 29); d6c5435b fixed an earlier red here (splash decoded after the battle started, logged as carried). The live-window
helper found no dropped-connection stall near this failure; treat it as its own cause. Download the run's trace (the shard's e2e-report
artifact) and read what the music code did: was the theme fetched, decoded, started, and why neither splash nor carry was logged (a race
between the challenge, the splash and the battle; a decode error swallowed; the theme fetch never issued). Reproduce with CPU throttling
and `--repeat-each` under `flock /tmp/e2e.lock`, or on GitHub's runners (batch.yml takes a script path). Fix the cause in the app if a
player could hit it (a boss with no music is a real bug: story in docs/history/lessons.md, rule in .claude/LESSONS.md), else in the test;
never a longer timeout. Branch `claude/flake-zebra-music` from main. Push `notes/pr-body.md` (found, fix, proof N of N before/after, checks
changed old → new); four-line report. Don't open a PR or wait on CI. Commits end only with `Claude-Session: <your session URL>`.
