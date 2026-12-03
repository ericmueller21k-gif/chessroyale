# Solo pays little; the Battle Tower and the Hidden Boss played on the server and paying more (Eric, Dec 3)

Effort xhigh (money, the server, the match room). Full lane: money and wallets. Design first, pushed for the director, then the build.

## Eric's words (Dec 3, on the money review's issue 1, "a made-up legal game pays like a real one")

"Option 2 no question, does this apply for battle tower at all? I want those recorded I want a way for some boss matches to be server
side recorded, same with hidden boss. And the payouts are better, but the pure challenge a boss from the main menu or inside their house
in the town can get this new change"

## What that means (the director's reading)

1. **Device-word boss games pay little** (option 2): Boss alone from the Boss Battle screen, a boss challenged in their house in the town,
   a Solo raid, and any other game whose result is the device's word. They keep XP (already capped) and the fun; coins, crates, keys and
   boss tokens from them stop past a small daily cap. Pick the cap (the director's suggestion: a token amount, e.g. the daily reward's
   crate stays, solo pays no play coins, no level-up keys/crates beyond what XP alone earns, boss tokens 0 or 1 a day); write the numbers
   in settings.ts and a decision note. Online games, ranked, raids, Squads, events: unchanged.
2. **The Battle Tower, solo too, runs on the server**: the boss's moves are the server's, like a party floor today (`towerPartySettings`,
   the floor's match room, `takeTowerEnds`/`writeTowerEnds`). Reuse the party path with a party of one before writing anything new
   (CLAUDE.md: simple beats flashy). The device stops being the word for a tower floor: no `soloWinMinSeconds` path, no "alone, the
   device's word" floors. Then the tower can pay more (Eric: "the payouts are better"): propose a floor ladder of coins/crates/keys
   (e.g. building on `TOWER_PARTY.crateFloors`), priced against the coin economy and the payments design; the solo best can then count.
3. **The Hidden Boss's fights run on the server** wherever they happen (today: admin-only, met online in the raid final; check every
   path, including `phase2Unvouched`, the device or quick-move answers that pay as solo). Same: server-played, better payouts.

## Must work out and write down (design, before code)

- Every path that pays today on the device's word (server xp.ts, boss-tokens.ts, rewards.ts, quests, coins), and what each pays after.
- Engine cost: a solo tower floor on the engine server costs what? Measure or estimate per floor and per day at launch numbers
  (`docs/areas/ops.md`, `engine.md`). Eric's computing priorities: servers are right here (a check beyond any player's reach); say the cost.
- Offline/no-network: a tower floor then needs a connection. What the screen says.
- Resume/Forfeit, the tower's kept floor, the Stranger's floors and unlocks, admins' 🏆 and floor jump: what changes.
- Migration: open solo tower runs at deploy time.
- Plain words for players (docs/rules/writing.md): the Handbook's lines about what solo pays and what the tower pays.
- PR split (the design names each PR and its lane).

## Push

Design to `notes/design-solo-pay-server-bosses.md` on claude/director-notes; then build on `claude/solo-pay-server-bosses` (one PR per
step). Commits end only with a `Claude-Session:` line.
