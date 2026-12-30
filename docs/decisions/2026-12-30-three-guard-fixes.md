# Three guard tests fixed (Dec 30, 2026)

Eric said yes to all three. Nothing in the game changes.

- **`launch-flags.test.ts`** no longer asks for `RESIDENTS_PLAY` "0" once launched: the practice bots stay on at the opening (Eric, Dec 29).
- **The languages guard** measures the Squads "knocked out" card once its XP is counted, as the end pages already are. Before that, a language's gains were
  now and then missing from the card (main's run on b73f7fa8).
- **`town-chat.spec.ts`, "chat off"** holds one request by hand. Playwright's `times: 1` turned the page's interception off just as the next request went out,
  and that one sometimes got no answer: 46 of 900 tries, against 0 of 900 held by hand.
