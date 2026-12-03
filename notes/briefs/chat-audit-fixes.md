# Chat and player safety fixes (Fable round 2, Dec 3): review/fable-chat

Read the review (`git show origin/review/fable-chat:review.md`) and its probes (`probes/chat-safety.probe.test.ts`, 15 failing tests):
each probe becomes a real test in `packages/server/test/` as it passes. Five PRs, in this order, each from main on its own branch.
PRs 1-3 touch stored data or safety: full lane (`full-e2e` label, an independent review), effort xhigh. PRs 4-5: targeted, high.
Anything touching `lobby-do.ts` starts after #1194 merges.

## The director's calls
- **Typed chat stays on before launch** (the review's "one change first" was to switch it off). `main` deploys to Eric alone, so nobody
  is exposed today, and typed chat everywhere is Eric's approved design (Nov 7). PR 1 is a launch blocker instead: typed chat outside
  the town doesn't reach players until it lands. If Eric prefers it off now, it's `CHAT_TYPED = false`, one line.
- **One shared path every typed line passes through** (the town's pieces, lifted out of town-chat and used by global, lobby and match).

## PRs
1. **The shared typed-chat path** (`claude/chat-shared-moderation`): report any typed line anywhere, with the server's copy of its words and
   the lines around it; a moderator's Remove everywhere; a pause switch read from storage (no deploy) replacing the `CHAT_TYPED`
   constant; a repeat rule and a burst rule (the town's) in global, lobby and match; typing to strangers earned by account age and games
   played (numbers in settings.ts); an alert to the moderator when a report arrives (the existing alert webhook). In a 50 v 50 typed
   lines go to the team only (the quick lines' Team/All rule stays for presets). Admin page: reported lines in the queue with their words.
2. **Names and icons** (`claude/chat-names`): the chat filter on names (not only slurs); reserved staff words (Admin, Moderator, Mod,
   Support, System, Staff, Official, plus "HunChess"); refuse blank, invisible and direction-override characters; a rename cooldown
   (settings.ts); a moderator's hold on a name and icon that the player can't undo (D1 column: migration). The "X has entered the town"
   line goes only where typed lines may go.
3. **Bans and blocks that stick** (`claude/chat-bans-blocks`): a chat ban follows the device and the email as fair-play bans do, and
   survives deleting the account (a hashed email record, as the fair-play ban keeps); block enforced on the server: profile, search,
   invites, pairing in 1 v 1, the town (name tag and lines), typed lines both ways; mute saved to the account, not one browser.
4. **The filter, for what worries a parent** (`claude/chat-filter-harm`): self-harm ("kys", "kill yourself"), sexual asks, threats, age
   and location asks, contact handles (snap, ig, discord look-alikes, whatsapp, phone numbers in words or split across messages: a
   per-player window). Keep the list in data; cut the cleverness that guards little (the review's section 3) only where it simplifies.
5. **Promises and defaults** (`claude/chat-promises`): Terms, Handbook and Privacy say what's true after 1-4 (writing.md); "Show when I'm
   online: Off" also hides you in the town; `GET /api/live` chat and town lines need a session; defaults stay as they are (ERIC, Dec 3: invites from everyone and online
   status on, "Keep both on"); `docs/areas/chat.md` brought up to date (guests' reading, the Moderation section).
Not now: the global chat's bots (already go at launch); a second moderator (Eric's to staff).

Push at each step; `notes/pr-body-chat-<n>.md` on claude/director-notes; report in 5 lines. Commits end only with a `Claude-Session:` line.
