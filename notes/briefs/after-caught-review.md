# Independent review: what a lock limits, and an account in review moving as anyone's

Read-only review of `claude/after-caught` at **5f9697570bd4fbe70d8cf673c772905cc3549b74** (body: `notes/pr-body-after-caught.md`; design: `notes/anticheat/lock.md`; rules: `rules-common.md`,
CLAUDE.md, docs/rules/writing.md, docs/areas/fairplay.md on that branch). Eric's words: messages 253 and 254 in lock.md. Full lane: stored data, wallets, fair play. It merges only after the new lock
rule is live; the review needn't wait. Don't wait on CI. About an hour.

Check, with your own tests (branch `review/after-caught`, not for merging):
1. **Every door is shut from the lock on, and only from the lock on:** trades and gifts (either side, an offer already open), parties (making, joining, being invited, a party already going, the
   Tower's, the Hidden Boss's room), private lobbies, the Weekly Cup's sign-up, and the server's own routes, not only the buttons. Watch, review and the pool are not limited.
2. **Items and coins:** at the lock an open trade ends with every item where it was: two things at once (lock beside an accept), a retry, a database error halfway.
3. **Leaving the pool** ends every limit by itself, for each way out. Nothing stays behind in a party, a lobby or an open page.
4. **In review everything moves:** coins, boost, rank points in every mode, hidden ratings, the online rating and its chart. A ban stops them all. What an open review holds today comes back once, not
   twice, when its case closes.
5. **Other people's boards:** the three ladders, tier places, Top N%, past winners, friends' lists and public profile. Who is left out, and is anyone honest moved by it?
6. **Every line is true** and says nothing about a case, in the page, the API's raw answer and the friend's side. Six languages, no longer than the English. The 8 key sizes, nothing shifts.
7. The terms' sentence says what the code does.
8. Changed checks: each really is what the body says; no guard of docs/rules/eric.md touched.

Verdict first (ship, ship after fixes, or stop), then findings by weight with file:line and how you proved each, to the director and to the author (session_01JuCWRs95cnjMGpLHsu9cwE). A way around a
limit goes by message only, never on a public branch.
