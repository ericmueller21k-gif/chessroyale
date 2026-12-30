# Three tests that passed only on a retry (Dec 30, 2026)

Retried in #1927's and #1935's runs. None was their fault; each was forced here until the old test failed every time.

- **50 v 50 Party, Leave while connecting** (`friends.spec.ts`): the test took the party screen's mark off a page that writes it again at every
  redraw. It now goes as the next page starts. The test also covers a reload with the party's screen up: Leave goes home.
- **Turnstile's check beside a code** (`landing.spec.ts`): Playwright's page clock could undo a jump forward (8 of 400 here).
  **Call made:** fixed once for every spec, in `playwright.config.ts` (`steadyClock`): the clock never goes back.
- **One name change** (`signup.spec.ts`): the name window closes on the server's answer, and that cancels a reload under way. The test waits
  for the window to close.
