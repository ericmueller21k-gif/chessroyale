# Audit: nothing shifts as a game goes on, at every key size (Eric, Dec 4)

Effort high (judgment across screens, small layout fixes). Opus. Push WIP at each real step. Not super thorough: about two hours.

## Eric's words (Dec 4)
"We'll probably also need to later audit that as well to see on all the different screen sizes we have ... I wouldn't do it, like,
super crazy thorough, but we just need to look at all of our different screen sizes and make sure, like, ideally we would kind of have
some, like, written context of, like, what every kind of thing has. Like, for example, squads shows the mini squad boards, it shows
the main chessboard ... we have these kind of different containers ... on whatever device we're on, those things should not be moving
just because, like, the game progresses, or because, you know, we press ... there's exceptions, like, sometimes things change because,
like, if we expand something and then it deliberately has to push down". The Squads team-name shift he sent was fixed in #1240
(a test that fails if that line moves by more than 1 px). Standing rule: docs/rules/eric.md, "Nothing hidden, nothing shifts".

## Job
1. The written map: one page, `docs/areas/screen-containers.md`: for each match screen (solo vs bots, Crowd/50 v 50, Squads, boss raid
   and Boss alone, Battle Tower floor, Duel/1 v 1, watching) and the front door (home, queue), the containers it has (board, mini
   boards, clocks and names lines, the boss dock, chat, menus, result card...), and per key size class (phone, tablet, computer)
   where each sits. Short: a table per screen. Link it from docs/areas/README.md.
2. The check: for each screen, drive a game a few moves on (and through its usual moments: a clock running low, a boss power, a
   vote, a capture, a pop-up opened and closed) and record each container's box (getBoundingClientRect) per moment, at every key
   size (`KEY_SIZES` in scripts/key-sizes.mjs). A container that moves or resizes by more than 1 px when nothing asked it to (Eric's
   exceptions: something the player expands, a counting bar) is a finding. Reuse existing e2e helpers and the #1240 test's way of
   measuring; a throwaway script for the sweep is fine (keep it out of the PR or under scripts/ if it's worth keeping).
3. Fix the small ones (CSS: reserved space, fixed widths, tabular numbers) in this PR, each with one focused check added to an existing
   spec where one fits. List the bigger ones with a still each, for the director to brief separately; don't start them.
4. Stills: only the findings (before/after crops), on a `stills/shift-audit` branch, never under docs/.

Before you start: run `node scripts/impact.mjs <the files you plan to change>` and read what it names (area pages, the lessons, Eric's
rules). Before pushing, `node scripts/impact.mjs --diff`. In your report, say what it printed that you used, what it missed, and about
how long it saved or cost you.

Lane: light (CSS and docs) to targeted. Branch: `git fetch origin main && git checkout -B claude/shift-audit origin/main`. PR body at
most 40 lines, written to `notes/pr-body-shift-audit.md` on claude/director-notes (never `.pr-body.md` or `.done` on your branch), the
findings list in it; then report to the director, session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message. A decision note of about five
lines. Read notes/briefs/rules-common.md (branch claude/director-notes) first. Locally run only the tests you write or change. Commit
messages end only with your Claude-Session line. American English.
