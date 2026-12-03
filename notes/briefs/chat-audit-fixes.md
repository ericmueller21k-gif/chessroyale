# Chat and player safety fixes (Fable round 2, Dec 3): review/fable-chat

Read the review (`git show origin/review/fable-chat:review.md`) and its probes (`probes/chat-safety.probe.test.ts`, 15 failing tests):
each probe becomes a real test in `packages/server/test/` as it passes. Five PRs, in this order, each from main on its own branch.
PRs 1-3 touch stored data or safety: full lane (`full-e2e` label, an independent review), effort xhigh. PRs 4-5: targeted, high.
Anything touching `lobby-do.ts` starts after #1194 merges.

## ERIC, Dec 3 (replaces the calls below where they differ): "go cheap for chat"
- Typed lines in a 50 v 50 go to the team only (yes).
- **Chat is kept a day at most**, everywhere (every typed line, server side, 24 h, then gone).
- **A report holds the reported player's last day of lines** (with the lines around them) and sends them to Claude for a quick scan
  (claude-opus-5-5 through the Anthropic SDK, from the Worker; the key is Eric's, a Worker secret `ANTHROPIC_API_KEY`; about 3 cents a
  report). Claude returns a recommendation (no action / mute 30 / 90 / 180 days / indefinite, with the lines it rests on) to the
  moderator's queue; a person applies it. Held lines are deleted when the report is closed (or after 30 days). The privacy page says so.
- **No account bans for chat:** a chat mute (can't send typed lines) for 30, 90, 180 days or indefinite. It follows the account and
  survives deleting it (a hashed email record). Earned typing (account age and games before typing to strangers) stays: it's cheap and
  it's what makes a new account a poor way round a mute.
- **Names: a much bigger list of disallowed names and phrases** (the slur list plus self-harm, sexual, contact-handle and staff words,
  generated across the filter's look-alike spellings), the same list for chat and names; reserved staff words; invisible and
  direction-override characters refused; a moderator's reset the player can't undo. Mind innocent names (a list that's too broad
  blocks "Kyson"): test the list against a few thousand common names. Drop the rename cooldown unless it's one line.
- Defaults stay on (invites from everyone, online status on).
So PRs 1, 2 and 4 merge into: (1) the shared path with the 24 h store, report → hold → Claude scan → moderator, mutes, pause switch,
repeat rule, earned typing, team-only in 50 v 50; (2) the list for names and chat, staff words, characters, the moderator's reset.
PR 3 keeps only block on the server and mute that survives deletion; PR 5 (promises) as before.

## ERIC, Dec 3, later (replaces the report and mute lines above): no human in the loop
- **A report:** the reported player's last day of lines (and the lines around them) go to **Claude Haiku 5.5** (`claude-haiku-5-5`), which
  lists the lines it's very sure are abuse and the ones it isn't sure about. That list (with the lines) goes to **Claude Opus 5.5**
  (`claude-opus-5-5`), which decides: clear, or a confirmed bad chat. No person decides.
- **The mute is set by count, never by severity:** the 1st confirmed bad chat mutes typed chat for 1 day, the 2nd 30 days, then 90,
  180, and indefinite (settings.ts, one list). A mute stops sending typed lines only; nothing else about the account changes.
- **On a decision:** a Discord post (the alerts webhook), a row in a history log on the admin page (`/admin`): who, when, the count, the
  mute, Opus's reason, and a small saved text file of the lines in question (R2 or a D1 text column, whichever is less code). Everything
  else held for the report is erased.
- **Director's calls around it:** the muted player sees the mute's length and the lines it rests on (Terms and Privacy say how chat is
  judged); the admin row has an Undo (it also takes one off the count) and an "Appeal" from the player lands there for Eric. Reports are
  rate-limited per reporter and per reported player, so false reports cost little. A model call that fails or refuses leaves the report
  open and retries later; it never mutes. Both calls through the Anthropic SDK from the Worker (`ANTHROPIC_API_KEY`, Eric's).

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
