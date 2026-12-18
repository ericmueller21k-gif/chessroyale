# "Signed out on every device": the session cache is a minute (Dec 3, 2026)

The accounts audit, section 2: after Delete account (and now Sign out everywhere) the session rows go, but another Worker instance kept
trusting a session it had read for 10 minutes (`presence.ts`). That cache only ever backs presence, the town, the hidden room's door and
friends online; every action as the account (chat, play, the shop, results, sign-in) reads D1 and ends at once. The call, of the brief's
two ways: the cache is now `CAPACITY.presence.sessionCacheMs` (a minute), the instance that signs out forgets every cached session of the
account at once (`forgetUser`), and the delete confirmation says what's true ("within a minute, though a game already under way on another
device plays to its end"). A live-hub list of revoked sessions every instance hears would end it in seconds, but adds a broadcast and a
new way to break (the hub restarting forgets it) to close a minute that only shows the account online. Cost: a heartbeat reads D1 about
once a minute per player per instance instead of every 10. Guard: `server/test/accounts-audit.test.ts`.
