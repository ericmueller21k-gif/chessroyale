# Review: closed accounts (#1154, `claude/payments-closed` at 41bdbaa3)

Read-only, full lane. Verdict: **no must**. Two shoulds, both small; the guards hold.

**Checked and holding.** Typecheck is green. The 13 new tests pass, and so do the 173 tests of the touched code (account-data,
payments-admin, fairplay-admin, friends, ladder, ranked-store, schema-fast, purchases). I removed 22 guards one at a time, and a test
failed every time: the EraseBy statement, its case clause, the schedule's guard, `<=` changed to `<` at day 90, `erasePerRun`, the
re-read, the admin's guard, the Download log, the origin check, the cron call, the profile, `LEFT_OUT`, both 1 v 1 joins, `target`, and
each of friends, requests in and out, invites, blocks, online and search. The guard is the batch's first statement and
`payments_log.by` is NOT NULL, so a refusal rolls back the whole D1 batch. The erase starts exactly where Reopen stops
(`closed_at <= now − 90d` against `> now − 90d`). A Reopen, a ban lifted, a second run and a second press all end in "refused, read
again", "skipped" or "deleted", with no partial erase. EXPLAIN shows the `LEFT_OUT` subquery and the schedule's query both read
`users_closed` as a covering index. Download and Erase are admin-only, check the origin, are logged, and the Download file is the
player's own file. The privacy page matches the code.

**After the director's merge of main (26dbf388, PR 11's pages).** The three places that describe a closed account agree with each other
and with the code: Purchases (`Legal.tsx:200-201`), the list under deleting your account (`:397-398`) and the terms (`:506-507`). Each
says the data is kept 90 days and then deleted as Delete account deletes it, which also keeps the sales records Purchases describes.
Their reasons differ in wording ("in case it was a mistake" and "in case it's reopened") but don't conflict. The admin note at `:71` now
reads "Stripe's email receipts on, and Quebec: …", which is fine. I read this text only; I didn't run the tests again on the merged head.

## Must

None.

## Should

**S1. A Tower party climb still names a closed mate.** `tower.ts:347` (`namesOf` reads any account) feeds `tower.ts:284` (`viewOf`'s
`mates`). Failing case (checked with a scratch test): Ann and Bo climb a party floor, then Bo's account closes. Ann's `GET /api/tower`
answers `runs.party.mates = [{uid: bo, name: "Bo Closed"}]`. A deleted twin answers `[]`, because `towerDeletes` takes the uid out of
`members`. The app has a type for the field (`app/src/tower.ts:41`) but doesn't draw it today, so the name is in the API's answer but
not on screen. It's still the one read left that names a closed account to another player, against call 5 ("the reads"). Fix: `namesOf`
reads only open accounts (`AND closed_at IS NULL`) and `viewOf` drops mates it didn't find. Keep the uid in `members` so a Reopen brings
Bo back.

**S2. Five accounts whose erase keeps failing block every later one.** `account-data.ts:462` reads `ORDER BY closed_at, id LIMIT 5`, so
a failed account goes back to the head of the queue every run. Failing case: 5 closed accounts whose batch always throws (say, a D1 limit
on a very long history). After that, no closed account is ever erased, and the only sign is a "closed" error count in /admin/ops. Call 1
("one that fails never holds up the rest", `:455`) is true within one run, but not across runs. Fix: read `4 × erasePerRun` due ids and
stop after `erasePerRun` erased, so failures don't use up the slots. Or try the accounts that failed last.

## Nits

1. `payments-admin.ts:246`: the Erase confirm always says "and it can't be reopened". For a banned account that was never closed that's
   confusing. The `about` line already adds it only when the account is closed; the confirm should do the same.
2. `payments-admin.ts:216`: the success note `Erased <name>'s account…` goes into the redirect's `?note=`. The erased player's name then
   stays in the admin's browser history and the Worker's request logs. Leave the name out.
3. `account-data.ts:484`: if D1 commits an erase but its answer is lost, `stillDue()` is false, so the loop breaks. The erase isn't
   counted and `forget` never runs, so the chat lines and presence stay. If the user row is gone, call `forget` anyway.
4. `payments-admin.ts:211`: when the second try is refused too, it throws, and the admin gets a 500. Return `PAY_LINES.eraseChanged`
   instead.
5. `account-data.ts:247-252`: other players' downloads still name a closed friend (friends, requests, blocks, invites), but
   `rankedDownload` now says "Deleted account". Pick one rule; a deleted friend's rows aren't there at all.
6. Docs: `ranked.md:236` (`LEFT_OUT`'s list), `hub.md:295` (who the search leaves out) and the `ladder.ts:17` header still leave out
   closed accounts.
7. For the director (the design, not this code): after the erase, nothing of the 2 chargebacks remains, because `closedSignIn` only
   sees a closed row. The same email or Google id can make a new account and buy again. A ban keeps a hashed identity for this case; a
   closure doesn't. Design call 5 says to erase, so whether a hashed "closed" identity should outlive the erase is a product call.
