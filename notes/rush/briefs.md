# Rush: who builds what

Read first: `notes/rush/design.md`, `notes/briefs/rules-common.md`, CLAUDE.md, `docs/rules/writing.md`, and the types,
`packages/chess/src/rush/types.ts` on `claude/gallant-hamilton-laoi45` (your start). All five of you work at once, each on your own branch.

**How we work together**
- **Push something that runs early, then often.** Rules first: a rough `newBattle`/`step` within your first stretch, so the screen has something
  to draw. Tell the director the sha each time it's worth another's merge.
- You may merge another Rush branch into yours at any time (none has a PR). Screen is where it all comes together: its branch is the prototype.
- `types.ts` belongs to **rules**. Need a change? Write what and why to the director; small additions are answered in minutes.
- Questions, clashes and good ideas about another's part: to the director, who passes them on. Make every other call yourself and note it.
- Own only your files. New files only in the Rush folders, except where your job names a file.
- English only for now, as the tutorials are: Rush's words live in its own files and are listed as an exception where `no-english.test.ts` and
  the languages area expect one (packs/home does this once for all; until then your own check may show it).
- It's a prototype: skip polish that Eric may throw away, never skip that it's fun, clear and smooth. Unit tests for the rules and the card data;
  one e2e spec for the whole mode (screen writes it). No sims beyond a few minutes. Files placed in `e2e/areas.json` under one "Rush" area.
- Deliver: the sha, what works, what doesn't, and 3 to 6 stills or a short clip on `stills/rush-<part>`. No PR body: the director writes one.

**1. Rules** (`claude/rush-rules`, `packages/chess/src/rush/`: `sim.ts`, `units.ts`, `bot.ts`, `effects.ts`; tunables `RUSH` in core's settings.ts)
The battle: `newBattle`, `step`, `unitDef`, the 12 pieces, winding, pushing in lines, turning, scoring, levels, the bar, cards drawn and played,
every `CardEffect`, walls and heroes (a hero's own trick: a small table by hero id, with a good default). Whole numbers only, the seeded generator
only, 60 units stepped in well under 1 ms. The computer: easy, normal, hard; it moves its arrow at a human speed, winds like a person, answers what you
send and sometimes gets it wrong. Tests: each piece beats what the table says and loses to what it says; same seed, same battle; bot against
bot at each skill lands around 2.5 to 4.5 minutes, and no single piece spammed beats the normal computer.

**2. Screen** (`claude/rush-screen`, `packages/app/src/rush/`: `Battle.tsx`, `draw.ts`, `controls.ts`, `rush.css`)
The battle on screen: a canvas over the board, drawn at the screen's own rate between steps; the arrow, the tray, hold to wind with the notches
filling, the bar, points, clock, level, the hand of cards, their arrow. Touch, mouse and keyboard. A 3-2-1 start, the end ("You win 21 to 14", Play
again, Back), a pause when the tab is hidden, and a first battle that teaches by three tiny hints at most. Until figures come, draw our own
board pieces. Until rules come, a stand-in of 50 lines. Your branch is where all five meet: merge the others as their shas come. One e2e spec, and
the key-sizes sheet from two scenes (`rush-battle` mid-fight with 30 pieces, `rush-end`).

**3. Figures and sounds** (`claude/rush-figures`, `packages/app/src/rush/figures/`, `rush/sounds.ts`)
The 12 pieces plus the tiny pawn as pixel figures in both colors, each with walk, push, hurt, stopped (key still, slumped) and going; readable at
34 px a square on the smallest phone, and full of character at 80 px. The wind-up key. Effects drawn once and shared: burst, zap, stomp ring, turn
swirl, frost, points popping at the edge. Upgraded looks (a band of steel, a gold trim) as a layer any piece can wear. How bosses and champions
drop in as heroes at board size from their existing drawings. Fast: each frame drawn once to a sheet, then only copied. Short sounds from the
game's own sound code (wind ratchet, send, hop, shove, burst, zap, cross, points). Also the mode's picture for home's button.
Hand over a sheet of all of them on one still EARLY: the director shows it to Eric.

**4. Cards** (`claude/rush-cards`, `packages/chess/src/rush/cards/`)
About 75 cards as data, aiming at 200: every boss's powers worth having (`docs/areas/bosses.md`, `BOSS_POWERS` in core's settings; skip doubles),
a hero for each boss and each of the 12 champions that's fun, and upgrades for the pieces. Leave the Hidden Boss out. Names in his "Frost, Mega Frost, Omega
Frost" way, one plain sentence each, true to what it does. `deckFor(seed)`: a ready-made 20-card deck; `openPacks(seed, count)`; the deck's rules (at
most 3 of a card, 1 of a legendary). Every card has an answer; no card wins alone; costs follow one written rule of thumb. Tests: every card uses only
parts that exist, its sentence matches its numbers, the packs' mix, the decks. When rules land, play each card in the real battle.
Then list (not build) the cards that would take it to 200.

