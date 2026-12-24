# The account hunt: nothing left behind by a deleted account, and lighter reads

Job 9 of the tight wave. **Full lane** (stored data, sign-in, coins): a second reader before it merges.

**New: the account hunt** (`packages/server/test/account-hunt.test.ts`). A few accounts do everything an account can, at once and in random order, with database calls that fail or lose their answer. A separate tally, kept from the answers alone, must agree with the database after every round. CI plays 12 runs (about 13 s); 4,118 were played for this PR, with 63,550 injected failures. No coin, item, crate, key, token, champion or XP was ever lost, doubled or below zero.

**Fixed**
- A request or match room that crossed Delete account could write a row for it afterward, kept for good (friend requests, blocks, chat picks, quest games, a session, device marks, tower runs). 276 of 1,200 runs hit this or the next one before the fix. Each write now asks that the account is still there.
- Two Battle Tower starts at the same moment could answer "Something went wrong. Try again."
- Opening a profile counted every rated player for "Top N%": 60 ms of the shared database with 100,000 accounts. From 1,000 rated players the ratings are now kept 10 minutes in each Worker.
- Every 15 minutes the 1 v 1 clean-up read a year of games; each trade read everyone's worn items. Both now use an index.

**Checked and fine**
- The first schema (Oct 4) comes up to today's with the same tables, indexes and triggers as a new database, and its rows kept. It's now a test. Twelve later schemas, to Dec 19, were checked by hand.

**Player-visible changes:** "Top N%" can be up to 10 minutes old once 1,000 players are rated. No words changed.

**Merge note:** Sign-up (#1762) conflicts in the import lines of `boss-tokens.ts` and `tower-shop.ts` (keep both) and in `docs/areas/accounts.md`.

**Checks**
- New: `account-hunt.test.ts`, `account-scale.test.ts` (each of its fixes failed on the old code first), `fixtures/schema-2026-10-04.json`.
- Changed or removed checks: none.
- Ran: typecheck, all of `packages/server` (3,298) and `packages/core` (701). No e2e run locally: `settings.ts` changes, so CI runs every spec.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsu6mD2mCozdCymw8S
