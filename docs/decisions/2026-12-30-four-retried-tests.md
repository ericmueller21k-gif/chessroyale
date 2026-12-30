# Four tests that passed only on a retry (Dec 30, 2026)

From #1927's and #1935's runs. None was their fault; each was forced here until the old test failed every time.

- **50 v 50 Party, Leave while connecting:** the test took the party screen's mark off a page that writes it again at every redraw. It now
  goes as the next page starts. A reload with the party's screen up is tested too: Leave goes home.
- **Turnstile's check beside a code:** Playwright's page clock could undo a jump forward (8 of 400 here). **Call made:** fixed once for
  every spec, in `playwright.config.ts` (`steadyClock`).
- **One name change:** the name window closes on the server's answer, which cancels a reload under way. The test waits for the window.
- **The 1 v 1 stage:** Bo's match could be answered before a frame showed his own stage. The answer waits for that frame.
