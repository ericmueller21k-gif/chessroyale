# A page that didn't load says so, offers Try again, and comes back by itself

Every screen (25 pages, 30-odd buttons) tried against a silent, dead, failing and garbled server, signed in and as a guest. **Full lane:** touches the account's load, sign-out and Coins.tsx. Sizes: `stills/tight-waiting`, `stills/waiting-sizes.png`.

**What a player sees now**
- After an outage, home, the shop, friends, ladder, events and profiles load by themselves (10 s, doubling to a minute). Home and the shop had needed a reload.
- The Events page no longer stays on "Loading…". Past winners no longer says none has finished when it failed to load.
- A link to an event that doesn't exist says "No such event." It broke the whole app, again at every reload. So did a garbled quests, events or profile answer.
- Sign out, a quest's reroll, Settings' switches, boards, pawn color and the chat switch say why when they weren't saved. The chat switch had stayed on.
- PLAY, parties and chats give up after 15 s on a silent server.
- The 1 v 1 and Auto chess searches say when the server is lost. So does a Squads party, its PLAY gray meanwhile.
- Try again on busy servers keeps its place in line.
- Friends buttons and search no longer show "Failed to fetch".
- The shop and coin pop-up show "…" for coins not known yet, where they said 0. Purchases has Try again.

**Words, before → after** (one new line; the rest existed)
- New: "HunChess couldn't load this page just now. Please try again." (events pages; was "Loading…", a bare Retry or "No Weekly Cup has finished yet.")
- Shop, account not loaded: "The shop needs your account, which isn't available here." → "Can't reach HunChess right now. Check your connection, then try again." or "HunChess couldn't load your account just now. Please try again."
- Squads PLAY and parties: "You're offline." → "Can't reach HunChess right now. Check your connection, then try again."
- Searches: "Finding opponent…" → "Reconnecting…" while the server is lost. Squads party, on a drop or after 3 s of connecting: nothing → "Connecting…"

**How:** `ask-again.ts`, `said.ts` with `SaidNote.tsx` (one line over the foot of any screen), `having()` for an answer's shape, and one time limit in `guardGuestRequests`. `docs/decisions/2026-12-24-comes-back-by-itself.md`.

**Checks changed or removed:** none. Added: 4 e2e tests (`events.spec`, `profile.spec`, `squads-play.spec`) and unit tests in `account-load`, `events`, `friends`, `duel`, `guest-trial` and `parting-word`.
**Run here, after merging main 07493e37c:** typecheck; the app, core and server unit tests; the outage and party e2e tests on phone and desktop (13).

**Settled by hand in the merge with #1808, #1809, #1810 and #1801:** `duel.ts`, `squads.ts`, `SquadsParty.tsx`, `EventsUI.tsx`, `Crates.tsx`. Still to come: #1762 (account.ts, keep `readMe()` in `sendAgeAnswer`) and tight-updates (duel.ts).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsByVHbxKVPps9JGAe
