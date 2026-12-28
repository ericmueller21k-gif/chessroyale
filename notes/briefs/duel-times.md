# 1 v 1: new times, and pictures of a clearer vote result (Dec 28)

Eric played a 1 v 1: he voted Blitz (3+2), the other player Rapid (10+5), and the game ran at 5+3, as `votedControl` says. The screen
flashed the Blitz box, so he read it as his vote simply winning: "Also the voting seems wrong still i thought it picks the middle of the
two". Then: "i wonder if 3 min is too short?", "If anything sounds like 10 is too much". He OK'd this table ("Seems good"):

| Votes | Was | Now |
|---|---|---|
| Both Bullet | 1+1 | 1+1 |
| Bullet and Blitz | 2+1 | 3+2 |
| Both Blitz (also: Bullet against Rapid; nobody votes) | 3+2 | 5+3 |
| Blitz and Rapid | 5+3 | 7+2 |
| Both Rapid | 10+5 | 10+0 |

## Part 1, first and quick: pictures only
How the vote's result could show the averaging when the picks differ: **both picked boxes light up, and the new time stands big between them
("Meet in the middle: 7+2")**. The same pick: as today (that box flashes, its label the time). Eric's words on this screen (Dec 13,
`docs/decisions/2026-12-13-duel-start.md`): flash it green, say which one, on the voting board; keep that. Nothing moves or changes size;
smaller text over bigger boxes; pawns stay where they voted and no words cover them; Bullet against Rapid too (the time lands on Blitz's box).
- One design, your best, drawn in the real screen behind a scene switch, not merged code: phone (390 x 844) and Eric's laptop (1536 x 730,
  the whole page), Blitz + Rapid; and one phone picture of Bullet + Rapid. Light mode, plus one dark. deviceScaleFactor 2.
- Push to `stills/duel-vote-result`, tell the director, then go on with part 2. Don't build it into the game until the director says Eric OK'd it.

## Part 2: the times (branch `claude/duel-times`)
- `RANKED_1V1.controls` in settings.ts, `votedControl`, `defaultControl`, both apps and the server. **The ids are stored with every game**
  (history, scoresheets, PGN, fair play's clocks), so an id never changes what it means: `bullet` stays 1+1, `blitz` 3+2, `blitz-rapid` 5+3;
  7+2 and 10+0 get new ids; `bullet-blitz` (2+1) and `rapid` (10+5) stay known for old games but are never voted. Read `duelControl`'s fallback:
  an old id must not turn into the default.
- Zone ids (`DUEL_ZONES`: bullet, blitz, rapid) are a different thing and stay. Names by the speed line (minutes x 60 + 40 x increment): 7+2 and 10+0 are Rapid.
- **The Weekly Cup stays 3+2** (Eric, Dec 3), and so does the Colosseum. The 50 v 50's and Squads' own clocks don't change.
- **10+0 has no increment:** check the rules, both clocks on screen, the low-time sound, the PGN's TimeControl, flagging, and the 1 v 1 against a bot.
- **Games under way across the deploy** (server and page on different versions, both ways): the page draws the clock from what the server
  sends; prove an old page in a new game and a new page in an old game show the right time.
- **Practice players** (`RESIDENTS.duel`, `scripts/residents/`): their pace fits 7+2 and 10+0 (no increment to live on), with no run of losses on time. One short local run.
- **Fair play:** `duelSpeedOf` and `timing.clean` go by estimated length. Write down what each new time reads as and whether any number, bar or
  wait assumes the old list. Change no bar: anything that needs one comes to the director by message, never in a public file.
- Words: the vote, the 1 v 1 tutorial (which picks Rapid against Bullet: its lines and result), the Handbook, `packages/app/internal/faq-content.ts`,
  `docs/areas/ranked.md` (and events.md's mention), new English texts in five languages (PR #1879 merges first: merge main in then).
- Tests: `e2e/ranked-1v1.spec.ts`'s one test "two players: one tap to queue, the vote on the game's own board…" is a guard. Eric's OK for the
  new times covers its labels ("Blitz 3+2" → "Blitz 5+3", "Rapid 10+5" → "Rapid 10+0") and nothing else in it.
- Lane: targeted, plus one quick read by a fresh helper (the director starts it) because games are stored with these ids.
- Decision note (≤250 words) with the table and Lichess's numbers: 833,019 rated games (first hours of Jun, Sep, Oct, Nov 2026): 1+0 27.8%,
  3+0 19.9, 10+0 12.5, 5+0 12.3, 3+2 8.6, 2+1 5.9, 5+3 4.4, 10+5 2.0; under 1200: 10+0 21.1, 5+0 17.3, 1+0 14.4, 3+0 12.4, 5+3 and 3+2 8.3 each. Source: database.lichess.org.
- PR text at `notes/pr-body-duel-times.md` (≤40 lines). Push only to your branch; no PR, no waiting on CI, no Co-Authored-By line. Report by
  send_message to session_01JuCWRvS8s1R844zXALBNfq.
