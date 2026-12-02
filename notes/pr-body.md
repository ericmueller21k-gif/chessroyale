A draw offered to a bot never leaves the game stuck (Eric, Dec 2). Lane: targeted.

**What we found.** The bot game (`BotDuel`: the queue's bot, town bots and sidekicks) did answer an offer, after 0.7 to 1.5 s, but a
decline showed nothing: "Draw offered" just went away. And a bot whose engine erred or hung never moved again (its `think` kept the ply
and never retried), which looks exactly like a game locked waiting on the bot. Residents in ranked already answer every offer in 1 to
4 s on their host; left as they are.

**What changed**
- The bot answers from its ticker `RANKED_1V1.bot.draw.answerMs` (0.6 to 1.1 s) after your offer, by `botTakesDraw`
  (`packages/chess/src/duel/bot-draw.ts`) on its Stockfish's quick look, or the material when the look isn't back in time. Clearly
  worse: it takes it at any point. Level or worse past ply 30: it takes it. About level with 4 or fewer pieces: it takes it. Otherwise
  it declines, so it plays on in the opening. All numbers in `RANKED_1V1.bot.draw`.
- An engine move that fails or hangs gives way to a random legal move after `bot.stallMs` (4 s past the think).
- Player-visible: a declined or lapsed offer, from a bot or a person, says "<name> declined the draw" in the offer's place until your
  next move; then "Offer a draw" shows greyed as before.
- Docs: `docs/areas/ranked.md` ("The bot game"), `docs/areas/town-square.md`, `docs/decisions/2026-12-02-bot-draw-offer.md`.

**Tests**
- New: `packages/chess/test/duel-bot-draw.test.ts` (the rule), `packages/app/test/bot-draw-offer.test.ts` (a town bot and a sidekick
  answer in time and your move plays; a bot clearly worse accepts; no look in time falls back to material; an erring or hung engine
  still moves: this one fails on the old code).
- `e2e/town.spec.ts`: the town bot and sidekick games now offer a draw first (`playAndResign(..., { offer: true })`): declined shown,
  a move plays, the offer greyed. Passed locally, phone and desktop.
- Changed check, `e2e/ranked-1v1.spec.ts` ("a declined offer, then a draw both agree to"): old: after Black declines, White's
  `.dv-draw-sent` is gone and "Offer a draw" greyed at once. New: White's `.dv-draw-sent` reads "Bo Draw declined the draw" (or Ann's)
  until White's next move, then it's gone and "Offer a draw" greyed. Passed locally.
- No guard test for Eric's rules changed or removed.
