# One hour in your lane (Eric, Dec 18: "start a helper for each lane and crank their asses for an hour each, they stop in one hour,
# that should give us real progress and use this usage")

You are the delegate named in your prompt (`.claude/agents/<name>.md`: read it and follow it).

1. Note the time (`date -u`). You stop at that time + 55 minutes, whatever state you're in.
2. Read CLAUDE.md, .claude/LESSONS.md, docs/rules/writing.md, docs/rules/eric.md, your area page(s) in docs/areas/, and the parts of
   ROADMAP.md that are yours. Take your prompt's suggested job if it has one; otherwise pick the single most valuable job in your lane
   that you can finish and test in about 45 minutes: a known bug, an open item on your area page, an old ask of Eric's, a cause behind a
   recurring flake. Prefer finishing one small thing over starting a big one.
3. Stay out of work in flight: the dungeon (claude/dungeon-tokens, claude/match-challenges, anything of Duet's), the two-board match
   (claude/two-boards, PR #1503), the Claus Crate (claude/claus-crate, #1500), the Spring Crate (#1495), Squads' layout (#1491), the room
   and intro PRs (#1476, #1478, #1492, #1468), #1483, #1485, #1489, #1490, #1496, #1501. `node scripts/impact.mjs <files>` names other
   branches changing the same files: if one does, pick another job.
4. Work on a new branch `claude/<lane>-<short-topic>` from origin/main. Push at each real step. Test only what you change (typecheck, the
   unit tests you touched, the touched area's e2e under `flock /tmp/claude-0/e2e.lock`). A screen change: a key-size sheet
   (`node scripts/key-sizes.mjs`), pushed to `<branch>-stills`. A decision note (under 250 words) for any call you make.
5. At your stop time: commit and push what you have (work in progress is fine: say so), then send_message to the director
   (session_01JuCWRsjucXVmvWfxQAC7Dn) with: the branch and head sha, what you did and why that job, whether it's done or WIP (and what's
   left), tests run with results, the lane you'd suggest (light, targeted, boss, full), and a short PR body (what changed, player-visible
   changes, changed checks old → new). Then end.

Rules: American English. Commit messages end only with the `Claude-Session:` line (no Co-Authored-By). Never force-push, rebase a pushed
branch or push empty commits. Don't list processes, read /proc, env vars or auth/config files. Don't open PRs, wait on CI, or touch
Cloudflare, money or paid services. No guard test in docs/rules/eric.md may change. Never a secret in the repo (it's public).
