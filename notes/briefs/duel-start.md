# 1 v 1: the vote's result, a 5-second countdown, and your lines from your pawn. Opus, xhigh (the duel room's timing, the
# protocol, the chat relay). Targeted lane plus an independent review (the director's call: protocol + timing).

Eric, Dec 13, playing a ranked 1 v 1 (his words, trimmed): "he voted the left, I voted the right. So then it obviously defaults to the
middle… it should flash the middle one green and then it should say which one while still on that voting screen. And then before the game
starts, I think there should be a 5-second countdown timer in the middle… nothing super fancy, maybe just black text… small to big or big
to small… like Dash's timer, but a little smaller in the middle… and then you have underneath you… boxes of your short text that you can
send, like good luck, have fun… those are things that you get to choose from your locker… I have lines 10 out of 10… change it… 7's
fine… it should show like 7 things kind of on the lower side of the board, like above where your pawns would sit… you click one of those
and then it says it, not in the actual chat box, but… your pawn sort of says it, like when you're in the town… if they say something,
it comes out of their pawn as a text box as well." On ties he asked for a 3-second roulette "in those cases where it has to randomly
pick", reusing the 50 v 50 vote pick's sound and colors.

The director's reading and calls (record each in docs/decisions/):
1. **The vote's result, on the vote screen.** The rule never picks at random (`votedControl`, docs/areas/ranked.md "the vote"): the same
   pick → that control; Bullet v Rapid → Blitz 3+2; neighbors → the one between (Bullet 2+1, Blitz 5+3); one pick → it; none → Blitz 3+2.
   So no roulette (Eric's random case doesn't exist; the rule stays). At the close: the zone the result belongs to (its name's speed:
   2+1 → Bullet, 5+3 → Blitz) flashes green, reusing the 50 v 50 vote pick's sound and green, and the line says the control
   ("Blitz 3+2"), in place of today's "Timer: …" overlay. Both pawns stay on the board.
2. **The countdown:** 5 s, big black (white in dark) digits in the board's middle, each shrinking from big to small, reusing Dash's timer
   effect (find it; smaller). Then play starts as today. Server: the room's start (White's first-move window) moves back by the flash
   and the countdown (`overlayMs` grows to cover both, or a new setting `countdownMs`: settings.ts RANKED_1V1, one place). The bot game
   and the residents' duels use the same rules: check they still start right. Abort during the countdown stays a dodge, as during the
   overlay now.
3. **Your lines:** `CHAT.maxLines` 10 → 7 and `defaultLines` trimmed to 7 (drop the last three: "trust-crowd", "defend-king",
   "go-mate" are crowd lines; keep good-luck, have-fun, nice-move, wow, oops, gg, thanks). A stored pick list longer than 7 is read as its
   first 7 (no migration unless one is truly needed; the server's check takes 7). The profile shows "n of 7".
   During the vote's result and the countdown, your 7 lines show as small buttons along your side of the board (above your pawns' row,
   on your half; never over the vote zones). A tap: your dressed pawn says it in a speech bubble, the town's bubble look (reuse it). The
   other player sees it from your pawn. It goes through the game chat's relay with its rules: muted, chat off ("Turn on chat") and the
   rate limit hold as for any line (a player with chat off sees no bubbles and their buttons show grayed, nothing hidden). The pawns,
   buttons and bubbles go when play starts. The bot game: the bot may answer one line now and then (reuse the bot's chat picks), or stay
   quiet: your call.
- Key sizes: every one, light and dark, frames of the flash and the countdown (`npm run frames:boss`-style real taps: see
  .claude/LESSONS.md); a figure keeps its size. Area pages: ranked.md, chat.md. e2e: the 1 v 1 specs that cover the vote and start.
- Branch `claude/duel-start` from main; push each step; PR body to notes/pr-body-duel-start.md on claude/director-notes. Report to the
  director (session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message.
Rules: commit messages end with only the Claude-Session line; never force-push or rebase a pushed branch; never print env vars or secrets.
