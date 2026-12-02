# e2e: town-chat.spec.ts:1075 fails on its own assertions. Opus, high. About 1 h

From #1158's helper: after the browsers run at nice +10 (the server-starvation fix), `e2e/town-chat.spec.ts:1075` still failed 3 of 6
times on the batch runners, at its own assertions (not a timeout). Find the cause and fix it at the cause (the rule: a flake is fixed at
its cause, never by widening a timeout or a retry). Read CLAUDE.md, `.claude/LESSONS.md`, `docs/areas/chat.md` (or the town chat's area
page) and the spec. Reproduce it first: run it repeated (`--repeat-each`) under the shared lock locally, and if it won't fail here, on
GitHub's runners via batch.yml (`docs/areas/ops.md`, "Batch jobs"; Actions is partly down today, retry dispatches). If the bug is in the
game (not the test), fix the game and say what a player would have seen. Branch `claude/flake-town-chat` from main. Push at each real
step; `notes/pr-body.md` (targeted lane; the cause; checks changed old → new); four-line report. Don't open a PR or wait on CI.
Commits end only with `Claude-Session: <your session URL>`. American English.
