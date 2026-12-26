# Second read: the residents' host can check games with no resident playing (`claude/host-checks-only`)

Read only: change, push and post nothing. Its brief: `notes/briefs/host-checks-only.md`; its decision note is on the branch. `git diff origin/main...origin/claude/host-checks-only`.
It must change nothing while `RESIDENTS_PLAY` is "1". Look hardest at:
1. **The ban gate** (`ban-gate.ts`, `ban-cache.ts`): the kept answer now carries `resident`. Can any path keep an answer without it, and what then? Can a real player ever be refused or signed out as a resident,
   or a banned one let in? A resident banned; an account that changes; an answer kept from an older Worker version during a deploy.
2. **`residentGate`:** it now waits on the ban gate's read rather than its own. With the switch "1" and not paused it must read nothing. With the pause on: the same behavior as before (sessions not ended).
3. **The token:** with "0", every route it can reach, one by one. With "1", nothing new.
4. **The program** (`scripts/residents/run.ts`): "1" to "0" in the middle of games and checks, "0" to "1", the server not answering at the start, an old server that sends no `play` (the program may start before the deploy),
   a check job claimed by a program that then stops: is it handed out again?
5. **The health view:** a read that fails must not break it, and it must say nothing a stranger shouldn't read.
6. **The docs:** DEPLOY's Access steps are what Eric will follow on the day. Is each step right, in order, and does anything stop working between two steps?
Say "merge", "merge after these" or "don't merge", with each finding's file and line and how you know, and what you didn't check. By message to the director only. About 45 minutes.
A weakness that works on the live game today: by message only, neutral words.
