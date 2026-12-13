# The boss-select raid test's flake: a real lobby rejoined (Dec 13, 2026)

`e2e/boss-select.spec.ts:202` failed once on PR #1389's run (49115797492): after "Create a Boss Battle", the next
`openBossRaid` found no "Boss Battle" heading. The failed attempt's page showed "Lobby 8CSME", the raid the test had just made.
The test really created that lobby. When the lobby's reply came before the test's next `goto("/")`, the app saved the seat and,
opened at home, rejoined the waiting lobby (App.tsx, `rejoinCode`), as it should for a reload. The app is right; the test was racing it.
The fix: the test answers the lobby POST with a refusal (`page.route` abort), so it still checks the request's mode and boss but no
lobby is made. Proof: the old test with a 1.5 s pause before that `goto` fails every time; the fixed one passed 5 of 5 on phone.
