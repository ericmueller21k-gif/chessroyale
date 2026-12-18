# The screen stays awake in a party's lobby too (Dec 15, 2026)

- **Eric, Dec 4:** "Phone dims while waiting for bots." Built Dec 11 for queues, Squads' lobby and matches
  ([2026-12-11-screen-wake-lock.md](2026-12-11-screen-wake-lock.md)); re-checked Dec 15 (the leftovers brief).
- **What was left:** waiting in a party, which is a lobby too, still let the phone dim. Now the lock also holds while a party shows on its
  own screen: Squads' party sheet, the Boss Battle screen with your party, and 50 v 50's party screen. A party you're in while you're
  elsewhere (home, the town) doesn't hold it, so a forgotten party never keeps a phone lit.
- **Check:** `e2e/friends.spec.ts`, the 50 v 50 Party test: asleep on home, awake on the party's screen.
