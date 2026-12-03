# Online play's trust and resilience: an outside review

`main` at `e3806d8`, Dec 3. Read closely: the Lobby, DuelGame, SquadsLobby and SquadsParty objects, `lobby.ts`'s connections and
judges, the 1 v 1 routes and room, the matchmaker, the solo result routes. Not audited: the ledger and purchases (the checkout is a
stand-in, so no real money moves yet), LiveHub and the town, the tower. One suspicion did not hold: a player who never returns after
a deploy stays `connected` in the record, but the AFK rule removed them (249 s in my run).

Probes: `probes/`, three test files, four failing tests. Copy them into `packages/server/test/` and run
`npx vitest run packages/server/test/probe-*`.

## 1. The gaping issues, worst first

**1. A slow D1 read rolls a live match back. No attacker needed.** `lobby-do.ts:705` builds a `LobbyCore`, which restores its own
`MatchRunner` from the record. For `chatPrefs {typed: true}` it then awaits D1 at `:771`. D1 is outside I/O, so other events run
meanwhile on a second core. When the read returns, `persist` (`:780`) calls `save()` (`lobby.ts:846`), which writes the first core's
stale runner over the record, while phase, round and timer keep their new values. The app sends that message on every connect and
reconnect of anyone with typed chat on (`app/src/chat.ts:160`). Sent in a loop by one signed-in socket, it breaks any match on demand.
Probe: `probe-stale-core.test.ts` holds that one read open, lets a round play its move, releases it. The stored board goes from 1 ply
back to 0.

**2. Two accounts set a 50 v 50's scores.** Two reports that match exactly are the truth (`lobby.ts:3934-3941`, `JUDGES.tolerance` 0),
and nothing audits an agreed job: the engine server is asked only on disagreement. Two accounts on the same modified app always agree.
Pressing PLAY together puts them in the same filling lobby; when bots fill the rest, they are its only devices and judge every round,
their own picks included. The match is not `unvouched`, so it pays in full: placement, the top-3 coin bonus (`lobby-do.ts:233`), XP
without the solo cap. Among honest devices, speed and device class are the device's own word (`lobby.ts:3683`, `:3642`), so the pair
claims the top speed to be drawn more often. `MODE_RANKS_LIVE.crowd` is still false for this very risk (`settings.ts:4048`); the rank's
write checks only `unvouched` (`lobby-do.ts:989`), so switched on as it stands, the ladder is a two-account job.
Probe: `probe-colluding-judges.test.ts`. The pair's worst move (true loss 29.2 points) is scored 0, with `agreed: 1`, the engine server
asked 0 times, not unvouched. Among 8 honest phones the pair judges together 36% of jobs (2.2% if a claim bought nothing), and at least
one of them 92%.

**3. One account gets a free lie every match.** The first answer stands when the second is 150 ms late (`lobby.ts:3947-3962`;
`graceMs`, `settings.ts:3681`). A modified app answers at once, without searching. The honest answer, when it comes, only brings a
strike: the scores used stand, and the strike is a `console.log` (`lobby.ts:3887`) that reaches no account and resets next match. The
repo's own test shows the lie standing (`judges.test.ts:318`).

**4. Any seated socket can stall a 100-player match.** `webSocketMessage` limits neither rate nor size (`lobby-do.ts:662-670`;
`atTheDoor` checks shape only), and every message from a seat, whatever its type, rebuilds the runner and stores the whole record
(`:779-780`, `:381-390`). Since Dec 2 a guest can hold that seat. Probe: `probe-message-flood.test.ts`: 300 unknown messages make 300
writes of 43 KB each with one person in the lobby (the code's own comment puts a full one at 157 KB). `DuelGame.change` skips the write
when nothing changed; `Lobby` doesn't. Same place, smaller: a hello wakes the engine container before the guest and ban checks
(`:709-714`), so a signed-out socket in a loop keeps a paid container up.

**5. Solo pay is a script's for the asking.** `/api/results` takes the win, the move count and the mode as the device's word
(`api.ts:1020-1050`); only the minutes are the server's. Start a game, wait, post: 120 minutes a day, about 216 coins and 1,200 XP an
account, no chess played. Bounded and known, but those coins will sell at 520 for $4.99.

**6. Ranked 1 v 1 has no guard against two accounts feeding each other.** A device cookie is the only check (`index.ts:611`); nothing
in `queue.ts` or `ranked.ts` counts repeat pairings. In a small pool, two accounts that press PLAY together meet, and one resigns. The
room itself is sound: moves, clocks and seats are the server's, and its recording is keyed.

## 2. Promised, not done

- Handbook, "Chess first" (`handbook/content.ts:160`): 50 v 50 and Squads "are ranked, and our scoring is built so the strongest
  players rise to the top." Neither rank is recorded for players (`MODE_RANKS_LIVE`, both false), and 50 v 50's scoring is what two
  devices say (issue 2).
- Handbook (`:169`): "A banned player can't come back with a new account." `banCheck` (`fairplay.ts:326`) matches the same email or
  Google identity; the same device cookie only raises a review. A new email and cleared cookies get in.
- Handbook (`:290`): "We look for it in several ways and don't say how." The repo is public (`CLAUDE.md:183`): the judge protocol, the
  grace time and every fair-play threshold are readable today.
- `engine.md:60`: a match resting on one device's word "pays as a solo game and isn't ranked". A round settled on one judge after the
  grace pays in full (issue 3).
- `ranked.md:297`: an eviction or a deploy "loses nothing". A recording replayed after a lost answer names no points (`ranked.ts:124`),
  so both result screens show no rank change for a game that moved the rank. The points are on the game's row and could be read back.

## 3. What doesn't earn its place, and what's missing

Doesn't earn it:
- **Devices as the only judge of public matches.** Referees, late answers, spot checks, strikes, benches and verdicts are about a
  thousand lines of `lobby.ts`, and two cooperating accounts walk past all of it. What it saves is one 250k-node search a position on a
  container that already runs. Rule 1 of the computing priorities (never compromise the game) outranks rule 2 (devices first) here.
- **Deep checks on devices** (`JUDGES.deepOnDevices`, `settings.ts:3721`): off, 25 references in `lobby.ts`, and its own page says a
  device can dodge blame once it's on.
- **`TOP_CACHE`** (`squads-lobby.ts:619`): read in five places, never written.
- **A new core and a whole-record write for every message**, including those that change nothing.

Missing:
- A server audit of a random share of agreed jobs in public matches, a failed one written to the account's fair-play record.
- A device's speed measured by the lobby (its time on a job) instead of claimed.
- Rate and size limits for each socket, in every object.
- A repeat-pairing rule in 1 v 1: the same two accounts more than a few times a day play unranked.
- A test that fails when an object holds a core across an await that isn't storage.

## 4. The one change I'd make first

Fix issue 1: read `chat_on` before `this.core()` in `lobby-do.ts`, as the hello and chat paths already do, and keep
`probe-stale-core.test.ts` as its guard. It is a few lines, it is the only issue here that corrupts honest players' matches with no
cheater present, and every reconnect opens it. Next, the audit of agreed jobs: until it exists, keep `MODE_RANKS_LIVE.crowd` false and
take "Both are ranked" out of the Handbook.
