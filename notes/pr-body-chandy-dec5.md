## Chandy: Eric's Dec 5 playtest (solo Boss alone, iPhone)

Branch `claude/chandy-dec5`. Lane: boss (targeted + the boss kit). The fresh review pass is the director's to start.

### What changed

- **Once his rifle is whole, he stops locking** (Eric: "once the game sees he's got all of his upgrades, just stop locking on"). From the fifth upgrade, every lock ends, no new one comes (the hunt or the Lock-on Shot's victim), and nothing steers his engine. His meter's moves keep firing, the Lock-on Shot included. `packages/chess/src/bosses/chandy.ts` (`upgraded`, `passive`, `everyTurn`, `steer`). The server has no copy of the locks.
- **No more "Upgrade online." after he's whole** (Eric: "He said upgrade online, even though he already had all of his upgrades"). Each of his meter's moves (scatter shot, beam, shields, rapid fire, the Lock-on Shot's aim and its shot) used the upgrade window's `power` lines. Those moves now have their own lines, `CHANDY_SHOT_LINES` ("Try this one.", "Weapons free.", "Watch this."), which are placeholders like the rest of his lines. `power` now belongs to the upgrade window alone. "Locked." stops too, because no lock comes.
- **The lock-on is pointed from where he stands** (Eric: "every time he locks on, he jumps down on the board ... it gets a little repetitive"). On a phone he points from his bar, and on a computer from beside the board. His meter's moves still jump to the board. `components/Chandy.tsx` `lockMoment` (`pm-stay`, his `point` played in place).
- **The upgraded gun stays through every animation** (Eric: "right before he seems to make a decision for his move, it seems to revert to the original gun"). I reproduced it: while he thinks, both figures drew `idle` (the bare rifle) instead of `idle_s5`. The cause was in shared code: a loop the character has no drawing for (his `thinking`, `smug` and `victory`) fell back to the plain `idle` instead of the kit's own idle. `BossCharacter.tsx` `showing` now falls back to the kit's idle, so any boss drawn at a stage or powered up stays that way in every loop. A phone's cast also ends in that idle now (`BossPowers.tsx`, its `then`).
- **No more squish, and he faces the piece** (Eric: "look at how he gets squished there"; "he should be standing to the right where there's room and pointing ... facing the left"). A phone's caster box is 72:94 for every boss, but Chandy's frame is 174:126, so he was drawn at about half his width. A kit can now opt into `castFit` (Chandy only, for now). His caster is then drawn in his own frame's shape at his phone bar's size, whole over the board's top, on the side away from the middle of what he acts on, and mirrored to face it. `kits.ts` `castFit`, `PowerParts.tsx` `Cast`/`casterSide`, `styles.css` `.pm-fit`. **Job G** can turn `castFit` on for every boss and drop the per-boss `.pm-by-*` boxes. Ten bosses have no per-boss box and are stretched the same way today (Ginger, Jefferson, Big Boy, Sawyer, Don Dough, Dash, the Hidden Boss, Birdie, the Stranger, and Hollow, whose own rule moves the box but keeps its 72:94 shape).
- **Moo and Birdie too, while powered up.** The cast's new `then` also applies to them: on a phone, Moo (Full Moon) and armored Birdie stay in their powered idle at the end of a cast, so their rifle or power look holds through it. It's the same fix as Chandy's, not a new rule.
- **Handbook (internal).** `packages/app/internal/faq-content.ts`, Chandy's block: the Lock-on bullet now says that once his rifle is whole every lock ends, he locks nothing new, nothing steers his moves and his meter keeps going; the Lock-on Shot says its victim is locked only until the rifle is whole. His block is admins-first, so `docs/internal/handbook.md` doesn't show him until he's live for everyone.

Decisions: `docs/decisions/2026-12-05-chandy-whole-stops-locking.md`, `docs/decisions/2026-12-05-chandy-dec5-screens.md`. Area page: `docs/areas/bosses.md` (Chandy).

### Player-visible

- On a phone, a lock-on no longer sends him down onto the board. He points from his bar.
- On a phone, his meter's moves show him whole and unsquished at his bar's size, over the board's top on the side facing what he hits.
- His rifle keeps its upgrades while he thinks, and in the smug and victory loops.
- Once he has all five upgrades, there are no crosshairs, no "Locked." and no "Upgrade online.".

### Stills (notes/assets/chandy-dec5/ on claude/director-notes)

- `sheet-lock-on.png`: the lock-on at every key size. Phones and the portrait tablet point from the bar. Computer layouts point from beside the board, as before.
- `sheet-meter-cast.png`: rapid fire at every key size, about 2.3 s in. Phones and the portrait tablet show him whole on the side away from the dizzy pieces, facing them. Computer layouts fire from beside the board, unchanged.
- `phone-meter-cast.png` (390 × 844: he stands on the right and fires left at pieces on the left), `phone-lock-on.png`, `computer-lock-on.png` (1366 × 768).

### Tests

- Unit: `chandy.test.ts` adds "whole, he stops locking" (3 tests: the fifth upgrade ends every lock and nothing locks or steers after it; a hanging piece isn't locked once he's whole; the Lock-on Shot still aims and fires with its victim unlocked). `chandy-wired.test.ts` adds a check that every beat and loop, at every stage, in the bar and beside the board, draws the stage's twin. All four new tests fail on the old code.
- Ran: `npm run typecheck`, and vitest for `packages/app`, `chandy.test.ts` and `boss-kit.test.ts`: all pass. The first run caught "Hold still." as one of the Stranger's lines (stranger.test.ts), so the line was changed to "Weapons free.".
- e2e locally: `chandy.spec.ts`, plus `boss-smoke.spec.ts` and `boss-side.spec.ts` (`--grep Chandy`), both projects: 14 passed.
- e2e on CI: the shared files (styles.css, BossCharacter, PowerParts, kits) select a wide set of specs (boss-*, chandy, desktop-board, match-screen and others: `node e2e/ci-select.mjs files ...`).

### Checks changed or removed

None. The tests above are new, and no guard test of `docs/rules/eric.md` was edited.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRv4oy8rypvs7zrKMWY
