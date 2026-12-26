# Second new-player walk: the whole matches (from the director, Dec 26)

HunChess is about to open to the public for a first test. A first walk (Dec 25-26) covered sign-up, the tour, a 1 v 1 to checkmate, the crate, the coin packs, a friend's lobby and a guest on a phone.
Your job: walk what it didn't, as a brand-new player, and report what's broken, confusing or in the way. **Look only: change no code, push nothing but stills.**

Read first: CLAUDE.md, `docs/rules/eric.md`, `docs/rules/writing.md`, `notes/briefs/rules-common.md` (on `claude/director-notes`), and the area page of each mode before you play it.

## Set-up
- A local checkout of `origin/claude/opening-day` (the opening's switches on) with `origin/claude/first-day-fixes` merged in locally if it isn't in main yet. Never push that merge.
- Build the app, `npx wrangler dev` with its own port, `--persist-to` a scratch folder, `--enable-containers=false`. The landing page needs `/api/auth/config` answered as in `e2e/signup.spec.ts`.
- A NEW account for each walk, made through the sign-up form, tutorials and tour as a real new player gets them (nothing pre-seen). No test switch that skips or hurries a match, except where a wait is over 5 minutes: say so.
- Watch the console and the network for errors the whole time.

## The walks (phone 390x844 and computer 1886x959 for each)
1. **50 v 50**, from PLAY to the end page and back home: queue, votes, at least one time out with the board, chat, rewards.
2. **Squads**, solo queue, from PLAY through every round you reach, to the end page.
3. **Auto Chess** against bots (what a new player can open), to its result.
4. **A guest on a computer:** everything they can tap; what asks them to sign up; what happens to them after they do.
5. **A party of two real accounts** in 50 v 50 and in Squads: invite by link, join, play, one leaves early, the other finishes.
6. **A reload and a dropped connection** (offline 10 s, then back) once in the middle of 1, 2 and 3.
7. **"Forgot your password?"** and "Email me a code", with the local stand-in's code.

## What to look for
Something covered, cut off or off the page; a pop-up over what the player is doing; a dead button; a wait with no word on why; a line that isn't true for a new player; "test", "beta" or "admins only"; a reward that doesn't
arrive; a console error; a button that takes two taps. Check a suspected fault twice, and against `docs/decisions/` and `docs/history/`: something Eric asked for isn't a fault.

## Rules
- Never touch the live site, Cloudflare, Stripe or any key. Local only.
- A weakness that could be used against the live game: by message to the director only, in neutral words, never in a file or a commit.
- About two hours. Stills on `stills/second-walk`, 12 at most.

## The report (by message to the director)
For each fault: what a player sees, on which screen and size, how to get there, the likely file and line, and how sure you are. Worst first. Then what worked, in one line per walk, and what you didn't get to.
