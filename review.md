# Review: PR #1220, chat report (`claude/chat-report` at `cfe51ac8`)

**Verdict: SHIP.** No Must findings. All six checks hold. The Shoulds can go in this PR or a follow-up: the director decides.

Since this review, the branch moved to `31f8cfa6` by merging main (#1211's word list and the name hold). The report code
(`chat-report.ts`, the report path in `api.ts`, `reportPlayer`, `line:remove`, the column and the index) is unchanged, so the
findings hold for that head too.

**What I did.** I read the brief, the PR body, the chat review of Dec 3 and the whole diff. I traced every path a report takes:
`api.ts`, `chat-report.ts`, `fairplay.ts reportPlayer`, the hub, the lobby, the 1 v 1, admin, alerts and account-data.
`chat-report.test.ts`, `duel-room.test.ts`, `alerts.test.ts` and `account-data.test.ts` pass locally (72 tests). I wrote three
probes in `probes/chat-report.probe.test.ts`. Copy the file into `packages/server/test/` and run it with vitest. Each probe states
what the brief or the decision note expects, and all three fail on the PR head. I didn't run a live server, the e2e suite or the
typecheck: CI runs those.

## The six checks

1. **The words come from the server, and the reporter learns nothing: holds.** The request's words are never read.
   `heldLines` reads the global chat's and the town's kept lines by `from === target` (bots and `sys` lines left out). A match's
   lines are read by code only when the reporter's account has a seat in that lobby (`lobby.ts:5011`) or is the other 1 v 1 player
   (`duel-room.ts:570`). Team lines go only to the reporter's side. Seat ids (`p${++counter}`) are never reused, so `typedBy`
   can't credit one account's lines to another. The answer is the same `{ok, already?, message}` whether or not lines were held,
   and the reporter's data download has no `lines`. One soft spot is under Nit 1.
2. **Memory and cost: holds.** No D1 write per chat line: the only write is the report's row, after the duplicate and daily
   checks (`fairplay.ts:747`). `typedBy` is one entry per seat. The global chat's `gone` list keeps at most `GLOBAL_CHAT.keep`.
   Room logs keep their existing caps (60 lines) and close with the room. Nothing grows without a bound. Each chat report makes
   up to 3 Durable Object calls, at most 20 reports a day per reporter. The waiting count reads every chat report ever kept, but it
   runs only when a new one comes in and once a day for the digest, through `reports_reason`.
3. **Migration, delete, download and Privacy: they hold, with one Should.** `reports.lines TEXT` is added through `COLUMNS`
   (`ALTER TABLE … ADD COLUMN`, NULL on old rows). `reports_reason` is `CREATE INDEX IF NOT EXISTS` on columns that already
   exist. Both change `SCHEMA_VERSION`, so each runs once. Delete account already removes every row where the player is the
   reporter or the reported player, `lines` included. The download leaves the column out. Privacy's two new sentences match the
   code. What Privacy doesn't say is how long a report keeps the words: see Should 3.
4. **Remove on a global line: holds, with one Should.** Only an admin page session can post `line:remove`: the reviewer token
   is API-only, and the session cookie is SameSite=Lax with the origin checked. `gone` reaches every open app (`linesSince`,
   `GlobalChatStore`), and too-young readers get the numbers but no words. A name reset and Delete account drop only
   `from === id && !bot`, so they can't take the wrong lines. Remove doesn't check whose line it takes and isn't logged: Should 2.
5. **Discord: holds.** The message is only "💬 **N chat reports waiting** for a moderator." with the review page's link. It's a
   `quiet` post (`allowed_mentions: {parse: []}`), it goes out at most once per 15-minute check and only when a newer chat report
   exists, and its state is saved in D1. The digest's line says the same.
6. **Guests and too-young devices; names: holds.** The server refuses a chat report from a guest or from a device with
   `hc_age=under` (403). The sheet shows the reason greyed with a reason line for both, as "Nothing hidden" asks. I spot-checked
   the global chat, match chat, the 50 v 50, the lobby, the queue, 1 v 1, Friends and the town: each opens the profile, and the
   profile's ••• menu has Report. The invite toast now opens it too.

## Must

None.

## Should

1. **A busy match loses the reported lines within minutes** (`settings.ts:4574`, `QUICK_CHAT.logSize: 60`; `lobby.ts:5019`).
   A match's lines come from the room's chat log. That log keeps 60 lines shared by everyone's quick and typed lines. Probe 2:
   in a 6-player lobby, one typed line is gone after 60 more lines (5 minutes of chat), well inside the 30-minute window. In a
   100-player 50 v 50, the brief's main case, a report made from the results screen will often save "No typed lines held".
   Cheapest fix: keep typed lines in their own server-only ring per room (for example the last 100, about 10 KB in the record),
   so quick lines don't push them out.
2. **Remove takes any global line by number and leaves no record** (`admin.ts:768`, `global-chat.ts:241`,
   `live-hub.ts:243`). Probe 3: on player X's case page, an `n` that names player Y's line removes Y's line. An `n` can go stale if
   the chat's count ever restarts (a lost store). Under the test switches (e2e, the `loadtest` env), a test room's `n` is used on
   the real chat. Pass the case's player id and remove only a line `from` that player (two lines of code). Log the Remove in
   `chat_mod_log` with `by`, so there's a record of who took what down. Then a Remove also counts as "acted on" in
   `chatReportsWaiting`. Today a moderator who removes the line still sees the report counted as waiting.
3. **Privacy doesn't say how long a report keeps the words, and nothing ends it** (`Legal.tsx:234`, `Legal.tsx:261`). The chat
   item gives a time for everything except a report's copy. The fair-play item says reports are kept "until you delete your
   account", so up to 10 of a player's messages stay for years after a moderator has dealt with the report. This was already true
   of the town's `line`, but this PR extends it to every room. The legal call is ours to make, so I recommend an end: clear `lines`
   and `line` `CHAT_MOD.keepDecisionsDays` days after the report, or after a person's decision on the case. Say it in the chat
   item: "If someone reports your chat, the report keeps your recent messages for N days, for a moderator to read."
4. **The newest 10 can drop the lines the report is about** (`chat-report.ts:76`). The 10 newest are picked across all rooms.
   Suppose a player harasses someone in a match, then posts 10 harmless lines in the global chat. The report keeps only the global
   lines. Keep the report's own room first (the match's lines when there's a code), or cap each room's share.
5. **A failed room read is shown as "the server had none"** (`chat-report.ts:65`, `admin.ts:1143`). If the hub or a room
   doesn't answer, `heldLines` quietly uses fewer sources. `[]` is then stored, and the moderator reads "No typed lines held: the
   server had none of theirs from the last 30 minutes", which reads as a baseless report. Store which rooms were read, or mark
   the list as partial, and word the page to match.

## Nit

1. **The decision note says "only those that reached the reporter"** (`docs/decisions/2026-12-03-chat-report.md:7`). The code
   checks the reporter's channel, not what reached them. Probe 1: a reporter who turned typed lines off still gets the line
   attached. It leaks nothing, because the reporter never sees it. Either change the note to "that went to the reporter's
   channel", or add the lobby's `c.off` / `hearsTyped` check, without mute: a mute must not hide the lines that came before it.
2. **The invite row's name lost `class="fr-name"`** (`Friends.tsx:209`): it isn't bold and no longer ends with an ellipsis. It's a
   player-visible change the PR body doesn't list. Restore the class or list the change.
3. **Repeat chat reports outside a match** (`fairplay.ts:742`). A second chat report about the same player on the same day
   answers "already reported", and their newer lines aren't kept. Consider adding the newly held lines to that day's report.
4. **The lobby rebuilds the whole match to answer** (`lobby-do.ts:511`): `this.core()` restores the `MatchRunner` (100
   players in a 50 v 50) only to read the chat. Reports are rare, so this is fine for now. `typedLinesFor` needs only `record.chat`,
   `accounts` and each seat's color.
