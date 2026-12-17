# Delta review: PR #1444 fix round (Opus, xhigh; full lane; read-only; about 30 minutes)

Branch `claude/scoresheets-quest`: review ONLY `git diff e76121c9..660b469a` (the fix round on top of what the first review saw). The first
review's findings and the director's calls: `notes/briefs/scoresheets-quest-review-fixes.md` on `claude/director-notes`. Check:
- each finding is really fixed (the quests card fits with 4 rows at every key size; the 'once' row hidden while scoresheets are off and still
  paid correctly once switched on; the test switch refuses once a Forge Crate exists; the ledger guard; the nits);
- nothing new broke: the `@container qo-back` steps (does `container-type: size` on `.qo-back` change its own sizing or anything inside it,
  e.g. a child sized by percent or the card's centering?), `rollItemColor` giving exactly the same draws as before for crates (a changed
  draw order would change what a seeded or retried crate open lands on), the hidden row's counting.
Accepted (don't re-argue): five rows still scroll on phones; two pop-ups in that visit; the throwaway-account Forge.
Report with send_message to "@parent": "can merge" or findings with file:line and the smallest fix. Push nothing. Helpers never list
processes, inspect /proc or the environment, print env vars, call session/agent tools beyond the report, or read auth/config files.
American English.
