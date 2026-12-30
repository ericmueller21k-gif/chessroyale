# Title: Four retried tests fixed at their causes; a page's fake clock never goes back

Four tests in #1927's and #1935's runs passed only on a retry. Neither PR caused them. Each was forced locally until the old test failed every
time with CI's error, and the new one passes under the same forcing. Tests and docs only: nothing a player sees changes.

| Test | Cause | Could a player meet it? |
|---|---|---|
| `friends:718`, 50 v 50 Party, Leave while connecting | The test took the party screen's mark off a page that writes it again at every redraw, so the next load opened the party's screen | No fault to meet: Leave works there, now tested |
| `landing:982`, Turnstile's check beside a code | Playwright's page clock undid a `fastForward` made while one of the page's timers was running | No |
| `signup:104`, one name change | The name window closes on the server's answer, and its `history.back()` cancels a reload under way | Only by reloading in that moment. The name is saved and a second reload works |
| `ranked-1v1:1276`, the stage | Ann was already waiting, so on a slow page one frame showed Bo's stage and her arrival together | Yes, harmless: the versus moment keeps its length |

**The clock** is fixed once for every spec, in `playwright.config.ts` (`steadyClock`, beside `noIdleReuse`). It stops the run if a Playwright
upgrade changes that clock. Jumps lost with nothing forced: 8 of 400 before, 0 of 2,000 after. town-afk and town-chat-box keep their own ways around it.

**No shared "close, then reload" helper:** `signup:104` is the only test found that reloads right after a window closes on a server's answer.
After a tap on Close, 0 of 160 reloads were canceled.

**Checks, old → new** (none removed, no wait made longer, no guard test touched)
- `friends:718`: home's Party with a silent server → the same checks, and again for a reload with the party's screen up.
- `signup:104`: polls the server for the new name, then reloads → waits for the window to close, checks the name once, then reloads.
- `ranked-1v1:1276`: same checks. The answer to Bo's search is held until a frame has shown his own stage.
- `landing:982`: unchanged.

**Lane:** targeted. `playwright.config.ts` makes the PR run the whole e2e suite.

**Run locally on the final commit:** the four tests and four others that use the page's clock, twice each (22 passed, `signup` skips the
computer as before); typecheck; all 610 app, server and core unit test files (10,307 tests).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtDxKvEDKjhbAnuWZd
