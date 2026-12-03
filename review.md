# Delta review: PR #1220, chat report (`claude/chat-report` at `7e58af58`)

**Verdict: FIX FIRST.** One Must, a hole the N3 fix opened, with a fix of a few lines. The other fixes are real and complete.
The Shoulds can go in this PR or a follow-up: the director decides.

**What I did.** I read the first review (`claude/chat-report-review`, `review.md`), the PR body and the fix commits
`00422ebc` and `6a1ab90c` (the diff against the reviewed head `31f8cfa6`). I traced the holds (lobby, 1 v 1, global chat),
`heldLines`, the repeat-report merge, Remove and its log, the prune, the waiting count, the download and the legal text.
`chat-report.test.ts` passes locally (14 tests). I wrote three probes in `probes/chat-report-delta.probe.test.ts`: copy it into
`packages/server/test/` and run it with vitest. Each states what a moderator or the brief expects, and all three fail on
`7e58af58`. I didn't run the typecheck, the e2e suite or a live server: CI runs those.

## The fixes

- **S1, holds: real, bounded, with a cap that a busy room reaches** (Should 2). `holdTyped` keeps each account's newest 10 of
  30 minutes and at most 300 a room. One account can't grow it: its 11th line drops its oldest. The global hold is memory only
  and `typedSince` falls back to the 50 kept lines after a restart. The 1 v 1 holds at most 20. Lines held are only those the
  room accepted (`typedSay` passed; `chatPost` and `post` never drop a line). Delete account clears the global hold
  (`forgetAccount`); a lobby's and a 1 v 1's go with the room.
