# Title: Signing out waits until the lobby has been told, so the match never starts with the player missing

Signing out, and deleting the account, now wait until the lobby has been told the player is leaving. Full lane (sign-in).

**The cause** (the game's own): a page that only remembers its seat has no socket open, so its Leave needs a new one, and the sign-out went
right behind it. Done first, the lobby refused the Leave and kept the seat. Forced with two accounts: the match began with its player gone.
The test had a gap too: it could load Settings before its seat was kept, which fails the same way. Which of the two CI met isn't known.

- `partingsSaid` (`link.ts`) waits for every last word side by side, `LEAVING.confirmWaitMs` (4 s) at most. A lobby that has closed, or a page
  being hidden or closed, ends the wait. The Hidden Boss room's leave is waited for too.
- `signOut` and `deleteMyAccount` leave once more after the wait, for a queue joined meanwhile. Everywhere asked during a plain sign-out counts.
- A sign-out or a delete is for the account the page shows: it sends that account's id, and the server refuses any other.
- The parties and lobby the device goes back to are forgotten as the leaving starts, and put back if the sign-out fails.

**What a player sees.** Signing out from Settings gives up the seat. A connected page, or one with no seat, doesn't wait. With no way through
to the lobby, the button stays greyed up to 4 s. The email and password cards stay up, their Sign out greyed, until it's done, and say why if
it fails. The username step does the same. A page open since before this has to be reloaded to delete the account, not to sign out.

**Changed checks (old → new)**
- `parting-word.test.ts`, "signing out, here or everywhere, and deleting the account…": two leaves before the session ends → three, the
  remembered Squads party's too.
- `signup.spec.ts`, "signing out on Settings loaded again…": reads the lobby's code → waits until its seat is kept; the Leave's socket is held 1 s.
- `account-data`, `accounts-audit`, `account-hunt-lib`: a delete sends the account's id. `permissions-table`: both sign-outs and the delete have a `user` row.
- New: eight in `parting-word`, one in `hidden-fight`, one in `accounts-audit`, two in `signup.spec`. Each rule's check fails without its fix.

**Run locally.** Typecheck. App and server unit tests: 9,596 passed, 3 failed in the full run (two password tests in `sign-up`, at their 5 s
limit on this slow computer; one busy-server test in `account-load`); all three pass when their files run alone. `signup.spec.ts` on the phone:
16 passed, no retries. Its five sign-out tests also pass on a computer (the spec skips it, so that skip was lifted for one local run).

Why: `docs/decisions/2026-12-30-leave-before-sign-out.md`. Area pages: `accounts.md`, `hub.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtDxKvEDKjhbAnuWZd
