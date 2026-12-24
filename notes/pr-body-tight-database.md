# The account hunt: writes that cross an account's deletion, lost answers, and lighter reads

Job 9 of the tight wave. **Full lane** (stored data, sign-in, coins): a second reader before it merges.

**New: the account hunt** (`packages/server/test/account-hunt.test.ts`). A few accounts do everything an account can, at once and in random order, with database calls that fail or lose their answer. A separate tally, kept from the answers alone, must agree with the database after every round. CI plays 12 runs (about 13 s); 4,118 were played for this PR, with 63,550 injected failures, and 720 more, with reports, cup sign-ups, bug reports and starter items added, on the final code. No coin, item, crate, key, token, champion or XP was ever lost, doubled or below zero.

**Fixed**
- A request or match room that crossed Delete account could write a row for it afterward, kept for good. These writes now ask that the account is still there:
  - **Account and play:** a session, chat picks, a starter item or an admin's copy put on, friend requests, friends, blocks and their limits, quest games, solo boss battles, dungeon runs, tower runs, tower shop and boss unlocks, a Weekly Cup sign-up, Santa's and the Snowman's matches and held wins.
  - **Fair play:** device marks, reports (none written: no case either), a match's record, 1 v 1 levels and trails, boss flags, a new case (judges' strikes too) and its log. A file kept on purpose (banned, in review, pooled) still takes notes. A bug report is kept, naming nobody.
  - **Not covered:** `engine_calls` and `judge_replays` (gone in a day), opening a trade (in `claude/tight-money`), an admin's chat decision, the tower's test floor, the old appeal form.
- Two reports of one player at the same moment: the second was kept but answered "Something went wrong. Try again." It's now a note on the case.
- Two Battle Tower starts at the same moment could answer "Something went wrong. Try again."
- Opening a profile counted every rated player for "Top N%": 60 ms of the shared database with 100,000 accounts. From 1,000 rated players the ratings are now kept 10 minutes in each Worker.
- Every 15 minutes the 1 v 1 clean-up read a year of games; each trade read everyone's worn items. Both now use an index.
- An item's Return whose answer was lost, pressed again, said you don't own the item, though the coins were given. The app now says it's a second press, as it does for a refund, and gets the return already made.
- A chat pack's lines were put on in a separate write after the buy, so a failure there left the pack without them. They now go in the buy's own transaction.

**Checked and fine**
- The first schema (Oct 4) comes up to today's with the same tables, indexes and triggers as a new database, and its rows kept. It's now a test. Twelve later schemas, to Dec 19, were checked by hand.

**Player-visible changes:** "Top N%" can be up to 10 minutes old once 1,000 players are rated. No words changed.

**Merge note:** Sign-up (#1762) conflicts in the import lines of `boss-tokens.ts` and `tower-shop.ts` (keep both) and in `docs/areas/accounts.md`.

**Checks**
- New: `account-hunt.test.ts`, `account-scale.test.ts`, `account-gone.test.ts` (the account deleted before each of a write's database calls in turn), and checks in `refunds`, `accounts`, `paid-watch`, `fairplay-admin`, `fairplay-bosses` and `fairplay-duel-detection`. Each fix's check failed on the old code first, but for the first round's inserts, which the hunt found.
- Changed: `fairplay-admin.test.ts`, "a cleared account isn't put back in review…": the other account was a made-up id with a case → a real account, deleted while in review. Its expectations are the same. `packages/app/test/dungeon-save.test.ts`, setup only: its hand-made database had no accounts → it has the ones the tests play. Every expectation is unchanged. Removed: none.
- Ran: typecheck and every package's unit tests. No e2e run locally: `settings.ts` changes, so CI runs every spec.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsu6mD2mCozdCymw8S