- **Reporter scope: holds.** A lobby answers only a reporter with a seat there (`lobby.ts`, `typedLinesFor`), filtered by the
  channel stored with each line (`ch`, from the line's own `lobby`/`to`/`team`, never undefined in a lobby). A 1 v 1 answers
  only the other player. The global chat and the town are rooms everyone reads. Test rooms need `TEST_SWITCHES`.
- **S2, Remove: holds.** `GlobalChat.remove(n, from)` takes only a line whose `from` is the case's player and never a bot's.
  The only caller is the admin page's `line:remove`, which passes the case id from the URL. "removed" writes one
  `chat_mod_log` row (`remove`, `by: admin:…`), which the player's notice ignores (`action IN ('warn','ban')`) and the
  download shows without `by` or `reason`. It clears the waiting count, but only for 180 days (Should 1).
- **S3, the end of a report's words: holds.** `pruneChatMod` runs on the 15-minute schedule (`index.ts:158`) and nulls `line`
  and `lines` 180 days after the report. The review page then says so. Cost is under Nit 4.
- **S4, the match first: holds.** `own` takes the match's newest 10; the other rooms fill what's left.
- **S5, unread rooms: holds** for a room that fails. A match room that has *closed* still reads as "had none" (Nit 2).
- **Old row shape: no migration needed.** `reports.lines` isn't on `main` (the `lines TEXT` there is `chat_picks`), and PR
  branches don't deploy, so no row was ever stored as a bare array outside test databases (Nit 3).
- **Privacy and Terms: match the code.** "the report keeps your recent messages and when you sent them for 180 days" matches
  the prune, which counts from the report. A repeat report adds lines to the same row, so its words can end up to a day sooner,
  never later. "A chat report you made is in it without the other player's words" matches the download
  (`SELECT target, reason, match, at`). The Terms line matches the Report sheet. Both read as plain sentences under
  `docs/rules/writing.md`.
- **N1, N2: done.** The decision note now says "went to the reporter's channel", and the invite row has `fr-name` again.
- **N3: done, and it made the Must.**

## Must

1. **A repeat chat report reads every room and writes to D1 each time, with no limit** (`fairplay.ts:760-764`). Probe P2:
   200 identical requests (same reporter, player and match) make 200 room reads. A repeat returns before the per-day count, so
   `FAIRPLAY.reports.perDay` never applies. Each one is three Durable Object calls (the live hub; the lobby, which rebuilds
   its `LobbyCore` to answer: the first review's N4; and a `DuelGame` made up for the code) plus an `UPDATE reports`. Before N3,
   a repeat cost one D1 read. One signed-in account, or a few, can now put calls into a running 50 v 50's room at the edge's
   request rate. Those calls wait in line with the match's moves, which goes against "never compromise the game".
   Fix: store when the lines were last read inside the JSON (`HeldReport.readAt`, so the schema doesn't change), and on a repeat
   skip the read and the write when that was less than about a minute ago (`GLOBAL_CHAT.gapMs` × a few). The answer stays
   `{ok, already}` either way.

## Should

1. **A report a moderator answered with a Remove, a warning or a reset is counted as waiting again 180 days later, for good**
   (`alerts.ts:355`, `chat-mod.ts:147`). Probe P1. `chatReportsWaiting` counts a report as answered by an admin row in
   `fairplay_log` or `chat_mod_log` after it. `pruneChatMod` deletes `chat_mod_log` rows 180 days after them, but reports are
   never deleted. Once the row goes, the report counts as waiting again, and the morning digest repeats "N chat reports waiting"
   every day. The moderator can't act on it either, because its words were deleted at the same time. The query also reads every
   chat report ever made, with two subqueries each. Fix both with one bound: count only reports with
   `r.at > now - CHAT_MOD.keepDecisionsDays * DAY` (the `reports_reason` index covers it).
2. **The 300-line cap takes the hold back to the first review's S1 in a busy room** (`settings.ts:6057`,
   `typed-chat.ts:110`). Probe P3: 30 accounts in the global chat, each typing every 6 seconds, fill 300 lines in one minute,
   within the chat's own limit of 5 a second. A line typed two minutes earlier is then gone from both the hold and the 50 kept
   lines, and a report saves "No typed lines held". New accounts cost two minutes each (the chat review's item 5), so a
   harasser can wipe their own record. At an honest 1 line a second, the hold covers 5 minutes of the 30. A 50 v 50 lasts
   longer: 30 typers there fill it too.
   - Global chat (memory only): size the cap to the window, `GLOBAL_CHAT.capCount × typedWindowMs / capWindowMs` = 9,000
     lines, about 1 to 2 MB at most (an 80-character line is a few hundred bytes), small for a Durable Object.
   - Lobby: the per-account rule already bounds it at seats × 10 (1,000 in a 100-seat 50 v 50). To keep it out of the record,
     see Nit 5.
   - At the least, the docs and the PR body shouldn't say "a busy chat doesn't push them out" without the number.

## Nit

1. **Stale comments on the columns** (`accounts.ts:290`, `accounts.ts:294`). They say `lines` is "JSON [{text, at, where, n?}]
   ("[]": none held)" and that both columns are "Kept as the report is". The JSON is now `{lines, unread?}`, and both end after
   180 days.
2. **A match room that had closed reads as "the server had none of theirs from the last 30 minutes"** (`lobby-do.ts:567`,
   `admin.ts:1187`). A lobby closes 15 minutes after its results (`LOBBY_LIFE.lobbyResultsKeepMinutes`), and its room then
   answers `[]`. A report made after that saves no match lines, and the page reads as if the player said nothing there. The
   town's own lines leave after 5 minutes (`TOWN_CHAT.lineMs`), so "30 minutes" overstates there too. Have `reportLines`
   answer `null` for a closed room and show it with the `unread` rooms ("the match had ended and its room had closed").
3. **A pre-fix row (a bare array) shows as "Its words were deleted"** (`admin.ts:1170`). No such row exists in production (see
   above). For a dev or e2e database, `parseHeld` could accept an array as `{lines}` with one line of code. Optional.
4. **The prune reads every old chat report every 15 minutes** (`chat-mod.ts:149`). The `UPDATE` walks `reports_reason` over
   every chat report older than 180 days and reads each row to test `line`/`lines`, even ones already cleared: 96 times a day,
   growing for ever. Add a lower bound (`at >= before - 7 * DAY`; the schedule runs every 15 minutes, so a week is plenty of
   slack). This costs little today.
5. **The lobby hold lives in the lobby record** (`lobby.ts:5377`, `lobby-do.ts:434`). Up to 300 lines (about 45 KB of
   ordinary chat, a few times that with long emoji lines) are now re-stringified by `shape()` on every event and rewritten on
   every persist of a 50 v 50, which happens many times a turn. A separate storage key written only when a typed line comes in
   (as `fair` and `last` already work) keeps match events as they were and would allow a larger cap (Should 2).
6. **Unread wording** (`admin.ts`, `heldLinesHtml`): three rooms read "the global chat or the town square or match ABCDE". Join
   them as "the global chat, the town square or match ABCDE". This is the moderator's page.

## Probes

`probes/chat-report-delta.probe.test.ts` (copy into `packages/server/test/`):
- P1, Should 1: a Remove answers a report; after `pruneChatMod` at 181 days, `chatReportsWaiting` is 1 again.
- P2, Must 1: 200 repeat reports make 200 room reads (expected at most `perDay`, 20).
- P3, Should 2: 300 lines from 30 accounts in one minute empty the troll's held line from two minutes before.
