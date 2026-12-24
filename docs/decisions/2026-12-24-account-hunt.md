# The account hunt: random play against the account server (Dec 24, 2026)

- **What it is:** `packages/server/test/account-hunt.test.ts`: a few accounts do everything an account can, in random order and at once, with
  database calls that fail or lose their answer; a separate tally from the answers alone must agree with the database after each round.
  CI plays 12 runs; `ACCOUNT_HUNT=0:300` plays more, and a number always plays the same run.
- **A deleted account leaves nothing:** a request or a match room that crossed the deletion wrote a row for it afterward, kept for good. The
  writes the PR lists now ask that the account is there (`ACCOUNT_THERE`, ledger.ts). `account-gone.test.ts` deletes the account before each of
  a write's database calls. A fair-play file kept on purpose (banned, in review, pooled) still takes notes; a new one needs the account.
  Not covered: a day's engine calls and judge checks (gone in a day), and three an admin or an old form writes. No sweep.
- **"Top N%"** counted every rated player at each profile opened (60 ms with 100,000 accounts). From 1,000 rated players the ratings are kept
  10 minutes in each Worker (`FRONT_DOOR.percentileKeepMs`), so the number can be that old. Fewer: read each time, as before.
- **Left:** boss token drops' clean-up reads its 30 days each run: an index would cost about as much in writes as it saves.
