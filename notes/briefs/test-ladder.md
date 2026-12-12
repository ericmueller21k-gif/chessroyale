# The ranked 1 v 1 test ladder: Eric climbs ranked with a Win button (his account only)

Effort xhigh (ranked, accounts, fair play, the server). Opus. Full lane (add the `full-e2e` label is the director's; you prove it with
the fast checks plus the ranked/duel/fairplay specs). Runs alone. Push WIP at each real step.

## Eric's words (Dec 11)
"I need to make sure the integrity of our 1v1 system for ranked is like everything feels good with it. The matchmaking, the end game
screen, and all of that, like the actual rank display ... play test ranked 1v1 and almost like climb the ladder ... the issue is I'm
on the admin account, it'll say like no experience or like nothing given because it's like a test ... how hard would it be to take
my account ... not any admin because that could be risky, I guess, but just like my account. And I just want to be able to like have a
win. Like I just want to be able to queue 1v1, bots sit and join, like the ones that are just floating around in the server. I just
like have a button that just says like win. And obviously we just need to make sure that that's being picked up in the back end is
like being clearly, this is like for testing, because then we don't want to flag anything that shouldn't be flagged for like cheating
or hacking the system. But I want to like climb the ladder, see how everything feels".

## Read first
`docs/areas/ranked.md`, `docs/areas/matchmaking.md`, `docs/areas/fairplay.md`, `docs/areas/accounts.md`; `packages/server/src/admin.ts`
(isAdmin, ADMIN_EMAILS, the admin request check), the boss battles' admin 🏆 (`lobby.ts` winFormTrigger;
docs/decisions/2026-11-20-admin-win-match.md: the model to follow), `lobby-options.ts` (test games earn no XP: "No XP: test game."),
`ranked-schema.ts` (LEFT_OUT: test accounts left out of the ladder), ranked's rule that bot games don't count.

## What to build (make each call yourself and write it down; ask the director only if an Eric rule would have to change)
1. **Who:** one account, server-enforced. It must be an admin (ADMIN_EMAILS) AND that account has the test ladder switched on. Never put
   an email or account id in the repo (public repo). Prefer a switch stored on the account that only an admin can turn on for
   themselves (e.g. an admin page or API, checked with admin.ts's request check), so Eric turns it on once for his own account and no
   other admin has it unless they do the same. If a Cloudflare variable is the only sane way, stop and say so: changing Eric's
   Cloudflare account needs his OK.
2. **Queue and play:** with the switch on, ranked 1 v 1's queue seats him against one of the server's bots straight away (or after a
   short real-looking wait), the match plays as a normal ranked 1 v 1, and a **Win** button (in the match's menu, beside Resign, only
   for him) ends it as his win by the same end a real win takes (resign of the bot / mate equivalent the runner already has). Also a
   **Lose** button if it's the same code, so he can test going down a rank.
3. **It counts, for him:** the result moves his rank points and rating and shows on the end screen and the rank display exactly as a
   real ranked win would, and XP/coins as a real game would (so the end screen is the real one). His rank, games and points are stored
   as for anyone.
4. **Clearly a test in the back end:** every such game is stored marked as a test-ladder game (a column or the existing tested flag),
   and fair play never scores, flags, marks or queues it for review; the bot opponent's record isn't touched; the account stays out of
   the public ladder, counts and places (LEFT_OUT's test accounts, or a new reason), so his climb never shows to players. Logged with
   the account id only.
5. **Reset:** a way for him to reset his ranked standing to the start (admin-only, his own account), so he can climb again and test the
   first placements.
6. Report what the end screen does today when you go up or down a division or tier (e.g. Gold 3 -> Gold 2): Eric thinks nothing is
   built there yet ("League-style" rank-up moment is a later job). Just describe it with a still; don't build it.

## Tests and proof
Server unit tests: the gate (non-admin, admin without the switch, admin with it), a test-ladder win moves points and is marked, fair
play ignores it, LEFT_OUT leaves the account out, reset. One e2e in `ranked-1v1.spec.ts` (or the duel spec): switch on, queue, Win,
the end screen shows the rank change. Stills: the Win button and the end screen at every key size (`node scripts/key-sizes.mjs`).
Normal CPU speed only. Security: a review by a fresh helper will follow (full lane); make the gate easy to read in one place.

Before you start: `node scripts/impact.mjs <real paths>`; before pushing, `node scripts/impact.mjs --diff`.
Branch: `git fetch origin main && git checkout -B claude/test-ladder origin/main`. PR body at most 40 lines to
`notes/pr-body-test-ladder.md` on claude/director-notes (never `.pr-body.md` or `.done` on your branch), including exactly how Eric
turns it on. Then report to the director, session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message. A decision note. Stills on
`stills/test-ladder`. Read notes/briefs/rules-common.md (branch claude/director-notes) first. Commit messages end only with your
Claude-Session line. American English.
