# Auto Chess: a casual game between two people (Dec 23). Branch `claude/autochess-pvp`, from main

Eric, Dec 23: "Should mention autochess but simply say it's an experimental mode and not fully built yet. If pvp isn't built yet have a helper build casual 1v1 for it." It isn't: today it's a demo against a bot, all in the browser (docs/areas/autochess.md). Read that page, matchmaking.md, ranked.md ("The queue"), ops.md, `rules-common.md` and CLAUDE.md.

**What to build:** two signed-in people play one game of Auto Chess, casual: no rank, no coins, no crates. Found by a queue or by inviting a friend, whichever way the game already has that fits best (both if it's cheap). The bot game stays.

- **The server decides:** both sides' gold, offers, rolls, purchases, placement, level, damage and the result. The other side's hidden pieces are never sent before the reveal. The fight must come out the same for both: work out how first (one seeded result computed once and sent to both is the likely answer; the engine work follows CLAUDE.md's "Computing priorities"), and write it down before you build it.
- Move the pure rules (`packages/app/src/autochess/*.ts` with no screen in them) into a shared package once, used by the bot game and the server alike. No copies.
- A dropped connection comes back to the same game; one gone for good loses after a stated time. Leaving asks first. Chat follows the game's chat rules, reports and blocks included.
- Its own kill switch, behind `AUTOCHESS_PVP.live` = false (admins only) until Eric has played it.
- The screens stay as they are; both people see their own side at the bottom.

**First, within about an hour:** send the director a one-page plan (`notes/tutorial/autochess-pvp-plan.md` on claude/director-notes): where the code runs, the messages, what it costs on the server per game, what's left out. Go on building the shared rules meanwhile. Full lane, with an independent review. Split it into two or three PRs that each stand alone.
