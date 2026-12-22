# Delta review: ranked 1 v 1's kept summary, #1632 (Opus, high, read-only)

Branch `claude/duel-slow-evidence` at `dcadc176951616583b200bb08f41b738549b3002`. A first review said MERGE at `79310add`. Read only the two
commits since then, `425597a7c` (follow-ups to that review) and `dcadc1769` (one query for the case page), not the merge of main between
them. What they claim: `notes/pr-body-duel-slow-evidence.md` on branch `claude/director-notes`. You don't push, comment or change anything.
1. `duelEvidence`'s UNION ALL (`packages/server/src/fairplay-duel.ts`): the same games, in the same order, as two separate queries gave?
   Can a game be in both halves, or be lost (cleared between reads, `kept` set while `moves` is not empty, neither set)? Does each half use an
   index, so that a player with thousands of games stays cheap in D1 rows read? Run EXPLAIN QUERY PLAN on the test database.
2. The follow-ups: a deleted account's side (White, Black, whole game, cleared game), and late numbers for a game cleared since it was read.
   Can a check, a case or a summary be lost, or a deleted person's data stay?
3. The clearing's cost: up to 22 queries on a run at its limit. Can a run stop halfway and leave a game half cleared, or never catch up?
4. The page, the relevel and the pool's release must see the same evidence for the same player.
Fair-play weaknesses never go in a public file: report only to the director by send_message (session_01JuCWRvS8s1R844zXALBNfq): MERGE, or
FIX FIRST with each finding (file:line, how it goes wrong, the smallest fix), worst first. Follow `notes/briefs/rules-common.md`.
