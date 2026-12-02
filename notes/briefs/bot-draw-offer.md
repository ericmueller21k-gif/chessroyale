# A draw offered to a bot locks the game. Opus, high (game logic). About 1 h

Eric, Dec 2: "I just offered a draw against a bot, like one of the boss's bots, and it's just sitting here doing nothing. Like I'm
completely locked out of the game while I wait for it to accept a draw that it can't accept." Likely a town bot or a boss's sidekick
(Play <name> (bot) at a table: the 1 v 1 game in `packages/app/src/duel.ts` with a bot on the other side; core's `offerDraw`/`canOfferDraw`),
or any other game where a bot is the opponent and the draw offer is shown (residents in ranked too: check them).
Branch `claude/bot-draw-offer` from main. Read CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/eric.md`, the 1 v 1 and town area pages.
1. Reproduce it (an e2e or unit test that fails now: offer a draw to a town bot and a sidekick; the game must go on).
2. Fix at the cause: (a) a bot answers a draw offer within about a second, as a person might: accept when the position is drawish by
   the engine it already uses (|eval| small, or few pieces and level), otherwise decline, with the "declined" shown as a person's is; (b) an
   offer waiting for an answer never blocks the player's moves, clock or menu (whoever the opponent is: if that's the bug, fix it for people
   too). Residents in ranked: same rule, server-side if they run there; say what you found.
3. Settings for the accept rule's numbers. One check in the town bot's existing spec (offer, declined, a move is still playable) and unit
   tests for the rule. Area page, decision note (five lines). Lane: targeted. Push `notes/pr-body.md` (checks changed old → new);
   four-line report. Don't open a PR or wait on CI. Commits end only with `Claude-Session: <your session URL>`.
