# Five guard tests that needed a second try (Dec 30, 2026)

Each rule they check stays word for word. Only how the tests work changed.

- **The Freeze** (`boss-powers.spec.ts`): in some positions no move makes sure the freeze can come on turn 7 (the boss's checks can leave
  only the king to move). The test then plays the engine's best, and if no freeze can come it checks that none did and looks
  for it on the next turn. `bossMoves` 7 → 12 leaves room for that.
- **The languages guard, Chess Town:** a boss or kid could speak in the town chat while a page was measured. Now they can't.
- **The languages guard, Crates:** a boss token without its picture now counts as still loading.
- **The coach marks on three boards** (`squads-three-boards.spec.ts`): the test named the wait it holds one step after it began holding,
  so it could hold one of the page's own timers, and the jump came too late. The wait is now known from the start.
- **The languages guard, the Weekly Cup** (and home, Handbook, Boss, Ladder, Soundtrack, Settings, a champion's pop-up): a page can be
  drawn before the account answers, and "Turn on chat" and more came after it was measured. The app now marks the page once the account is
  known (`data-account-in`, main.tsx), and the guard waits for it on every screen. The mark is for the whole page: home and Settings change on
  phones too, which have no chat column.
