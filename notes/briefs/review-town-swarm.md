# Brief: check the town frame-drop hunt's Top 3 (Dec 21)

Eric, Dec 21: ten Haiku helpers read the town and its custom 3D engine for frame drops, wrote everything in one shared file, and voted
a Top 3. "Have [Fable] review what it says, and we'll see if it's something worth fixing, if they actually found anything that's
dramatic." You are that reviewer. READ-ONLY on the code: no edits to the app, no PRs.

The file: branch `swarm/town-perf`, `swarm.md` (`git fetch origin swarm/town-perf && git show FETCH_HEAD:swarm.md`). Its `## Top 3`
section (at the end) names F4.3 (the statue quote re-wrapped every frame, close3d.ts), F10.1 (a shop room's floor laid every frame at
rest, ShopRoom.tsx) and F6.9 (the old renderer's name-tag pictures made on the 3D path on every arrival, Town.tsx). Runners-up: F2.2,
F4.2, F9.1.

For each of the Top 3 (and the runners-up if time allows):
1. Is it real? Read the code yourself; the helpers were often unsure and none measured.
2. If real, how big: measure it if you can do it in a few minutes (`npm run build -w packages/app`, then `npx wrangler dev --var
   TEST_SWITCHES:1 --port 8787 --enable-containers=false` and a Playwright script with CPU throttled 4x via CDP, reading frame times;
   `?report` and `scripts/town-stutter.mjs` exist), else estimate and say so.
3. Verdict: **worth fixing now** (a drop a player would feel on a phone), **cheap tidy-up** (real but small), or **not real**, and the
   fix in a few lines.
Also say in two lines whether the hunt as a whole found anything the town's earlier work missed (docs/areas/town-square.md, the town
entries in .claude/LESSONS.md).

Write your findings to notes/review-town-swarm.md on claude/director-notes (a separate worktree; commit and push only that file;
`git pull --no-rebase` first). Report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: each verdict in a line or
two. About 45 minutes. Never print env vars, list processes or read auth files. Stop any server you start. American English.
