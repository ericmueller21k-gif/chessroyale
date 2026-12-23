# Auto chess: invite a friend

Eric's order: after the start screen, a player can invite a friend to a game of Auto chess. Admins and beta testers only, on both sides, as the mode itself.

**What a player sees**
- On the start, the empty platform says "Invite a friend" with a "+" (it said "Opponent"). The whole platform opens the friends sheet; an offline friend's Invite is greyed.
- Then "Waiting for" and the friend's name, with the clock and Cancel. Nothing moves, and a long name is shown whole.
- The friend gets the usual box: "Ann invited you to play Auto chess", Decline and Accept. Accept opens the game.
- Answers, under "Invite a friend": "Bo declined.", "Bo didn't answer." (10 minutes), or "They can't take this invite right now." for every refusal.
- Play again after a friend's game invites that friend, never a stranger. If both press it, they meet.
- **Also changed:** accepting any friend's invite during a bot game of Auto chess now asks before it leaves.
- **It pays nothing,** as a found game: no rank, rating, coins, XP or crates.

**How it works:** the invite is a search only those two can enter, by a code the server makes, so cancel, a late answer, a reload and a second tab follow the queue's own rules. The friend gets in only while the sender's search is in line, so a late Accept says "That invite has ended." Both players are checked at the invite and again at Accept. Refusals share one text and take at least 0.7 s.

**Stored data:** the `invites` table gets a new kind, "autochess" (no schema change). A stored game may carry one new optional mark, `invited`. Docs: `docs/areas/autochess.md`, `docs/decisions/2026-12-23-autochess-invite.md`.

**Known limits**
- If the sender's phone sleeps or they switch apps for about 15 seconds, the invite ends.
- Canceled, the same friend can't be invited again for 30 seconds; the sheet shows "Invited", greyed.
- In a bot game, the friend may see the box up to a minute late.

**Tests:** 8,512 unit tests passed before the last merge of main; Auto chess's online spec and the friends spec passed too, and the online spec again after it (phone). New: three queue tests, four route tests, and one browser test of the whole path. Each of 14 server guards, removed in turn, fails a test.
**Changed checks:** `e2e/autochess-online.spec.ts`, the start: the empty side reads "Opponent" → "Invite a friend". None removed.

Stills, every key size: branch `stills/autochess-invite` (start in light and dark, waiting, declined, the sheet, the friend's box).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrnmF6AK6nqM9BoaP7
