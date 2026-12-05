# Battle Tower: the seal shopkeeper and his shop in the lobby (Dec 5). Opus, high. API art run

**Eric, Dec 5 (his words):** "we're going to add another shopkeeper who is on the other side where the clerk stands on the other side
of the first floor… since the clerk's a penguin… it can be a seal, and he wears the same kind of hat, but he like stands up just on his
fin or whatever, or like his back fin… same kind of idea as how the penguin's drawn… he has his little shop there, and then it should say
shop above it." He asked for this art now, on the API: "send an API Opus now to actually do the actual building of the character sprite
and then the shop." NOT yet: the currency's icon, the power-up icons, any game logic (later PRs).

Read CLAUDE.md, `notes/briefs/rules-common.md`, `notes/briefs/tower-art-building.md` (how the lobby and clerk were made: same process),
`docs/areas/battle-tower.md`, `docs/areas/town-square.md` (rooms, lots, tags, Talk), and the clerk's own files as the model:
`packages/app/src/characters/sidekicks/towerclerk.ts` (palette, rig, poses), `packages/app/src/town/shops/tower-art.ts` (the lobby).

Branch `claude/boss-art` (pull with `--no-rebase` before each push; never force-push). **Art by the API runner** (scripts/boss-art,
`BOSS_LINES_API_KEY` in this environment: never print it). Eric approved this run; give the runner's estimate in your report; the usual
$20 cap a run.

1. **The seal** (a new sidekick, `sidekicks/towershopkeeper.ts` or similar, id e.g. "sidekick-tower-shopkeeper"): a harbor seal,
   upright on his tail flippers (the hind fins), drawn the way the clerk is (same pixel size and outline, three-quarters, light from the
   top left, rigged the same way so poses are a few numbers). He wears **the clerk's hat: the gold pillbox cap with the chin strap**, and
   the house colors (gold bow tie or a slate vest with gold piping: one HunChess touch, kept simple). Friendly, a little sly, a merchant.
   Poses: idle (a slow breath and a whisker twitch), talk, a fore-flipper wave. Facing toward the room's middle (mirrored from the clerk,
   so the two face each other across the lobby).
2. **His shop in the lobby**, on the other side of the first floor from the clerk's counter (mirror the counter's place): a small stall or
   counter of his own in the same palette and scale as the clerk's, a **"SHOP" sign above it** (readable on a 360 px phone), a few goods
   on the counter or a shelf behind (small, simple: a crate, a jar, a glint), nothing that blocks the room's walks, the elevator or the
   best-floors board. His tag "Shop", with Talk as the clerk has (the card itself comes later: a placeholder that opens nothing new).
3. Wire only what's needed to see him in the lobby (the sprite in the room, his tag). No currency, no items, no server.

Stills for Eric (phone 390 x 844 and computer 1440 x 900, about 6): the seal alone at 4x (idle, talk, wave), the whole lobby with both
the clerk and the seal, and a close-up of the shop with its sign. Run the key-size sheet on the lobby
(`node scripts/key-sizes.mjs <out.png> <lobby path>`): the seal and the clerk keep their size against each other at every size, and the
SHOP sign reads. Stills on an orphan branch `stills/tower-shop` (never on the work branch); push them to
`claude/director-notes` under `notes/assets/tower-shop/` too. Report the API $ spent. Write the PR body to
`notes/briefs/tower-shop-art-pr.md`. Don't open a PR; message the director (session_01JuCWRuPpvjpkJLcU3sM3cR) with send_message when done.
Commits end ONLY with the `Claude-Session:` line (no Co-Authored-By, no model names).
