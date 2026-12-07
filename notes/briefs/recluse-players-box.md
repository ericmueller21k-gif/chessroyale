# The Hidden Boss fight's players box: no empty space, no position numbers (Opus, effort medium)

Effort medium: a layout fix in one game screen, plus its checks at every key size.

**Eric, Dec 6** (his iPhone, the Hidden Boss's room fight): "the sloppy container where it shows the 4 players' names, like there's
that white space, because in this match you never have, you can never have more than 4 players, so I think we should fix the UI so
there isn't that white space there in this container specifically against the hidden boss game, and just make it look better since
it looks a little ugly there. We also don't need like the labeling of like 1, 2, 3, 4. You're all on the same team, so it can just show
you the 4 players... let's just get rid of [the numbers] but let's make it so that white space isn't there."

**Do:**
- Find the box that lists the players in the Hidden Boss fight (phase 1 and phase 2, phone and computer; `docs/areas/bosses.md`,
  the room fight's screen and its standings/players list). In this fight only, size it to its 4 players: no empty rows or space
  below them, and no 1-4 position labels. Other modes' boxes stay as they are.
- Eric's standing rules (`docs/rules/eric.md`): nothing hidden and nothing shifting. The box keeps one size for the whole fight
  (it doesn't grow or shrink as players leave or bots fill seats), and what the space freed goes to is a call you make and write
  down (for example the board or the box's own rows, larger). Never leave a new gap somewhere else.
- Every key size (`node scripts/key-sizes.mjs <out.png> <path>`, `KEY_SIZES`): phone, tablet both ways, computer windows. Look at each
  cell. Stills go to `notes/assets/recluse-players-box/` on your branch (never under docs/), one sheet per phase, plus a full-screen
  phone still for Eric.
- `.claude/LESSONS.md` and `docs/rules/writing.md` before touching anything a player sees. Never write the Hidden Boss's real name in
  player text, commits or PRs.

**Checks:** one focused check in an existing spec (`e2e/hidden-boss-room.spec.ts` or `e2e/recluse.spec.ts`): 4 players' rows, no
position labels, and the box's bottom within a few pixels of its last row, at a phone and a computer size. Typecheck, the app unit
tests you touch, and that spec on both projects. Run `node scripts/impact.mjs` before you start and `--diff` before you push.

**Lane:** light (markup and CSS that move or resize things). Branch `claude/recluse-players-box` from origin/main. A decision note of
about five lines in `docs/decisions/`, and the area page if it describes the box. Push at each real step. Put the PR body (what
changed, player-visible changes, checks changed old → new, the stills' paths) in `notes/pr-body.md` ON YOUR BRANCH, push, and stop.
Don't open a PR. Commits end with only `Claude-Session: <your session URL>`, no Co-Authored-By. American English.
