**What changed**
- Late numbers for a settled game no longer write to one cleared since it was read, so its summary stays the one record of it (`lateNumbers`, `packages/server/src/fairplay-duel.ts`).
- The slow total's reason line and `signals.slow.summaries` say how many games were read from their summaries. `docs/fairplay-reviewer.md` has a sentence on it.
- `docs/areas/fairplay.md` says a summary keeps the settings of the day it was made.
- The decision note says when a deleted account's side goes: at once from a cleared game, and as the game is cleared from a whole one.

**What players see:** nothing changes. No setting, schema or privacy wording changed.

**Tests**
- New, `fairplay-duel-detection.test.ts` (3): a deleted account that played Black; a case opened as a run is clearing keeps that player's games whole; late numbers for a game just cleared leave it cleared, with its summary.

**Changed checks (old → new)**
- `duel-fairplay.test.ts`, the shared helper of the cleared-game tests: the same comparisons → those, plus the count of summaries in `signals.slow` and in the reason line. Nothing was removed.

**Lane:** full (stored data and fair play): the `full-e2e` label and an independent review.
Decision: `docs/decisions/2026-12-22-slow-total-summary.md`

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRryMEGuH85CVezjUKQ
