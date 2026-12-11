# The e2e tests run without the service worker by default (Dec 11, 2026)

The director's call, after #1357 (fix the cause, Nov 13): the app's service worker had slipped past `page.route` six times, the last
being the locker tap's keepalive save (`2026-12-11-shop-keepalive-route.md`). Each was fixed one test at a time with
`serviceWorkers: "block"`. Now `playwright.config.ts` blocks it for every test, and only a test of the worker itself opts back in with
`test.use({ serviceWorkers: "allow" })`: the stale tab after a deploy and the dead connection (town.spec, install.spec, already), the install check (install.spec, its worker precaches the engine), Maia's
loading step (maia.spec) and the town's baked pictures (town-street-load.spec). The per-test "block" lines stay as they are (harmless).
No check changed. Contexts a test opens with `browser.newContext` inherit the block too (Playwright's default context options).
