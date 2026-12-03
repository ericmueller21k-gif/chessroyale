# The landing page overhaul, phase 1 (Dec 3)

This is the mockup, built for real on `claude/landing-overhaul` (commit `6baa30b5`). Phase 2 starts once Eric has answered the questions below.

## Stills

| File | What |
| --- | --- |
| `phone-dark-1-top.png`, `phone-light-1-top.png` | A phone at 390 × 844, the top of the page. The light still is on the 1 v 1 slide (its dot tapped) to show its blurb. |
| `phone-*-2-signin.png` | Scrolled to the sign-in box, with Chess first under it. |
| `phone-*-3-chess.png` | Scrolled to Chess first. |
| `phone-*-4-anticheat.png` | Scrolled to HunChess AntiCheat, then Rank Protection and the links at the foot. |
| `computer-dark-1440x900.png`, `computer-light-1440x900.png` | A computer at 1440 × 900. **Everything fits with no scroll**, measured: the page doesn't scroll and no column overflows. |
| `computer-dark-1920x1080.png` | 1920 × 1080: it fits, with a bigger slide (736 px). |

At 1280 × 800 (not pictured) the page uses two columns. The head and the carousel are on the left, and the right column (the sign-in box,
Chess first, AntiCheat, Rank Protection) scrolls on its own. Three columns start at 1360 px wide.

## How it works

- **Top of the page:** the wordmark with ™, one line about the game, then **Play now** (gold, as a guest) and **Sign in** (or sign up)
  side by side. Sign in takes you to the sign-in box. On a phone the box sits under the carousel; on a computer it's beside it.
- **The carousel:** 50 v 50, 1 v 1, Squads, Boss Battle, Chess Town. It's square on both a phone and a computer. Under it are the
  dots, then the blurb. It moves on every 5 s (`FRONT_DOOR.landingSlideMs`). A tap on a dot or a swipe takes over, and from then on it
  waits for you. It also pauses while the tab is hidden. Only the slide on show plays its clip; the others show a still and load nothing
  more. Every blurb sits in the same box, sized by the tallest, so nothing moves when the slide changes. With reduced motion it never
  moves on its own, and a clip plays only once you tap ▶.
- **Chess first, HunChess AntiCheat, Rank Protection:** each has a header, a badge and its own color: gold, blue and violet. The sign-in
  box is green. Chess first and Rank Protection use the Handbook's own text, now kept in one file (`handbook/chess-first.ts`) that both
  pages read.

## Open questions for Eric

1. **Play now first (your Dec 2 question): yes, I recommend it.** I put Play now first and in gold, with Sign in beside it at the same
   size. Players who are already signed in never see this page, so it's almost all new visitors, and one tap puts them in a game. After
   their first game, guests already get the sign-up prompt. For an invite link (joining a friend's lobby needs an account), I'd make
   Sign in the gold one on the left in phase 2. OK?
2. **The clips are stand-ins.** For now they're cut from the old 25 s reel, which makes them short (3 to 5 s), sped up and light mode
   only. Squads has a still and no clip yet. In phase 2 I'll record each one at real speed, about 6 s each, with the reel tools:
   - 50 v 50: the team's picks gather, then the move is played.
   - 1 v 1: a few moves on the clock.
   - Squads: a Pairs pick with your partner, then the reveal.
   - Boss Battle: a boss using a power.
   - Chess Town: walking through the square.

   OK to record them that way?
3. **Is the slide list right?** It's 50 v 50, 1 v 1, Squads, Boss Battle and Chess Town. I left out the Battle Tower to keep it to five
   dots. Should it be added?
4. **Square slides on a computer too?** You said they don't need to be. Square fits 1440 × 900 well (528 px), and it means one set of
   clips for both. The other way is a 4:3 cut recorded from the computer's game screens, which is a second set of clips. I recommend
   square.
5. **The FAQ ("Questions") is gone.** Your list didn't include it, and the Handbook covers it (it's linked at the foot, with Privacy,
   Terms and Copyright). Leave it out?
6. **AntiCheat's two new points show on the landing only.** They are "It reads your games together, so getting help only now and then
   still adds up" and "In 1 v 1 it also watches for an engine's second and third choices…". The Handbook's Chess first has a test that
   caps it at 350 words, so adding them there would mean raising the cap to about 390. Should the Handbook get them too?
7. **The 2nd/3rd check runs in ranked 1 v 1 only today** (in the code, the 50 v 50 and Squads checks don't read it). That's why its
   point starts "In 1 v 1". Every point says what the system catches and never how: it gives no numbers or thresholds. It says "our own
   system, built in-house" and never "proprietary model", because Maia-3, one of its parts, is open source.
8. **The old demo reel** (25 s, 5 to 9 MB in two cuts) is no longer on the landing. Should I delete its files in phase 2, or keep them
   for the trailer?
9. **Small calls you might want to change:**
   - The line under the wordmark: "Play chess with a crowd of 100, with your friends or against bosses."
   - Each slide's blurb (see the stills).
   - The 5 s timing.
   - The Gold I emblem as Rank Protection's badge.

## Known for phase 2

- Today's `e2e/landing.spec.ts` checks the old page (the reel, the FAQ, the "Play vs 99 bots as a guest" button), so it needs updating:
  one focused check of the dots, the auto-advance and its stop, a swipe, and the texts against their sources.
- `docs/areas/hub.md`, a decision note, an encode script for the slides (`scripts/encode-landing.sh`) and the PR body.

## Phase 2 so far (Dec 3, the director's go-ahead for the parts that don't wait on Eric)

Stills in `phase2/`. They're the same views as above, now with the real clips:

- `clips-crowd-duel-squads-boss.png`: one frame a second of each loop.
- `clips-town.png`: the town's loop.

The director's calls:

- Five slides, with no tower.
- Square slides on a computer too.
- The FAQ is off the landing.
- The old reel's files are deleted (git history keeps them).

The clips are recorded at real speed in both themes, square, about 6 s each. Each one loops by dissolving its end into its first frame.

| Slide | What it shows | Size (MP4) |
| --- | --- | --- |
| 50 v 50 | The team's picks gather on the board, then the move plays | 100 KB |
| 1 v 1 | An opening on the clock | 60 KB |
| Squads | Pairs: your partner's arrow, your same pick, "Same move: d4 plays", the move lands | 70 KB |
| Boss Battle | Ginger (a guest's first boss): her Blizzard banner, the snow, the frozen pieces | 300 KB |
| Chess Town | A walk round the square at real speed | 780 KB |

Still waiting on Eric: Q1 (Play now first; Sign in first for an invite link), Q6 (the Handbook gets the two AntiCheat points, which
raises its 350-word cap) and the wording in Q9.
