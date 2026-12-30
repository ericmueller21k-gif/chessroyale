# Looking over 1 v 1 (two helpers, each its own half; look and report, build nothing)

Read `rules-common.md`, CLAUDE.md, `docs/areas/ranked.md`, `docs/rules/eric.md`, `.claude/LESSONS.md`.
Eric (Dec 30): "Have a helper go through 1v1 mode and find if there's areas we can improve in the quality or code, not sure it's more an exploratory agent. I want this mode to feel fucking flawless."

**Report, don't fix.** No branch of code. Write `notes/explore-1v1-<play|code>.md` on the notes branch: findings in order of how much a player would feel them, each with: what happens (one plain sentence), how to see it (steps or
`file:line`), how sure you are (seen, or read only), what you'd do, and the size (minutes, hours, a day). Aim for the 10 to 25 that matter, not a long list of nits; put the small ones in one short list at the end.
Say also what you checked and found good.

- **Prove it.** A finding you saw happen counts most: a still, a recording's frames or a small script's numbers. Mark a guess as a guess.
- **Already decided or known** isn't a finding: check `docs/decisions/`, `docs/history/` and `notes/STATUS.md` before writing one. Never propose changing the rules of chess, Eric's look choices or his standing rules. If you think one hurts, put it
  under "Questions for Eric", at most three.
- **Private:** anything that could be used to cheat, spot a practice bot, harm another player's game or get rank unfairly goes to me by message only, never in a file. (The repo is public.) Don't go looking for ways to attack
  the service; that isn't this job.
- Being built right now, leave out: focus mode, a board for each color, scaling odd window sizes, admin tools.
- Local server only; never the live site or its database.
- When done: push the file, message me the five that matter most.
