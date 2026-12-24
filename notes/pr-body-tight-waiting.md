# A page that didn't load says so, offers Try again, and comes back by itself

Every screen (25 pages, 30-odd buttons) tried against a silent, dead, failing and garbled server, signed in and as a guest. **Full lane:** touches the account's load, sign-out and Coins.tsx. Sizes: `stills/tight-waiting`, `stills/waiting-sizes.png`.

**What a player sees now**
- After an outage, home, the shop, friends, ladder, events and profiles load by themselves (10 s, doubling to a minute). Home and the shop had needed a reload.
- The Events page no longer stays on "Loading…". Past winners no longer says none has finished when it failed to load.
- A link to an event that doesn't exist says "No such event." It broke the whole app, again at every reload. So did a garbled quests, events or profile answer.
- Sign out, a quest's reroll, Settings' switches, boards, pawn color and the chat switch say why when they weren't saved. The chat switch had stayed on.
- PLAY, parties and chats give up after 15 s on a silent server.
- The 1 v 1 and Auto chess searches say when the server is lost, and so does a Squads party.
- Friends buttons and search no longer show "Failed to fetch".
- The shop and coin pop-up show "…" for coins not known yet, where they said 0. Purchases has Try again.

**Words, before → after** (one new line; the rest existed)
- New: "HunChess couldn't load this page just now. Please try again." (events pages; was "Loading…", a bare Retry or "No Weekly Cup has finished yet.")
- Shop, account not loaded: "The shop needs your account, which isn't available here." → "Can't reach HunChess right now. Check your connection, then try again." or "HunChess couldn't load your account just now. Please try again."
- Squads PLAY and parties: "You're offline." → "Can't reach HunChess right now. Check your connection, then try again."
- Searches: "Finding opponent…" → "Reconnecting…" while the server is lost. Squads party: nothing → "Connecting…"

**How:** `ask-again.ts`, `said.ts` with `SaidNote.tsx` (one line over the foot of any screen), `having()` for an answer's shape, and one time limit in `guardGuestRequests`. An unknown event's GET answers 404 (was 200 with a message). `docs/decisions/2026-12-24-comes-back-by-itself.md`.

**Checks changed or removed:** none. Added: 2 e2e tests (`events.spec`, `profile.spec`) and unit tests in `account-load`, `events`, `friends`, `duel` and `guest-trial`.
**Run here:** typecheck, the 47 app test files that use these modules (696 tests), the server's events tests, the new e2e tests on both projects.

**Merging:** clean with main. Small conflicts with #1808 (duel.ts, squads.ts, duel.test.ts), #1762 (account.ts), tight-crates, tight-same-parts and tight-updates. With #1808, keep its loop and sockets; set `lost` where an ask gets no answer and `live` at the party's welcome and drop.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsByVHbxKVPps9JGAe
