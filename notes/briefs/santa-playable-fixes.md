# Brief: #1591's review fixes (Santa playable, Dec 21)

Fresh fix helper. Opus, effort high (a screen fix, one server guard, a privacy-policy line, tests; no new stored data). Branch
`claude/santa-playable` (PR #1591; push to it, never force-push). The review: notes/review-santa-playable.md on claude/director-notes
(read it whole). Do:
- **S1:** a locked boss card never shows a "beaten" ribbon or mark, and its title never says "Beaten" (BossSelect.tsx:355 and :256 per
  the review). Add one focused check to an existing test.
- **N1:** `unlockBoss` writes only for an account that still exists (guard with EXISTS on users), with a server test.
- **N5:** the privacy policy: put "the bosses you've unlocked" where it belongs (not only under The Battle Tower) and add the Holiday
  Dungeon's data (what's stored: the maze run, the Santa and Snowman matches, prize holds, unlocks). Legal calls are ours
  (docs/decisions/2026-11-30-legal-calls.md); follow docs/rules/writing.md.
- **N8:** a server test of lobbyOptions and bossPartyOverrides with "santa" (locked and unlocked).
- **N7** (the "now available in Boss Battle" notice the Stranger gets): do it if it's the Stranger's same path in a few lines; else list
  it as a follow-up.
- The other nits: fix the ones that take a few minutes each; list the rest in the PR body as left.
Run the touched unit tests and typecheck; `node scripts/impact.mjs --diff` before pushing. Update the PR body file
notes/pr-body-santa-playable.md on claude/director-notes with a "Review fixes" section and any checks changed (old → new). Report to the
director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: what you fixed and what's left. Commit messages end only with the
`Claude-Session:` line, no Co-Authored-By. Never print env vars, list processes or read auth files. American English. About an hour.
