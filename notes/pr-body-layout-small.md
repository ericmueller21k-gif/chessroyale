## Four small layout fixes from the audit

Light lane, branch `claude/layout-small` (brief `notes/briefs/layout-fixes-5.md`).

**What a player sees**
- **The ladder:** the rank's emblem no longer covers W – L with three or four digits each way, and a Transcendent player's points show whole at 360 px. The text is smaller where it has to be, never under 11 px.
- **Squads' queue (55):** "/ 32" stays put as the tenth player comes in. It moved 11 px on phones and more on computers.
- **"Open this crate?" (35):** on a computer or a tablet on its side, the friends and chat column is dimmed and can't be clicked under it. The locker's and shop's other windows were already fixed on main.
- **Battle Tower (18):** resizing the window right after Start no longer stops the climb. The same fix keeps your place in Chess Town when a window crosses 1024 px, in either direction.

**The causes**
- 18: `WorldFrame` drew two different trees above and below 1024 px, so the town closed and a new one opened. It is now always one `FrontFrame` (`bare` on a phone). The town's small map read "computer or phone" once, so it now reads it on each resize.
- 35: the window's class was missing from the rule that brings the shop's windows over the side columns.
- 55: the count had no minimum width. It now has the 50 v 50's.

**Not in this PR**
- 26, 49 and 50: already fixed on main (`99f6327f0`, `cb68242cc`). Seen working: 26 in a raid at 390 × 844 (a 50 v 50 uses the same code and wasn't run), 49 and 50 on screen.
- 48: fixed on `claude/layout-battle` for Chub & Chirp and Smudgy, and on main for the Snowman.

**Changed checks (old → new):** none loosened or removed. Added to existing tests:
- `sizes.spec`: the ladder's W – L at least 4 px from the emblem, its points whole and its text 11 px or more, at 360, 390, 900 and 1366 px.
- `squads-play.spec` (Pairs): the count's box is as wide with one digit as with two.
- `shop.spec` (a crate page): on a computer the question covers the right column.
- `battle-tower.spec`: Start, then 900 to 1366 px wide, and you ride up. The test's title says so too.

**Proof:** all four fail on main's build and pass here. The typecheck and `squads-reward-line.test.ts` pass. A town resized to four sizes matches one opened at them, box for box. The full e2e and unit suites are left to CI. Resizing inside the Holiday Dungeon, or with a page open over the town, wasn't tried by hand.

**Stills:** branch `stills/layout-small`, commit `74eaa418c`: before and after for each fix, and every key size in light and dark for the ladder, the queue and the crate question. The town is shown at four sizes, not all of them.

**Docs:** `docs/decisions/2026-12-22-layout-small.md`; the hub, shop, squads and town-square pages.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsf5QtdwZpfinGHMiU
