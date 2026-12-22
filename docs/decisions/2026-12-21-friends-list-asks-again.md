# The friends list asks again (Dec 21, 2026)

`e2e/friends.spec.ts`'s friend bots test failed on main 910c4be8 and passed on its retry: the friends page showed "Loading…" for its whole
5 s. The account had loaded; the list's one request hadn't, and nothing asked for it again. A player who lost that request would have
stayed on "Loading…" the same way.

- The first list is asked for twice, 400 ms apart, as the profile is.
- Both failing, the page says why with Try again (Profile's `AccountTrouble`), and so it does when the account itself didn't load. One new
  line: "HunChess couldn't load your friends just now. Please try again."
- The request goes through `api()`, so one with no answer is given up after 15 s.
