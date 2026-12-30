# Bramble's bubbles: one pawn a battle, the rest for show (Eric, Dec 30)

Read `notes/briefs/rules-common.md` (this branch), `CLAUDE.md`, `docs/areas/bosses.md` (Bramble), `docs/decisions/2026-12-27-bramble-rules.md`, `2026-12-28-bramble-honey-meter.md`. Branch: your outcome branch, from main (bebc4b192 or
newer). Rules: `packages/chess/src/bosses/bramble.ts`; numbers: `BOSS_POWERS.bramble`; his bubbles' drawings: `packages/app/src/characters/` (bramble) and wherever the honey pieces are drawn.

Eric: "His first pawn is 1 minute. After that it should be maybe every 90 seconds. He should also blow sometimes a queen or a rook, and then just make it so those always pop. Just weave it in [to the times they already pop]. So you'll have
to draw a honey rook and a honey queen too. He should be getting about one pawn every game at some point from the honey. He's pretty strong. He doesn't actually get another piece unless he blows in total more than 10 bubbles. Then he can blow
an extra pawn. Other than that, it's just for show after he puts in one pawn."

**The rules (the director's reading; every number in the settings):**
1. The first bubble after 60 s of battle time, then one every 90 s. The honey meter fills over the right time for each.
2. Only pawns ever land. Which bubble lands is picked from the battle's secret: one of the first four, equally likely (at 1:00, 2:30, 4:00 or 5:30). If there's no square for it, the next one tries, and so on until one has landed.
3. After that every bubble pops, until he has blown ten. From the 11th on, one more pawn may land: one of the 11th to 13th, picked the same way. Never a third.
4. A bubble that pops is a pawn 40%, a knight 10%, a bishop 10%, a rook 20%, a queen 20%. A queen or a rook always pops. The one that lands is always a pawn, so a pawn's bubble may do either: nothing on the screen, in the messages or on
   the host's device may tell which (its shape is worked out where the secret is, never on a device; the host is asked for a square exactly as today, for a pawn).
5. The rest stays: one goes a turn, none while an ultimate's quiet is on, none on a tower floor led by another boss, Babur's landing guards. A battle already running at a deploy goes on without error.

**Drawing:** a honey queen in the same style as the honey pawn, knight, bishop and rook; look at the rook again beside it (it now shows far more often). They read at the smallest size (360x640).

Texts: his powers in the boss menu, the Handbook and `packages/app/internal/faq-content.ts` say what's true now ("only a pawn ever lands"), in six languages where they're translated, no longer than today. `docs/areas/bosses.md`'s row.
His own lines, if any names what lands.

Lane: boss content (targeted, the boss kit, one review by someone else that the director starts). Tests: `packages/chess/test/bramble.test.ts`, `king-save-altered.test.ts`, `packages/server/test/bramble-lobby.test.ts`, `e2e/bramble.spec.ts`, the boss
kit; write in the PR body each check you change, old → new. No sim: estimate his strength from the pawns landed before (about 1.2 a battle's worth) and now. A note of at most 250 words.
Deliver: the sha, `notes/pr-body-bramble-bubbles.md` (at most 40 lines, on this branch), a still for Eric on `stills/bramble-bubbles`: the five honey pieces in their bubbles side by side at 2x, and a rook or queen bubble over a real board at 390x844 and
1366x768. Message the director with the still as soon as the queen is drawn. Don't open a PR.
