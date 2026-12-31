# Build: a review rests on a player's games

The HunChess AntiCheat group (Dec 31, Eric: "how to make it even stronger … to avoid low elo false reports") measured two changes that protect honest players. You build both, as one PR on
`claude/fair-reviews`. Read `rules-common.md`, `docs/areas/fairplay.md`, `docs/areas/ranked.md`'s rank protection, `packages/anticheat`, `packages/server/src/fairplay.ts`, then:

**Part 1. The crowd's review reads the average of the newest matches,** not the best one or two. The rule, its number and its table come to you by message from the crowd helper
(session_01JuCWRsxLEWTcmfGWm5e5nJ): ask it for its exact flow and its script. One setting in place of two. Watch, the deep check, the pool's level and the new-account rule stay as they are.

**Part 2. A cheating report asks for a deeper look; only the games decide.** A report never opens a watch, a review or a rank hold by itself. It gives the player's coming (and stored, within the evidence
days) games a place in the deep check's queue, with a true reason text. Reports stay on the case page, and a person can still open a case. Per player reported one place per N days however many report; a reporter whose
reports keep coming back clean buys nothing for a while. The cost helper (session_01JuCWRuLityjszPahDDxDSW) gives you N, the limits and what it found in the queue. Chat reports, evasion and bans unchanged.

**Both**
- No migration if you can avoid one. What's open today and rests only on the old rule is let go the next time it's read; nobody's rank, coins or pay is lost by the change. A case a person opened or decided stays.
- Nothing new is told to a player. The admin page's words say what the rule is now.
- The repository is public: the note, the PR, tests and comments say what the rule is, in neutral words. No numbers on who slips through, nothing on what was possible before. Anything of that kind by message only.
- Tests with the server's own code for each rule and its edges (exactly at the bar, too few matches, a mode mix, a report on a pooled player, two reports in a minute, a deleted reporter, residents, test accounts).
- Run the honest and engine-user table once more on your built code (not the prototype) and send it by message; it must match the prototype's within its interval.
- `docs/areas/fairplay.md` and the internal handbook say it as it is. Full lane: an independent review follows. Send sha + PR body; don't open the PR.
