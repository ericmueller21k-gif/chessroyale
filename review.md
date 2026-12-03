# Squads, reviewed from outside (Dec 3, 2026; `main` at `0a076cac`)

Paths are under `packages/server/src/` unless they say otherwise. Probes are in `probes/`: copy them into
`packages/server/test/` and run `npx vitest run`. All six were run and fail today; each states the property that should hold.

I looked for a double payment and found none: XP, coins, crates and the results row are each keyed by lobby and account, and a
retry pays nothing more. The holes are in what the server trusts and what it sends.

## 1. The gaping issues, worst first

**1. Any player can work out the lobby's seed, and with it every "random" draw.** The seed is one `Uint32`
(`squads-do.ts:377`), the generator is public (`chess/src/squads/lobby.ts:14`), and the "vote" message sends every bot's vote
time, to the millisecond, before it is cast (`squads-lobby.ts:1075`, `:1098`). Three or four of those times single out one
seed in 2^32. The probe recovers it from one client's messages, then predicts the bracket before it is drawn and 20 of 20 Pairs
coins (`match.ts:1201`). Knowing the coin, the stronger partner decides every move, and same-move tokens mean nothing. The
final's tie coin, the tiebreak coin, the timeout moves and the bots' draws fall the same way. Measured: 5 M seeds a second in
plain JavaScript, so 14 minutes on one core, under 4 on four workers, seconds natively; the first vote opens a whole Relay
round before the first Pairs coin. Probe: `probe-squads-seed.test.ts`.

**2. A bot plays whatever one fast device tells it.** `cleanTop` accepts a single legal move scored 1.0
(`squads-bots.ts:19`). A lone answer stands 400 ms after it arrives (`squads-lobby.ts:2721`), and a made-up answer always
arrives first. A wrong answer costs a strike kept in the lobby's record and a `console.log` (`:2642`). Two strikes bench the
device for that lobby only, so the account does it again in the next one. Probe 2a: the bot plays the one move the device
named.
Two accounts that send the same made-up answer are "agreed" (`:2692`): the engine server is never asked, no squad is marked
`unvouched`, and placement coins (and the Squads rank, once on) pay in full. The second account gets into the same lobby
easily, because anyone signed in who has the code takes a seat with no ticket (`index.ts:578`, `squads-lobby.ts:796`). Where
those two are the only people, they move every bot. The same answers write other players' fair-play records (`:1978`).
Probe 2b.

**3. One socket can stall a lobby for all 32.** The lobby's object has no limit on messages. Every message stores the whole
lobby record (`squads-do.ts:499`), and `sync` re-sends everything (`squads-lobby.ts:914`): 1,000 nine-byte messages bring back
6,000 messages and 12.4 MB, with 1,000 storage writes, while the alarm and everyone's moves wait behind them and can then be
refused as late. Sockets are accepted before `hello`, from guests and banned accounts too, and never timed out
(`squads-do.ts:416`). Each one slows every send, because `socketsOf` reads every socket's attachment per player per message
(`:159`). The per-IP limit is 10,000 requests a minute. Probe 5.

**4. Seats held for a party never lapse.** A solo promise ends after 20 s; a party's ends only at the fill
(`squads-lobby.ts:748`). A Squads party's Cancel leaves its ticket in the matchmaker's line (`squads-party.ts:281` drops it for
50 v 50 only), and one account may sit in a party four times (`:314`). By the code, one account pressing queue and cancel can
fill each filling lobby with seats nobody takes, pushing real players into new lobbies with bots. Probe 6 shows the lobby's
half (eight unused passes shut it until the fill); the matchmaker's half I read but did not run.

**5. A party seated in the last seconds before the fill is split.** The matchmaker seats a party until 2 s before the fill
(`squads-lobby.ts:730`). A member whose "placed" message, socket and `hello` take longer is told "This match has already
started." (`:789`) while their friends play. 50 v 50's party checks its hold against the fill; Squads' does not. Probe 3.

**6. A party's seat can't be taken back or freed.** A member who closes the tab stays a member. The same account on another
device gets "This party is full.", and so does a fifth friend. A Squads party has no kick (`squads-party.ts:411`). It lasts
until everyone has been gone an hour. Probe 4.

Smaller: a seat a bot played all tournament pays its crate if its owner sends `reclaim` before the placement (`:2274`,
`:2188`). Leaving during the votes costs nothing, after you have seen your squad (`:2329`). One person alone with bots who
drops for two minutes has the tournament ended as a loss (`:2369`), which is harsh on a phone.

## 2. Promised, not done

- Handbook, "Chess first": "Every move in 50 v 50 and Squads is a real chess move. Both are ranked"
  (`app/src/handbook/content.ts:171`). Squads rows are written `ranked: false` (`squads-do.ts:1198`), and
  `MODE_RANKS_LIVE.squads` is `false` (`settings.ts:4136`).
- Handbook: "a coin decides whose move is played" (`:265`). It is a fixed function of a seed players can find.
- Handbook, crates (`:395`): "You earn both as you play … and in Squads." Squads pays one crate to 1st and 2nd, for 5 lobbies
  a day, and never a key. A player learns of the cap when it bites.
- Fair play, "We look for it": with no device up outside your own party, nothing is judged (`squads-lobby.ts:1920`).
  Otherwise the judge is other players' browsers (issue 2).
- The area page still says "the first vote picks Classic or Mercenary" (lines 10-13, 51; not for players since Dec 2) and
  "the live line doesn't count Squads lobbies … nor does the overload limit" (line 459; it reports now). `matchmaking.md:71`
  and `index.ts:525` say Squads has no menu entry. "One seat per account" holds in the lobby, not in the party.

## 3. What doesn't earn its place, and what's missing

- **Mercenary.** No player can reach it, and Eric's verdict on blocks is open. Wallets, the shop, chips, shields, Stockfish
  tokens, blocks and brilliant moves are about 1,500 lines, some inside every half's clock and duty math. Move it out of the
  live path until it ships, or cut it.
- **The Mode vote.** One card players can vote for and two "Coming soon". It costs every lobby 12 seconds.
- **Bot work on devices.** About 700 lines (picking devices, graces, referees, late checks, strikes, `unvouched`, fair-play
  holds) to avoid asking an engine the server already has. It is the mode's largest machine and its weakest point.
- **Replayable seeded draws.** Nothing replays them. Their one effect today is issue 1.
- **Upgrade paths for old lobbies** (4-board Relay, clocks before the time controls, the Breather). A lobby lives an hour.
- **Missing:** a per-socket message budget and a `hello` timeout; party seats keyed by account, with a kick; an end to a
  party's hold; strikes written to the account and sent to fair play; a kept game record (the lobby deletes its games 15
  minutes after the results, and only the judged picks' numbers survive for an appeal).

## 4. The one change I'd make first

Take the randomness out of players' reach. Derive every draw from a 128-bit secret through a keyed hash, and send a bot's vote
when it is cast. A longer seed alone is not enough: FNV folds any prefix to 32 bits, so the state after the seed can be
searched instead. It is a small change in two files, it closes issue 1 completely, and no rule changes. The next change is
larger: the engine server scores every bot move in a match with people in it, and a device's answer is at most a hint.
