# Chat report: the review's fixes (Dec 3, 2026)

The review of #1220 found that a busy chat pushed a player's typed lines out before anyone reported them.

- Each room (a lobby or match, a 1 v 1, the global chat) holds each account's newest 10 typed lines of 30 minutes apart from its chat log, at most 300 a room (`FAIRPLAY.reports.roomHold`). The global chat's hold is memory only.
- The reported match's lines come first; other rooms fill the rest. A room that couldn't be read is stored and shown.
- Remove takes only the case's player's line and is logged in `chat_mod_log`.
- A report's words are deleted 180 days after it (`CHAT_MOD.keepDecisionsDays`, the chat decisions' period), and Privacy says so.
