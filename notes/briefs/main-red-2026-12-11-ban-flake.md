# Main red, Dec 11 (second): the ban test's local SQL call hung up (fix at the cause)

Main's run on 47ddba861 (#1354's merge, the Hidden Boss's conversation: copy and one hold number, nothing near fair play) was red only
because `e2e/fairplay.spec.ts:74` [phone] passed on its retry ("a ban means you can't sign in (Eric, Nov 13)"). Run 48720161792,
job 149775731661. First seen: no earlier sighting in the notes or the Dec 10 sweep. While main is red, only fixes for it merge.

The failure: `apiRequestContext.post: socket hang up` on `POST /api/e2e/sql` (e2e/helpers.ts:833 `localSql`, called from
fairplay.spec.ts:108), 7.3 s into the test. The request carried the banned player's cookies (`hc_banned`, `hc_device`), because
`page.request` shares the page's cookie jar. The same shard's log has many `kj::... disconnected: write(): Broken pipe / Connection reset`
lines from the local Worker (wrangler dev / workerd on :8788); other shards have them too, so those alone aren't the cause.

Questions to answer before any change: does the ban gate (packages/server: the code that answers every URL and API route with the ban
line for a banned device) treat `/api/e2e/sql` specially, and can it close or hang a connection instead of answering? Does anything
in the test (a reload, a navigation, a tab dropping to the ban line) abort the page's in-flight request? Is it the local Worker
restarting? Reproduce it locally (`--repeat-each` under the shared e2e lock, local config executablePath /opt/pw-browsers/chromium),
then fix where the cause is: the server if a real request can hang up for a banned player (that would hit real players too), else the
test or its helper. Never loosen what the test checks; the ban rules are Eric's (docs/rules/eric.md: a guard needs his OK first, so
stop and report if the fix would change a guard's checks).

Lane: full if the fix touches the ban gate or sign-in (security), else targeted. Branch claude/ban-test-hangup from origin/main. Push at
each real step. PR body in docs/ideas/ban-test-hangup-pr.md (the cause, the fix, the proof, changed checks old -> new); a decision note
of about five lines; don't open the PR. Read notes/briefs/rules-common.md first. Commit messages end only with your Claude-Session line
(no Co-Authored-By naming a model). American English. Effort: xhigh (fair play and sign-in). End with a short report.
