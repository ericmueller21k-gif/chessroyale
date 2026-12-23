# Auto chess: invite a friend

Eric's order: after the start screen, a player can invite a friend to a game of Auto chess. Admins and beta testers only, on both sides, as the mode itself.

**What a player sees**
- On the start, the empty platform says "Invite a friend" with a "+" (it said "Opponent"). The whole platform opens the friends sheet; an offline friend's Invite is greyed.
- Then "Waiting for" and the friend's name, with the clock and Cancel. Nothing moves, and a long name is shown whole.
- The friend gets the usual box: "Ann invited you to play Auto chess", Decline and Accept. Accept opens the game.
- Answers, under "Invite a friend": "Bo declined.", "Bo didn't answer." (10 minutes), or "They can't take this invite right now." for every refusal.
- Play again after a friend's game invites that friend, never a stranger. If both press it, even at the same moment, they meet.
- **Also changed:** accepting any friend's invite during a bot game of Auto chess now asks before it leaves: "This game ends, and nothing from it is recorded." Against a person: "You lose this game. It doesn't change your rank or coins." If the game ends while the question is open: "This game is over, and nothing from it is recorded."
- **Every kind of friend invite:** a declined invite counts for the 30-second wait. One used by joining doesn't.
- **It pays nothing,** as a found game: no rank, rating, coins, XP or crates.

**How it works:** the invite is a search only those two can enter, by a code the server makes, so cancel, a late answer, a reload and a second tab follow the queue's own rules. The friend gets in only while the sender's search is in line, so a late Accept says "That invite has ended." An app whose answer was lost asks again and gets the same game or ticket. Both players are checked at the invite and again at Accept: let in, and still friends. Refusals share one text and take at least 0.7 s.

**Stored data:** the `invites` table gets a new kind, "autochess" (no schema change). A stored game may carry one new optional mark, `invited`. Docs: `docs/areas/autochess.md`, `docs/decisions/2026-12-23-autochess-invite.md`.

**Known limits**
- If the sender's phone sleeps or they switch apps for about 15 seconds, the invite ends, and the friend's box goes.
- Canceled or declined, the same friend can't be invited again for 30 seconds; the sheet shows "Invited", greyed.
- In a bot game, the friend may see the box up to a minute late.

**Tests:** 8,563 server, app and core unit tests and the friends and Auto chess online browser specs pass on this commit; the home, 1 v 1 and party specs passed on an earlier one. Each of the review's fixes, removed in turn, fails a test. Includes #1710 (boss tests start at Medium).
**Changed checks** (none removed):
- `e2e/autochess-online.spec.ts`: the start's empty side "Opponent" → "Invite a friend"; the Battle Tower invite comes from Cy → Bob (Cy's next invite would now wait); joining a friend, "Leave this game?" → the whole question.
- `packages/app/test/friends.test.ts`: joining tells the server `{ id }` → `{ id, joined: true }`.
- `packages/server/test/crowd-party.test.ts` (L3): an invite right after a decline 200 → 429, then 200 once 30 seconds have passed.

Stills, every key size: branch `stills/autochess-invite` (start in light and dark, waiting in both, declined, the sheet, the friend's box), and the question at three sizes: over a bot game, over a person's, and once the game has ended.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrnmF6AK6nqM9BoaP7
