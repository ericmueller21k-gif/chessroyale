# Brief: Santa's Board in the crate, three winter boards in the board shop (Dec 19)

Eric, Dec 19 (after seeing palettes A-D): "Let's put the other 3 boards that you make. I like all of them. Cranberry, Snow, and let's
call the softer version ... come up with a similar kind of name. And then the main one, you can just call it Santa's board. So we'll keep
Santa's board in the crate. The other 3 come from the board shop ... after you beat Santa, those 3 boards become available. They show up
in the shop, but it says ... complete winter dungeon to unlock. So then after you beat Santa, we'll flag the account that now you can
purchase those other 3."

## Start from
Branch `claude/boards-locker` (fd2eafe87, the earlier helper's finished work: boards in the locker, tradability, the Christmas Board with
four palettes `CHRISTMAS_PALETTES` A-D in core `boards.ts`, Claus Crate odds). Merge `origin/main` into it first (Santa's whole stack is on
main now). Keep working on `claude/boards-locker`; its decision note is `docs/decisions/2026-12-19-boards-in-the-locker.md`.

## The job (Opus, xhigh: the shop, odds, an account's unlock; runs alone)
Read: CLAUDE.md, docs/rules/writing.md, docs/rules/eric.md, .claude/LESSONS.md, docs/areas/shop.md, docs/areas/board.md,
docs/areas/santa-match.md ("The prize"), core `boards.ts`, `shop.ts`, server `accounts.ts` `buyItem`, `santa-match.ts` `grantClausCrate`.
Run `node scripts/impact.mjs` on the files you plan to change.
1. **Santa's Board** = palette A (red over holly green, the lights). Rename "Christmas Board" to "Santa's Board" everywhere a player reads it
   (the item, the crate's row and page, "Only Santa's Board can be traded"). Keep its item id unless renaming costs nothing (nobody owns one yet).
   Still the Claus Crate's 5%, still tradable.
2. **Three board-shop boards**: B is **Peppermint** (the director's name for the softer one), C is **Snow**, D is **Cranberry**. Each keeps its
   palette and the string of lights as Eric saw them (the director's call: he liked them as shown; Santa's Board stays apart by its colors,
   the crate and being tradable). Sold by the board keeper at the basic board price (`SHOP.boards.basic`), never tradable (the keeper's boards
   never trade). The twinkle stays as built.
3. **The unlock.** Until the account has beaten Santa, the three show in the keeper's list greyed with "Complete the Holiday Dungeon to unlock"
   (the dungeon's real name; Eric said "winter dungeon") and can't be bought; the server refuses a buy too. The flag is the account's Claus
   Crate grant (once per account ever, `grantClausCrate`): beaten Santa = the crate was granted, or a held win was released. No new table if
   the grant's record answers it (the director's call: least new stored data; a held win unlocks when a person releases it). If the app can't
   see the grant today, add it to what the account's profile already sends, one boolean.
4. Admin test switches: an admin's test win (`tested`) never unlocks, as it never grants the crate. Give the browser checks a way to stand an
   unlocked account (the existing test switches' gate).

## Rules
- Full lane (the shop and an account's unlock): the director adds `full-e2e`, an independent review and delta re-reviews.
- Update the decision note (under 250 words, Eric's words above, the calls) and docs/areas/shop.md and board.md.
- Every key size: the keeper's list with the three locked and unlocked, the locker's Boards tab, on a phone and a computer
  (`node scripts/key-sizes.mjs`). Stills of real game screens, not asset sheets. Stills on `claude/boards-locker-stills`.
- Push at each real step. Don't open a PR. Report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: what changed, the
  stills and sheets, checks changed (old → new), and a PR body file outside `docs/` (never committed).
- Commit messages end only with the `Claude-Session:` line. Never force-push. Never print env vars, list processes or read auth files.
- Wait with one foreground `timeout 590 bash -c 'until ...; do sleep 30; done'`. American English. Aim for about two hours.
