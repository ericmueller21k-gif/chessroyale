# Bosses know which champion they're hitting, and the shop's preview shows his real effects (Dec 22)

**Read first:** `git show origin/claude/director-notes:notes/briefs/rules-common.md`, then CLAUDE.md, `docs/rules/writing.md`, `docs/rules/eric.md`,
`docs/areas/god-king.md`, `docs/areas/shop.md`, `docs/decisions/2026-12-21-champions.md`.

**Why:** Eric wants every champion to feel like his or her own (Dec 21: "his own animations, sounds and effects"). Yet the bosses call all of
them "King": Alfil says "Out of my way, little king!" to the God Queen, and to a goose.

**1. The words.** `kingAttack` lines in `packages/app/src/characters/` that speak to the figure being hit ("your majesty", "King", "little king",
"majesty"): Alfil, Big Boy, Tiger, Gardener, Gingerbread, Grex, Hollow, Hopper, Moo, Pig, Sawyer, Smudgy, and any other you find.
- First find out who the line is said to: the champion in his Last Stand, or the king piece on the board. A line about the king piece stays.
- With the God King on, nothing changes. With another champion, a boss never says "king" or "majesty" to him or her. The God Queen may keep "majesty".
- Least code wins: e.g. one spare line a boss that fits anyone, or the boss's lines without those words when at least two are left. No
  line per boss per champion. New lines: American, short, no longer than that boss's longest `kingAttack` line now, in his own voice.
- The Hidden Boss's scripted lines ("a king in armor whispering moves", "Go on, call your God King"): with another champion on, they must
  not be wrong. Propose the smallest change; his God King lines are Eric's and stay as they are.
- List every line you add or change in the PR body: I read them before Eric does.

**2. The shop's preview (Champions tab).** It plays the champion's animations; does it play his own effects on the board (`fx` in champions.ts) and
sounds? Eric wants to see what he'd buy. If they're missing, show them in the preview's own board, same box, nothing resized. If that needs more than
a small change, stop and tell me what it would take.

**3. Small flaws, each measured by the layout watch:**
- The Ninja's words hop 40 px during his idle spins.
- One 50-67 ms frame in the Ninja's preview on the Champions tab.
- The opening at 390 and 430 px wide: a weapon's tip leaves the screen by up to 4 px for one frame.
- Reina's scepter top is cut in the preview's Last Stand on phones.
- The kept game's card ("You have a game in progress"): "count." alone on its last line. `.gp-note` joins the `text-wrap: pretty` rule (#1666; wait for it in main).

**Not yours** (others have them open): `BossDock.tsx`, `KingAttack.tsx`, `Crowd.tsx`, `DockWords.tsx`, `two-boards.css` (claude/two-boards-like-normal, claude/layout-battle);
`town/` (claude/pawn-true-size). If a fix needs one of them, tell me first.

**Checks:** a unit test that no boss says king or majesty to a champion who isn't one, over every boss and every champion. For what shows: every key
size plus 1536x730, light and dark, the idea holding in each; look at every cell. Before the PR the layout watch checks it (I ask it).

**Lane:** targeted. Branch `claude/champion-words-preview`, from main (7fa3e37c9 or later). One decision note (at most 250 words), the area pages, the PR body
(at most 40 lines) at `notes/pr-body-champion-words-preview.md` on `claude/director-notes`, sheets on `stills/champion-words-preview`. Report the final sha to the
director (session_01JuCWRvS8s1R844zXALBNfq); don't open the PR. If the words are ready long before the rest, tell me: they can go alone.
