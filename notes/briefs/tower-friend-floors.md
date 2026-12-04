# Battle Tower: friends earn for the floors they climb with you (Eric, Dec 4 ~14:25 UTC). Opus, xhigh. FULL lane (rewards, crates, stored data)

**Eric's words** (asked what friends in a host's climb should get, now that only the host's climb is saved): "Is there a way to simply
count the number of floors climbed? We don't want people fighting over who the host is, if they join for floors 12 15 and 18 for example
that should give them rewards for 3 floors if possible to code".

After #1242 (merged first). Read notes/briefs/rules-common.md, docs/areas/battle-tower.md, docs/decisions/2026-12-04-tower-squad-climbs.md
and notes/review-tower-party-bots.md (finding 3). Branch `claude/tower-friend-floors` from origin/main.

**The director's reading (record it in the decision note):**
- Every account keeps a count of tower floors it **won while in someone else's climb** (a friend on a host's floor; the host's own floors
  already count on its own climb). Server-written when the room writes the floor's result; never the client's word. Once per account per
  climb per floor (replays and retries don't count twice). Bots never count.
- **Rewards per floor helped, the same for everyone in the party:** each floor won gives the friend what a party copy's member got for
  that floor before #1242: the boss unlocks for the bosses beaten (Nov 27), and the floor's crate when it is one of
  `TOWER_PARTY.crateFloors` (25/50/75/99) on the host's climb. So the host's role is only whose climb is saved; nobody loses out by not
  hosting. Keep the existing once-per-account-per-floor crate guard so no one farms a crate floor by joining several climbs at it.
- Show it on the profile under the tower line: "Floors climbed with friends: N" (from the count; "0" if none). Mockup first.
- Export and account deletion cover the new count; Legal.tsx text if it lists tower data.

Tests: unit (a friend joins floors 12, 15, 18 of a host's climb: count 3, unlocks for those floors' bosses; a crate floor pays once per
account; bots and the host don't add to the friend count; a retry doesn't double count), the migration test, e2e (a friend helps one
floor and sees the count). `.pr-body.md` (at most 40 lines), decision note, area pages, `.done`.
