# Parties, tested hard: one helper for each mode

Read `rules-common.md`, CLAUDE.md, `docs/rules/eric.md`, `.claude/LESSONS.md` and your mode's area page. Your mode is in the section at the end that your prompt names.

Eric (Dec 30): "Send a helper to test parties in each mode where you can have multiple people … Have it see if the extra pawns fuck with any graphics or move shit in a bad way, have it make sure there's no bugs, these modes haven't been stressed tested enough … if it's unsure it can ask u or ask me."

**Play it for real, with real people's screens:** as many browsers as the mode's party holds, each its own account, on a local server, from the invite to the next game. Mix phone and computer in one party. Play whole games to the end, several of them: a win, a loss, a draw where there is one.

1. **The look, with every size of party** (2, 3, up to full), at all 8 key sizes, light and dark, in every stage: the party's window, the waiting room, the game, each boss power or big moment, the end page. Dress the pawns in the worst things: the tallest hats, the widest weapons, every
   big ride, outfits, pets, every champion, 16-letter names, high ranks. Look for: pawns covering words, buttons, numbers or each other; figures cut by the edge; the board, the chat or the moves pushed or made smaller by one more pawn; anything that jumps when someone joins, leaves, votes or
   talks; two people talking at once; things drawn in the wrong order; different sizes for the same figure.
2. **The people:** invite by friend, link and code; accept while busy; two accept the last place at once; the leader leaves, closes the tab, loses the connection for 5 and 60 seconds; a member does; someone reloads at every stage; someone joins late; a member is kicked or removed (where it exists) and comes
   back; the phone sleeps; everyone presses the same thing at once; the leader starts while someone is still loading; play again together, and again.
3. **The rules and pay:** votes and ties, clocks, who gets what (XP, crates, tickets, rank) for each member, including one who left, was cut or joined late. Each member's screen agrees with the others' at every moment: compare them, don't trust one.
4. **How it runs:** the frame rate with a full party on a slowed-down phone, against alone. Errors in the browsers' consoles and the server's log.

**What you do with what you find:**
- **Fix it** when it's plainly a bug or a broken look in your own mode, with a test that fails before and passes after. Several small commits on your branch, one PR's worth. Fix the cause: if six places each place a pawn their own way, that's the cause.
- **Ask me** (send_message; you needn't stop for the answer) when the right behavior isn't written down, when it changes a rule, a price, a reward or a look Eric chose, or when the fix is in code all parties share (`squads-party.ts`, `SquadsParty.tsx`, `Friends.tsx`, `tower-party.ts` used elsewhere): five other
  helpers are testing beside you, so tell me what and where, and I'll say who does it.
- A guard test's check never changes without Eric. Changed checks go in the PR body, old → new.
- Anything a player could abuse goes to me by message only. The repo is public.
- Being built right now, leave alone: 1 v 1's focus mode, a board for each color, the tower's shop page, admin tools, fitting odd window sizes, and a party that stays together from mode to mode (`party-together.md`, only being drawn).
- Stored data, money, odds, sign-in, fair play or the protocol's core touched: say so, that part gets a review.

**Deliver:** what you played (parties, sizes, stages: a small table), what you found and fixed, what's left, in `notes/party-test-<mode>.md` on the notes branch; stills on `stills/party-<mode>` (a full party at each key size: the game and the end page; before and after for each look you fixed); PR body
`notes/pr-body-party-<mode>.md`; a message with the sha and the worst three things you found. If you found little, say so plainly: that's a good result too.

---

## boss
Boss Battle's party: up to 3 (`BOSS_PARTY`), against people and with solo's bots in the two spots (`SOLO_PARTY`). `docs/areas/bosses.md`, `hub.md`. Every boss at least once with a full party, his powers and ult looked at with three pawns beside the board. Branch `claude/party-boss`.
## tower
Battle Tower's party: up to 4 (`TOWER_PARTY`). `docs/areas/battle-tower.md`. The lobby and the clerk, climbing on together, floors with several bosses, the Stranger's floors, lives, items used by one of four, the shop between floors, one going on alone after, crate floors. The shop's page itself is being
redrawn (`claude/tower-shop-stand`): leave its look. Branch `claude/party-tower`.
## hidden
The Hidden Boss: four challengers from his room in the town, his summoning and his fight. Never write his secret name where a player sees it. `docs/areas/town-square.md` (his room), `bosses.md`, `two-boards.md` if his second form brings it. A fifth person at the door, one leaving during the summoning, his adult form with
four pawns, how a win is shared. Branch `claude/party-hidden`.
## squads
Squads with a party of 2, 3 and 4 in one squad, and two parties in one lobby. `docs/areas/squads.md`. All three rounds (one with three boards), votes, the partner's moves, a knocked-out squad, placement rewards. Branch `claude/party-squads`.
## crowd
50 v 50 with a party of 2, 5 and 8. `docs/areas/crowd.md`, `matchmaking.md`. The queue screen with eight pawns, all on one team, the match with friends marked, someone cut while the others play on, the scoreboard, the end page, ranks for each. Branch `claude/party-crowd`.
## rest
Everything else with more than one person: Play with friends' private lobbies (every mode offered there, full), Auto Chess with a friend, two people at a town table, the Weekly Cup and the Colosseum, trades between two in the town, an invite reaching you in every screen of the game, and **the town itself crowded**: 2, 10 and 40
pawns with rides and pets near you, in the square, in shops and in front of doors (names, speech, depth, smoothness; `docs/areas/town-square.md` says what's already settled). First list every place more than one person can be together that no other section here covers. Branch `claude/party-rest`.
