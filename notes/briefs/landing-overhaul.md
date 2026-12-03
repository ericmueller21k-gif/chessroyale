# The landing page overhaul (Eric, Dec 3)

Eric's words: "We need to overhaul the first page people see, it should show main square image, with little dots below it you can swipe
through, or it auto moves every few seconds if you don't tap to move slides. Each is a gif of our modes, 50v50 first, shows a normal
move being played, then 1v1, then squads, a few more, this is not the trailer, we will build that later. Each slide can have text
underneath it with a little blurb, emphasizing 1v1 is a full fledged true chess. On this page also we include our chess first pledge
and anti cheat info, for mobile you'll need to scroll, I think desktop can maybe fit it all? For anti cheat mention our own proprietary
model, whatever it's called, should include a few bullet points how it even captures intermittent cheating and cheaters who
intentionally play 2nd/3rd best moves. our ranked guarantee here too, nice UI, good color, headers for these ... our name ofc at the
top. With Chess First, I guess on desktop the slides don't need to be square either"

Agent: `hub` (the front door). Opus, effort high (a new screen with logic: the carousel, its timing, the clips). Branch
`claude/landing-overhaul`. Read CLAUDE.md, docs/rules/eric.md, docs/rules/writing.md, .claude/LESSONS.md, docs/areas/hub.md ("The
landing page", the reel), docs/decisions/2026-11-11-landing-reel.md, `Landing.tsx`, `FrontDoor.tsx`, the Handbook's Chess first and Fair
play (`packages/app/src/handbook/content.ts`), `RANK_PROTECTION_TEXT`, docs/areas/fairplay.md.

## Phase 1: mockup (stop here and report; Eric approves before the build)
Build it for real in the app on the branch (so the build reuses it), and send stills: phone 390 wide (top, then scrolled to each
section), computer 1440 x 900 (does it all fit without a scroll? say so), each in dark and light. About 10 stills, on a `stills/landing-
overhaul` branch, with a README listing the open questions. Report in 5 lines.

What the page holds, top to bottom (phone):
1. **The wordmark** (`Logo`, with ™) at the top, and the ways in (sign in, and play as a guest) where Eric can't miss them. Eric's open
   question from Dec 2 was "Play now first"; show the order you recommend and say why in the README.
2. **The mode carousel.** Square on a phone; on a computer it needn't be square (Eric). Dots below it: tap a dot, swipe, or it moves on
   by itself every few seconds (pick the time, about 5 s; it stops moving once the player swipes or taps, and while the page is hidden).
   Slides in this order: **50 v 50** (a normal move being played: the vote, then the move), **1 v 1**, **Squads**, then a few more of
   your choice from what's live (Boss Battle, the tower, Chess Town). Each slide's clip is a short loop of the real game, made with the
   existing reel tools (`scripts/reel/`, `scripts/encode-demo.sh`). Use looping muted video (autoplay, playsinline, a poster frame), not
   GIF files: a fraction of the size and smoother on a phone; it looks the same to a player. Only the current slide's clip plays; the
   others load lazily. Under each slide, a short blurb in plain sentences. **1 v 1's blurb says it's full, true chess:** a real clock, a
   real rating, no power-ups, bosses or boosts. Nothing shifts: the slide box keeps its size, and every blurb fits the same space.
   Reduced motion: no auto-advance, poster frames until tapped.
3. **Chess first** (a header): the pledge, from the Handbook's Chess first (one source: reuse its text, don't fork it).
4. **Fair play / HunChess AntiCheat** (a header): our own system by its name (CLAUDE.md: `packages/anticheat` is "HunChess AntiCheat").
   Eric said "proprietary model": it's built in-house, but it uses Maia-3 (AGPL, open source) as one part, so say "our own system" or
   "built in-house", never "proprietary model". A few bullets, each true in today's code (check `docs/areas/fairplay.md` and the code
   before writing one): it looks across many games, not one, so cheating now and then still adds up; it checks how often you find the
   engine's 2nd and 3rd best moves, not only its first, so someone who avoids the top move still stands out; it knows how real players
   at each level play; a person reviews before a ban; bans follow the person to a new account; every ban can be appealed. Say what it
   catches, never how (no thresholds, no numbers a cheater could tune against): the Handbook's Fair play says "We look for it in several
   ways and don't say how", and that line stays true.
5. **Rank Protection** (a header; Eric calls it the ranked guarantee): `RANK_PROTECTION_TEXT`, from the same source as the Handbook.
6. The links already on the landing (Handbook, terms, privacy) at the foot.

Look: the front door's approved style (dark ground, panel shades, gold, Archivo / Archivo Black), with more color where it helps; clear
section headers; phone-first; light and dark. A phone scrolls the page as one column; on a computer lay it out so as much as possible
fits one screen (carousel left, sections right is one way). Portrait-only phones.

## Phase 2: build (after Eric's OK, same session)
Finish it, tests (one focused check in `landing.spec.ts`: the dots, auto-advance and its stop, a swipe; the texts match their sources),
docs/areas/hub.md and a short decision note, the PR-body file `notes/pr-body-landing-overhaul.md` on your branch. Targeted lane. Don't
open the PR. Commits end with only `Claude-Session: <your session URL>`, no Co-Authored-By.
