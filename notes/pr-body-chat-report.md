## Report what a player typed, from their profile: the server's lines, the review page's Remove, an alert

Eric, Dec 3: "add a report button there with chat as an option". Brief `notes/briefs/chat-report-everywhere.md`. **Lane: full** (stored data, fair play, the server): **label `full-e2e`**. Review (SHIP) on `claude/chat-report-review`; its S1–S5, N1–N3 are fixed here (N4 left: fine while reports are rare).

### What changed for players and moderators
- **The Report sheet** has "Something they typed in chat" (third, before "Something else"), greyed for a guest ("Sign in to report something a player typed in chat.") or a device marked too young ("Reporting chat is for accounts 13 and older.").
- **The report keeps the server's words, never the reporter's:** the player's last 10 typed lines of 30 minutes (`FAIRPLAY.reports.typedLines`, `typedWindowMs`), the reported match's own first (only those that went to the reporter's channel), then the newest from the global chat and the town. Each room (a lobby or match, a 1 v 1, the global chat) holds each account's newest 10 typed lines apart from its chat log, at most 300 a room (`roomHold`), so a busy chat doesn't push them out; no D1 write per line. A room that couldn't be read is stored as such. A second chat report the same day (or match) adds the newer lines, up to 30 (`typedKeep`). Counted apart from the other reasons.
- **Stored data:** D1 `reports.lines` (JSON `{lines, unread?}`, added through `COLUMNS`) and an index `reports_reason (reason, at)`. A report's words (`lines`, and a town line's `line`) are deleted `CHAT_MOD.keepDecisionsDays` (180) days after it, with the chat decisions' prune; the report stays. The reporter's download leaves the words out.
- **Review page:** each line with when and where; "No typed lines held", or which room the server couldn't read; "Its words were deleted 180 days after the report." **Remove** on a global chat line takes only the case's player's line ("That line isn't this player's, so it stays.") and is logged in `chat_mod_log` ("a global chat line removed"), which also answers the report. The global chat's `gone` list makes every open app drop it. The automated reviewer gets no words and can't clear a case with a chat report.
- **Alert:** "💬 **N chat reports waiting** for a moderator." with the review page's link, never the words; the morning digest repeats it while any wait.
- **Names:** every shown name reaches Report through the profile (global, match and lobby chat, the 50 v 50 standings, lobby lists, the queue, 1 v 1, friends, the town). Fixed: the invite toast's name now opens the profile.
- **Privacy:** "If someone reports your chat, the report keeps your recent messages and when you sent them for 180 days, so a moderator can read them." and "A chat report you made is in it without the other player's words." Terms: "To report a town square message, tap it. To report a player, or something they typed in another chat, tap their name and use Report on their profile." The internal handbook is regenerated; the players' Handbook still holds.
- Docs: `docs/areas/chat.md`, `docs/areas/fairplay.md`, `docs/fairplay-reviewer.md`, `docs/decisions/2026-12-03-chat-report.md`, `docs/decisions/2026-12-03-chat-report-review.md`.

### Changed checks (old → new)
- `packages/server/test/town-chat.test.ts`, "Report on a line": the three old reasons → the four with "Something they typed in chat".
- `packages/server/test/account-data.test.ts`, the pinned columns: `reports` gains `lines`.
- `e2e/town-chat.spec.ts`, "the privacy page and the terms…": the two old Privacy sentences → the two above.
- None guards a rule in `docs/rules/eric.md`.
- Added: `packages/server/test/chat-report.test.ts` (14 tests: the review's probes are real tests now: the holds in a busy lobby and global chat (S1), Remove only the case's line and its log (S2), the words' end (S3), the match first (S4), an unread room stored and shown (S5), the channel and not chat settings deciding (N1), a repeat report's newer lines (N3)); one test each in `duel-room.test.ts` (with the 1 v 1's hold), `alerts.test.ts` and the app's `global-chat.test.ts`; one expectation in `internal-handbook.test.ts`; one test in `e2e/chat-mod.spec.ts` (Ann reports what Bo typed in a private lobby; the moderator's page shows it "in match CODE").

### Tests
`npm run typecheck` is clean. Vitest on packages/server, app and core passed (401 files, 6,113 tests). On phone, `e2e/chat-mod.spec.ts` (both tests) and town-chat's Privacy test passed. Stills are on branch `stills/chat-report` (the sheet, the review page's row); this round changed neither.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsdUfedmAugUYBSHmZ
