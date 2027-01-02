Eric, Jan 1: "Once you click X on it, it should never come back. Or if you move screen, it should basically appear once."

**What changed.** One shared piece, `packages/app/src/seen-once.ts`. A notice is seen for good by its X, OK or Escape, or after 3 seconds in all really on the screen (page visible, nothing over it; `FRONT_DOOR.noticeSeenMs`). Nothing closes by itself or moves: a seen notice is gone the next time its screen is drawn. Seen belongs to the event, never its words, kept on the device by account (the newest 60), or by the server's own mark where there is one. No new table.

**Show once now**
- Home: "You left before the game started", "Finish … to clear your leaves", match ended / left / lobby closed, and the Squads, Boss Battle party and Battle Tower party notes
- 50 v 50 party: "The search stopped: everyone was away"
- "You've been dropped from the town"
- Server-marked: Rank Protection's points back, the Welcome Crate, Item Forger's "Quest complete!", the Weekly Cup's prize note

**Left as they are**
- To take in: a ban, a moderator's chat notice, a payment dispute
- Questions: chat opt-in, Resume, friend invites and requests, email and password cards
- Errors and lines true now: can't connect, maintenance, "Too many leaves: 1 v 1 opens in 12:00"

**Calls made**
- A seen "You left" note covers the later "clear your leaves" note for the same leave.
- An unopened secret chest's prize note waits for the player to open the chest.

**Server.** `/api/me`'s leave standing gains `lastAt`, and a party's view `stoppedAt`, so each event has its own id.

**Tests.** New: `seen-once.test.ts` (8), and one test in `e2e/home-ranked.spec.ts` (phone and desktop). **Changed checks:** `golden/me-answers.txt` and `ranked-store.test.ts` gain `lastAt`; `crowd-party.test.ts` also checks `stoppedAt`. No stills: nothing looks different.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
