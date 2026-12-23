# The friends page shows a list that comes just as it is drawn

**Cause.** `useFriends` began listening for changes in a `useEffect`, which runs after the paint. A friends list that came between the page's
draw and that effect was in the app but never drawn, so "Loading…" stayed up until the next refresh a minute later (with no friends, not even
then). It is the gap fixed in `useServerStatus` and `useAccount` on Nov 14.

**Fix.** `useFriends` subscribes in `useLayoutEffect`, in the same task as the draw. No timeout changed.

**How sure.** The gap gives the same page as #1687's failure every time. That failed try kept no record of its requests, so the link is
inferred: the whole try took 6.0 s, 5 of them the wait, so the runner was not slow (`/api/friends` took 22 ms on the retry).

**What players see.** The friends list shows as soon as it is here. No new text, no layout change.

**Checks.** None changed or removed. New in `e2e/friends.spec.ts`: "the friends list's answer that lands just as the page is drawn…"
(phone and desktop). It failed on both without the fix and passes on both with it.
Run locally: that test, "friend bots" and "never stays on Loading…" on both projects (6 passed, before main was merged in); after the merge,
the typecheck and `friends.test.ts` (12 passed). The rest of the area is CI's.

**Lane:** targeted (`friends.ts` is read by home, Settings, profiles and the town chat's tools).
