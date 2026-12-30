# Title: Signing out waits until the lobby has been told, so the match never starts with the player missing

Signing out, and deleting the account, now wait until the lobby has been told the player is leaving. Full lane (sign-in).

**The cause** (`signup.spec.ts:654` in #1925's run, the game's own): a page that only remembers its seat has no socket open, so its Leave
needs a new one. The sign-out went to the server right behind it. When the sign-out was done first, the lobby answered "That seat belongs to
another account." and the seat stayed. Forced with two accounts in one lobby: the match began with that seat in it and its player gone.

- `link.ts` `partingsSaid`: waits for every last word on its way, several side by side, at most `LEAVING.confirmWaitMs` (4 s), then goes on.
- `account.ts`: `signOut` and `deleteMyAccount` wait for it. One sign-out at a time. An account that another tab signed in to meanwhile is
  neither signed out nor deleted.
- `PickName.tsx`: its Sign out greys while it waits, as Settings' does, and a failure is said.

## What a player sees

Signing out of a lobby from Settings always gives up the seat. With nothing remembered, or the page still connected, it's as fast as before.
With no way through to the lobby, the button stays greyed for up to 4 s.

## Changed checks (old → new)

- `parting-word.test.ts`, "signing out, here or everywhere, and deleting the account leave its parties first…": the two connected parties had
  said "leave" when the session ended → those two and the remembered Squads party. (The old check opened that socket only afterward.)
- `signup.spec.ts:654`: the same checks, with the Leave's socket held for 1 s, so it fails every time without the fix (3 of 3).
- New, `parting-word.test.ts`: the order for sign-out and delete, said or with no way through; no wait when none is needed, one wait for
  several seats, one sign-out for two taps; another account by the end of the wait.

## Checks

On f7de50ed2: typecheck; all 611 app, server and core unit test files (10,313 tests); all 14 `signup.spec.ts` tests on the phone, no retries.
On a trial merge with `claude/party-squads` (547e2ea4e), before main's last merge: the three sign-out e2e tests pass.
Why: `docs/decisions/2026-12-30-leave-before-sign-out.md`. Area page: `docs/areas/hub.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtDxKvEDKjhbAnuWZd
