# Santa playable: the review's fixes (Dec 21, 2026)

The review of #1591 (S1, N1 to N9). Calls made here:

- **A locked card shows no win.** A Santa dungeon win that was held, voided or played on the device writes a won result without unlocking
  him, so a locked card never wears the ribbon or says "Beaten" in its title. Once he's unlocked, the same win shows as any boss's.
- **`unlockBoss` writes only for an account that still exists** (`WHERE EXISTS` on `users`), so a deletion mid-settle leaves no row.
- **The privacy policy (a legal call, ours: 2026-11-30-legal-calls.md).** "The bosses you've unlocked" moves from The Battle Tower to
  Your locker and rewards, since Santa is unlocked in the Holiday Dungeon. A new item, The Holiday Dungeon, says what we keep: when each
  Santa and Snowman match began and ended (for the daily limits, as our server plays the boss), and a held prize's match, when, and the
  decision. The maze run is on the device only. These were already in the download and deleted with the account; the policy hadn't said so.
  Last updated moves to December 21.
- **Santa's "now available in Boss Battle" notice (N7) is left for a follow-up.** The Stranger's notice is the town's, started by a
  server-pending farewell, so it never claims a boss you had. The dungeon has no such first-unlock signal yet; it needs one.
