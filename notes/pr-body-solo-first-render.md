Title: A solo match's first frame: the board's foot measured only where it's read, and the boss's sounds made ahead

**Cause (traced on main, phone, 4x CPU; `stills/solo-first-render`).** A solo match's board first draws on the first pre-game vote, in one
task: 655-839 ms. Inside it: `board-foot.ts` read the boxes between its own writes, laying the new screen out three times (172 ms), though
a phone never reads its lines; OwnBoard's size read forcing the screen's first layout (~150 ms); ~3,000 SVG parts for the crowd's 100
dressed pawns; Preact. Boss alone: the START tap's task (400-590 ms: the battle's build and first layout), then 250-320 ms with Ginger's
first sound made on the page (64 ms; it was sent to the sound worker only as his figure mounted).

**Change.**
- `board-foot.ts`: measures only in the computer's frame (`CROWD_FRAME`, the only place board-size.css reads `--side-foot`, `--side-pad`,
  `--chat-foot`); reads everything first, then writes (one layout, not three, on a computer too).
- `Items.tsx` `Avatar`: an item layer with nothing in it isn't drawn (two empty svgs with clips per plain pawn; the crowd's 200 → 55).
- `BossStage.tsx` `prewarmBoss` (run for the picked boss on the Boss Battle screen) also makes his sounds ahead: `bossSounds`, shared with
  BossCharacter's own warm-up. `BossCharacter.tsx` `sideHead`: the window's check before reading his box.

**Measured** (longest task after the tap, 4x, main/branch alternated, 3 rounds): solo vote 655, 839, 725 → 520, 459, 471 ms; Boss
alone's sound task 253, 252, 323 → 167, 134, 169 ms; its START task 593, 396, 422 → 575, 532, 462 (no change; this machine's noise).

**Not reached (the brief's ~200 ms):** the crowd's dressed pawns (~200 ms with their style and layout) and each screen's first layout.
Pictures for the pawns would stop the items that move in the crowd too (the tube's twist, the shine): the director's call. The same
pawns rebuild at each later vote (keyed per vote). Siblings: online Crowd and raids share the vote screen (the same pawns);
board-foot's fix covers Crowd, Squads and raids on a phone.

**Player-visible changes:** none intended. No new text.

**Changed checks (old → new):** none.

**Tests.** Typecheck; `boss-character.test.ts`; locally `desktop-board.spec.ts` (desktop, the bottom line's guard: 22 passed) and
`solo.spec.ts` (phone: 2 passed). CI runs once the PR is open.

**Lane:** targeted. Decision: `docs/decisions/2026-12-11-solo-first-render.md`. Pages: `docs/areas/crowd.md`, `docs/areas/bosses.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvrxcSrPHjLZ5U4FYV
