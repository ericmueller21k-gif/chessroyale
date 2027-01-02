# Visit asks where your friend is as you tap (Jan 2, 2027)

Main's run on 6c3be1187 needed a second try of `friends.spec.ts`, "Visit": a friend had left Chess Town, and the tap most likely still sent you there (the failed try's page was just
loading the town) where it should say they've gone.

**Cause.** Visit asks the server for your friend's square as you tap. That ask was the friends list's light refresh, which is skipped while the whole list is loading, as it often is just
after the page opens. The square then came from an answer given before the friend moved on.

**Fix.** A tap always asks (`refreshOnline(true)`, friends.ts). The list's own refreshes are still skipped while it loads. New check in `packages/app/test/friends.test.ts`, which fails without it.
