# "Est. rating" counts only the moves made while the game was open

A new player's won boss battle showed an "Est. rating" far above their play. In a won game almost any move gives nothing away, and all
those moves counted.

**What players see, on a boss battle's result page only:**
- "Est. rating" counts the moves where the best move left you a 10% to 90% chance (`EST_RATING` in settings.ts). With fewer than 3 of
  them it shows "—". One test game goes from 3364 to 2006.
- **Removed: the numbers in "Most dangerous players this match".** The names, their order and the row sizes stay. Those numbers count
  every move, so yours could differ from your Est. rating on the same page. The 50 v 50 and Classic keep theirs.

**Still high:** Stockfish set to 1500 now reads about 1,900 (the median of 12 test games), down from about 2,700.

**Online:** the reveal has one new optional yes/no, `decided` (the game was already won or lost before the move). It's worked out on the
server with the boss's rules in, and sent with the reveal and with your own moves after a reload. An old page ignores it. A match or page
without it shows today's number.

Nothing moves on the page: the list, its rows, the review and the buttons have the same boxes with and without the numbers in all eight
key sizes, with the chat and without. Sheet: `stills/small-clarity`, `est-key-sizes.png`.

**Checks changed:** none changed or removed. Added to:
- `rating.test.ts`: a real won game, 3364 before and 2006 after; both limits; "—" under 3 open moves; the old number without `decided`.
- `crowd-midgame-net.test.ts`, `crowd-midgame.test.ts`, `boss-powers-lobby.test.ts`: a reload gives the same number, a boss's rules
  count, and a match kept without `decided` still loads.
- `boss-result.spec.ts`: three names, no numbers, and Est. rating shown.

**Tests run:** typecheck of core, chess, sim, app, server and e2e; those four unit files; six solo unit files; the `boss-result.spec.ts`
test on the computer. All green.

**Lane:** targeted (the director). It adds an optional field to `protocol.ts`, so the impact map hints at the full lane.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtv1MdFXphBqG55r5w
