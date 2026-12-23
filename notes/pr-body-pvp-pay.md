## What changed

- **Ranked 1 v 1, the same two players:** their first 3 games in 24 hours pay as before. In the later ones, which were already unranked,
  the win bonus grows with the game's length and is paid in full from 3 minutes (`RANKED_1V1.pair.fullWinMinutes`). It covers the win's XP,
  the win's coins and a draw's coins. A 2-minute win pays 33 XP and 10 coins instead of 50 and 15. Time XP is unchanged.
- **Private rooms:** time XP counts up to 240 minutes an XP day (`XP.roomMinutesPerDay`), checked in the same database statement that pays
  it, as solo's limit is. A result written again keeps what it was paid (solo's too). Wins, the daily reward, quests and coins keep their own limits.
- Every room that isn't matchmade counts as private. Matchmade games have no such limit. A Weekly Cup game always pays in full.

No schema change. A private room's time XP is now written to the ledger with the source `room` (it was the game's key).

## Player-visible text

- Handbook: "a win adds 50" → "a win adds up to 50".
- The XP box: "Daily limit" when a private room's time was trimmed, shown as "Daily solo limit" is, with no number.
- The end screen already shows the XP and coins that were paid.

## Checks changed

None changed or removed. New: five tests in `xp.test.ts` (the daily limit, rooms ending at once, a result written again or late, for
solo too) and two in `duel-do.test.ts` (games recorded and paid as the room does it). All seven failed before their change.

## Tests

Lane: full (XP, coins). Run here: typecheck, all of core's tests, the server's XP, coins, quests, rewards, ranked and duel tests, both
handbook tests. No e2e run here. The PR runs every e2e spec.

Decision: `docs/decisions/2026-12-23-pvp-pay.md`. Area pages: ranked.md, accounts.md.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvUdBb7SMsZaWC57eX
