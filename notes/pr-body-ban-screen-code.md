Eric said yes on Dec 29 ("1, 2, 3, and 4 are fine") to the picture of this screen.

**What players see:** a banned player who signs in and proves the account is theirs sees a short code under the ban line: "If you email us
about it, send your username and this code, and never your password: K7MPQ-3XWRT". It shows for 10 minutes. The ban itself is as before.

- An account with only a username has no email to write from, so support couldn't tell whose it is. A closed account already gets this code.
- The code comes only after the right password, an emailed code or Google. It opens nothing, isn't stored, and is checked on the account's admin page.
- The privacy policy and `docs/rules/eric.md` say so. The words already exist in all six languages.

**Changed test checks**
- `e2e/fairplay.spec.ts`, "a ban means you can't sign in" (guards Eric's Nov 13 rule): the screen's whole text is the ban line → the same
  everywhere, but right after a proven sign-in it's the line, the code's sentence and a code. Still no button, menu or board.
- `support-code.test.ts`: a banned account's proven sign-ins show no code, and the admin page says a banned account shows none → each shows
  one, and the admin page checks it. A wrong password still shows none. The loop's per-ban exceptions are gone.

**Checked:** typecheck; support code, ban and language unit tests (84 passed); the screen at the eight key sizes and 320 x 568 in English,
German and Russian, light and dark: nothing cut, no scrolling.

Full lane: sign-in. Reasons: `docs/decisions/2026-12-29-ban-screen-code.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
