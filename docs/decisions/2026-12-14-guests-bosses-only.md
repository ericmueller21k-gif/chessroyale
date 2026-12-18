# Guests play only the bosses, for a 15-minute trial, with nothing on our servers (Dec 14, 2026)

Replaces [2026-12-02-guest-limits.md](2026-12-02-guest-limits.md). Eric: "I would limit guests to honestly just playing against the
bosses." "After 15 minutes, it kicks them out." "The end game screen should just be completely wiped and just be like nothing here, sign
in to view." "I don't want anything wasting our server resources for them."

- Where sign-in is set up a guest has no row or session: `/api/me` answers an empty profile made without the database, and the guest gate
  (`guest-gate.ts`) refuses every route but core's `guestMayCall`. The app asks nothing else (`guardGuestRequests`). How: [accounts.md](../areas/accounts.md).
- Nothing of a guest's carries to an account. The old merge code is unreachable; a follow-up PR deletes it (ten modules' helpers, many tests'
  fixtures; #1414 has `accounts.ts` open).
- Calls: the trial counts from the first guest visit past the landing page; a guest's crash reports are kept (errors only, no account);
  the after-game sign-up prompt goes, as the end screen now has the ways in; a too-young device's trial screen has no buttons.
- Eric's rules in `eric.md` that named guests (the town, the ban rule) follow his words above.
