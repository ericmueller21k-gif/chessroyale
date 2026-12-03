# Report a player's chat from anywhere (Eric, Dec 3)

Read `notes/briefs/rules-common.md` first and follow it. Agent: social. Effort xhigh (fair play, stored data, server). Full lane:
add the `full-e2e` label is the director's job; you push and report.

Branch: `claude/chat-report` from origin/main.

## Eric's words (Dec 3, answering "turn typed chat off outside the town?")
"keep it on, apply our new word filter to chat if it's easy enough to do, we just need to add report options for a players name
everywhere you can just click their name and report right? If it just takes you to their profile we can just add a report button
their with chat as an option no?"

So typed chat stays on everywhere (no CHAT_TYPED change). The word-list side goes to #1211 (claude/chat-names-2), not here.

## The job
1. **A "Chat" reason on the profile's Report sheet** (`FAIRPLAY.reports.reasons`, settings.ts ~5890; the profile's existing
   Report button). Wording per docs/rules/writing.md; e.g. "Something they typed".
2. **The report carries the words, from the server's copy, never the reporter's.** The town already does this (`town-chat-api.ts`,
   `reportPlayer(..., line)`, `ReportedLine`). Do the same for every room with typed lines: the global chat, a lobby/match's chat
   (Crowd, private lobbies, raids, Ranked 1 v 1). With reason "Chat", the server attaches the reported player's recent typed lines
   it still holds (each room keeps them in memory already; keep the window short, e.g. their last 10 lines in the last 30 min,
   settings.ts). A report from a profile opened mid-match passes the match code, as it does now. If the server holds no lines,
   the report still saves, marked "no lines held". Pick the least-cost design (no D1 write per chat line); write the call down.
3. **Every name you can tap reaches Report.** Check each place a typed line or a name shows (global chat, match chat, the 50 v 50
   standings, lobby lists, 1 v 1, friends, invites): tapping the name opens the menu or profile with Report. List what you found
   and fix any that don't. Guests and too-young devices see no Report (as today).
4. **The moderator sees and acts.** The review page (`/admin/fairplay`, a player's page) shows the reported lines. Add a Remove
   for a global chat line (the town has one, `api.ts:1004`): it drops the line from the room for everyone.
5. **An alert.** A "Chat" report posts one short line to the existing ALERT_WEBHOOK digest/Discord path (no new secret), batched
   if it's already a digest. Never the words in Discord: just "N chat reports waiting" and the link.
6. **Promises true.** Privacy: "If someone reports a message, the report keeps its words" now holds everywhere; update Privacy,
   Terms ("a moderator can take a message down") and the Handbook's chat line only where they'd be untrue. Update
   `docs/areas/chat.md` and `docs/areas/fairplay.md`. Decision note in docs/decisions/.

Out of scope (the review's other items, later): block on the server, chat-ban by device, earned typing, rename cooldown.

Background: `notes/reviews/chat-review-dec3.md` (a fresh review of chat safety; items 1 and 7 are this job).

## Checks
Unit tests for the report carrying the server's lines (global and a lobby) and for a fabricated line being ignored; one e2e step
(report a typed line in a lobby from the profile; the review page shows it). Typecheck. Hand-off per rules-common.
