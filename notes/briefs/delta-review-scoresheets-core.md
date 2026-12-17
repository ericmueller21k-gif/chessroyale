# Delta re-review: PR #1441, Scoresheets part 1, the review's fixes (Opus, xhigh; full lane; read-only)

Branch `claude/scoresheets-core`: the first review ran on fb29308d; the fixes are up to b9cce57a. Review ONLY `git diff fb29308d b9cce57a`
and what it touches, about 30-45 minutes. The findings and the fixes made:
- M1 Squads credited a seat-bot's moves to the idle person -> `squadsEtchPeople(rec, was)` in resolve(): only people, never a seat a bot
  played that half.
- M2 deleteItems scanned etchings -> `item_id IN (SELECT value FROM json_each(?))` on both statements.
- L1 the lobby key carried `etch` for everyone -> its own "etch" key, written only when `etchV` moves, out of "lobby" and shape(), read
  back in the constructor, checked in unchanged().
- L2 placeForge's `same` let a repeated name through -> no repeats.
- L3 (director's call) any change into "banned" voids the counts in the same batch, evasion bans too.
- Nits: comments, unused lines, duelCounts above the retry loop.
Check each fix is right and complete, and that none opens a new hole: above all the "etch" key's restart and hibernation (lost or doubled
counts after a Durable Object restart, a round written to "etch" but not "lobby" or the reverse), the ban batches (can the void run
without the ban, or twice?), and Squads' halves (a person who comes back after a bot played part of the half).
Run what you need (`npx vitest run <files>`; typecheck). Probes in your scratchpad; push nothing.
Report with send_message to "@parent": "can merge" or findings ranked High/Medium/Low/Nits with file:line, failure and smallest fix.
Helpers never list processes, inspect /proc or the environment, print env vars, call session/agent tools beyond that report, or read
auth/config files. Never touch the real database or the Cloudflare account. American English.