**5. Packs, deck and the way in** (`claude/rush-packs`, `packages/app/src/rush/`: `Start.tsx`, `Packs.tsx`, `Deck.tsx`, `CardFace.tsx`, `kept.ts`)
Home: **for admins only** (`adminTools()`), the Auto chess button becomes Rush's button; everyone else's home stays exactly as it is, and `/autochess`
still opens Auto chess. `/rush` opens the mode (admins and the test switches), in the front door's frame, code loaded only then. Its start
page: PLAY, "Open packs", "My deck", the computer's level (easy, normal, hard). Back as everywhere (docs/areas/hub.md, `back-steps.ts`): one screen
back. Opening ten packs is quick and feels good (a tap turns five cards; skip opens all). The deck: tap to add or take out, a count, "Build it for
me". The card's face for every size: name, cost, kind, level, picture (the boss's own drawing), one sentence, rarity by the crates' colors. Kept
on the device. The page for `docs/areas/rush.md`, the note in `docs/decisions/` (under 250 words), `areas.json`, scenes `rush-start`, `rush-packs`,
`rush-deck`.

# Quality (Eric, Dec 31, ~00:55Z: "make it high quality, keep testing for bugs and balance etc")

Both start from `claude/rush-screen` (where all parts meet) and merge its tip again now and then. Neither rewrites another helper's part: small,
clear fixes go on your own branch, each its own commit with a test that failed before; anything bigger goes to the director with the steps to see it.

**6. Bugs, by playing it** (`claude/rush-hunt`)
Play the whole thing as a player would, by real touch and mouse, in Chromium at 360 x 640, 390 x 844, 768 x 1024 and 1366 x 768 (light and dark): home's button,
the packs, the deck, whole battles on each level, the end, Play again, Back at every point, a reload at every point, the tab hidden and shown,
the phone's back gesture, two fingers at once, a finger that leaves the board, a card played while winding, keys held down, the window resized,
a slow phone (CPU slowed 4 to 6 times), 40 pieces at once, five battles in a row (memory, frame rate, sounds piling up), storage full or
broken. Watch it frame by frame where pieces meet, turn, hop, burst and drop in. Also a fuzz of the rules: a few hundred thousand random
commands with random decks, checking that nothing ever leaves the board, no piece is stuck for good, the bar and the points stay in range, the
same seed gives the same battle, and every battle ends. A ranked list: what breaks the game first, looks second.

**7. Balance and fun** (`claude/rush-balance`; harness in `packages/sim/src/rush/`, report `reports/rush-balance.md`)
Measure what makes it fun, then propose numbers. Several ways to play, written as small players: one that only spams each piece, one that rushes one
file, one that spreads out, one that defends, one that saves for heroes, one that plays many cards, one that plays none, a beginner (slow,
0.8 s to react, winds too little or too much) and a good player. Each against each, both sides, many seeds. Want: no way to play that beats all others;
every piece worth sending somewhere (used and winning between 40 and 60% where it's meant to); battles of 3 to 4 minutes with the lead
changing hands; a comeback from 8 behind possible about one time in five; a beginner beats easy about 70%, normal about 30%, hard rarely; no
first-minute knockout; every card worth its price at its level; heroes exciting and answerable. Keep each run to a few minutes, run parts side by
side. Numbers live in `RUSH` (core's settings) and belong to rules: send the director a short table (now → proposed, and what it fixes), and
rules puts them in. Say what the small players can't tell you, since a real person's hands decide in the end.
