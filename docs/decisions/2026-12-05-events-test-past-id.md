# events.spec: the test's own event ids are dated in the past (Dec 5, 2026)

Main went red on Saturday, Dec 5 (events.spec:101, both projects): the test's event started "now + a day", and the Cup's real Saturday slot
(14:00 New York) fell inside that day, so the server rightly answered "Sign-up opens when last week's event ends." and Register stayed greyed.
The server opens sign-up after the slot before the earlier of the id's date and the start (`signUpAtFor`), so the test's ids now name a past
date (1971–2019): sign-up is open whatever the clock says. The game's rule is unchanged. Reproduced locally (failed), then 8/8 passed.
