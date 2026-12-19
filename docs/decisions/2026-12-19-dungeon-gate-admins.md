# The dungeon's gate is open for admins with no address trick (Dec 19, 2026)

Eric, Dec 19: "how do I get to the dungeon from the actual website?" The gate showed only with dates (both empty) or `?dungeon=1`.

**Decided:** the gate is open wherever the dungeon's page is allowed (`testSwitchesAllowed`: admins, `TEST_SWITCHES` servers, the dev
server), so an admin on the live site sees the dressed west gate, its card and Enter. Players still see the plain wall until
`HOLIDAY_DUNGEON`'s dates are set (Eric's call). `?dungeon=0` still shuts it for an admin's checks. The town decides once as it opens, as
before: an account that loads after that counts from the next visit, which keeps the gate's pictures a load-time choice.
