# Areas: how HunChess works now

One page per area: how it works **today**, where the code is, its settings, its tests and tools, and the rules
learned the hard way that apply to it. No history: why things are the way they are is in `DECISIONS.md` (the index)
and `docs/history/`.

| Area | Page | Lane (`.claude/agents/`) |
| --- | --- | --- |
| Bosses and their powers (the template, each boss, the battle's rules, art and moments) | [bosses.md](bosses.md) | `god-king` (rules, screens), `characters` (art, sounds), `engine` (strength) |
| The God King and the boss battle's presentation | [god-king.md](god-king.md) | `god-king` |
| Match challenges: a boss battle's three challenges (one required, two bonus) that earn pieces; the kit the dungeons use | [match-challenges.md](match-challenges.md) | the director, `god-king` (screens) |
| The match: Crowd, 50 v 50, the raid's flow, scoring and the cut (and frozen Classic) | [crowd.md](crowd.md) | the director |
| The board every screen draws (taps, drags, animation, overlays' sizes, the pieces) | [board.md](board.md) | the director |
| Squads: 8 squads of 4 in a bracket (Relay, Pairs, the team vote; tokens and blocks); the rules, the sim and the server | [squads.md](squads.md) | the director |
| Matchmaking, lobbies and ranked | [matchmaking.md](matchmaking.md) | `hub` (joining), `ranked` (matching rules) |
| Ranked 1 v 1: classic chess, the on-board time-control vote, ranks and placements | [ranked.md](ranked.md) | `ranked` (ratings, ranks, pairing), the director (rules, screens) |
| The front door: home, queue, profiles, the live line | [hub.md](hub.md) | `hub` |
| Auto chess, the demo: buy chess pieces with gold, place them, the engine plays the position out (a bot, in the browser) | [autochess.md](autochess.md) | the director |
| The two-board match: several opponents at once, each on its own board (the Holiday Dungeon's two-minion rounds); the start call, the shared clock, the God King's board pick | [two-boards.md](two-boards.md) | the director, `god-king` (the God King's pick) |
| The Battle Tower (designed, not built): climb up to 99 floors against 1 to 3 bosses at once, alone or a party of 4, saved between floors; and the shared board layer | [battle-tower.md](battle-tower.md) | the director, `god-king` (rules) |
| The town square (/town, Chess Town's button on home): the world where players walk and meet the bosses at their homes (slice 1: the world, five homes, bots) | [town-square.md](town-square.md) | the director |
| The Holiday Dungeon's gate in Chess Town: the west gate dressed while the dungeon is open, its card (the name, days left, Enter) and the map's mark | [dungeon-gate.md](dungeon-gate.md) | the director |
| The world engine: how the town and its rooms are drawn (Three.js, the lens, the lightmap, the pen; the frame report, the load and the bake) | [world-engine.md](world-engine.md) | the director |
| The tutorial's small town: part 3's first piece, the walk to Hollow | [tutorial-town.md](tutorial-town.md) | the director |
| The token maze, the dungeon's movement (/dungeon-tokens, admins only for now): spend piece tokens to move through a maze; a minion's sight line stops you for a fight; its API for the dungeon's screen | [dungeon-tokens.md](dungeon-tokens.md) | the director |
| Inside the Colosseum (/colosseum, the town card's "Look inside (preview)"): the arena in WebGL 2, its views, bots playing on its floor | [colosseum.md](colosseum.md) | the director |
| Events: the Weekly Cup (a free Saturday Swiss tournament, coin prizes, the secret chest; home's Events card and its pop-up) | [events.md](events.md) | the director, `hub` (card, pop-up), `fairplay` (prize hold) |
| Accounts and sign-in | [accounts.md](accounts.md) | `hub` |
| The Control Room: Eric's private admin page on its own address, its locks and its passkeys | [control-room.md](control-room.md) | the director |
| Chat: quick chat, lobby chat, global chat | [chat.md](chat.md) | `social` |
| The soundtrack (/soundtrack): the songs as whole tracks to play and download, and who sees which | [soundtrack.md](soundtrack.md) | the director |
| Rush (/rush, a prototype for admins): the way in, packs, the deck, the cards' faces | [rush.md](rush.md) | the director |
| Languages: the strings, `t()`, the picker, and the rule that a translation may run longer but never grows a box | [languages.md](languages.md) | the director |
| The shop, crates, the inventory and the icon builder | [shop.md](shop.md) | `item-builder` |
| Payments: buying coins (packs, purchases, earned-first spending, refunds; Stripe later) | [payments.md](payments.md) | the director |
| Scoresheets: etchings on items, the Forge, counting at a match's end (part 1: no screens yet) | [scoresheets.md](scoresheets.md) | the director |
| The engine and the judge (scoring, many judges, the engine server) | [engine.md](engine.md) | `engine` |
| Fair play (the 1 v 1 anti-cheat on one page: [anticheat-v1.md](anticheat-v1.md)) | [fairplay.md](fairplay.md) | `fairplay` |
| The tutorials: five parts, their narrator, light, clock, checklist and progress (admins only until `TUTORIAL.live`) | [tutorial.md](tutorial.md) | the director |
| Ops: hosting, deploy, capacity, limits | [ops.md](ops.md) | `ops` |
| The holiday dungeon's minions: bosses with no powers, met only in the dungeon (their roster entries, art, lines and kits; the Abominable Snowman's art and kit, his powers on his own page) | [dungeon-minions.md](dungeon-minions.md) | the director |
| Santa, the holiday dungeon's boss: his roster entry, art, lines, kit and attack, and his missing piece (no roster powers yet) | [dungeon-santa.md](dungeon-santa.md) | the director |
| Santa's match refereed on the server, and the Claus Crate it grants or holds | [santa-match.md](santa-match.md) | the director |
| The Abominable Snowman's side quest: his powers, his wall of ice (5 boss tokens at random), his refereed match on one 3-minute clock and the golden present | [snowman-quest.md](snowman-quest.md) | the director |
| Screen containers: what each match screen and the front door hold, where, per size class, and what the Dec 11 audit found moving | [screen-containers.md](screen-containers.md) | the director |

Rules for every area: `CLAUDE.md` and `.claude/LESSONS.md`. Every tunable is in `packages/core/src/settings.ts`.

## Keeping a page true

- A PR that changes how an area works updates its page in the same PR: what it does, files, settings, tests.
- Keep a page short and current. The reasons go in `docs/decisions/` (one file each), not here.
- A lesson that applies to one area goes on its page as well as in `.claude/LESSONS.md`.
