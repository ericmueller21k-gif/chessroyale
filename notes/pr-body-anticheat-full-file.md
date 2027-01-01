Fair play: the full file, every check on every stored game of one player.

Eric, Jan 1: "If someone gets reported twice, maybe they go through a deeper [check]". Needs `claude/fair-reviews` merged first (this branch holds it).

**What changes**
- **A full file** on the case page: what each check says of a player's stored 1 v 1 games and crowd matches, in one sentence each, the sum, and what's missing.
- **Who gets one:** a player two different people reported for cheating within 30 days (each within the report limits; two accounts on one device are one person), one whose case reaches review or the pool, one whose 1 v 1 games reach watch, or anyone an admin picks with the page's button. One file a player, never a resident. Never for a crowd watch: about a fifth of real honest people get one (31 of 173); 1 v 1's is 2.7 per 1,000.
- **Logged only.** It writes its own table (`fairplay_files`) and nothing reads it to decide. It asks for no deep reads, which would move the live levels; it's built again as the ones already asked for come in.
- The 15-minute schedule builds 3 a run. A file goes after 30 days with no open case, and with the account. The download leaves it out, as it does the other detection records.
- To add a check: one line in `READERS` (`packages/anticheat/src/full-file.ts`). `trial: true` stores its reading but keeps it out of the sum and off the page. The first on trial: **plain answers** (the decoy lane's), how fast a player takes back or plays an only legal move.
- `fairplay.ts`: the report limits' SQL is split in two so the file can use the reporter's half (`REPORT_COUNTS`). The rule for a report's place is the same.

**What a player sees:** nothing new.

**Not measured:** how well the sum tells engine users from honest people. The page says so, and that an honest player who prepares openings can read high.

**Changed checks (old → new)**
- `account-data.test.ts`: the pinned columns gain `fairplay_files`.

New: `anticheat/full-file.test.ts`, `anticheat/plain-answers.test.ts`, `server/fairplay-file.test.ts`, one check in `fairplay-duel-detection.test.ts`. None guards a rule in `docs/rules/eric.md`.

**Tests:** on ed5519f0e, the typecheck and every unit test of `packages/server` (4,144), `packages/app` (5,648, 4 skipped), `packages/core` and `packages/anticheat` (885 together) pass. The file's SQL ran on wrangler's local D1. The e2e suite hasn't run: `settings.ts` changes, so the PR runs all of it.

**Lane:** full (`full-e2e`): a new table and fair play. Needs an independent review. Docs: `docs/areas/fairplay.md`, `docs/decisions/2027-01-01-full-file.md`, `-plain-answers.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs3axvKCT5PbJUkcMH
