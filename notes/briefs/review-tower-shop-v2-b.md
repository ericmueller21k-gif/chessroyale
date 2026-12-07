# Independent review: PR #1318, tower shop v2 phase B (the items' effects; the party floor's marks)

Model Opus, effort **xhigh**, read-only (no pushes to the PR branch). Full lane: tickets, items, fair play, protocol. Time box about 45
minutes. PR: https://github.com/ericmueller21k-gif/chessroyale/pull/1318, branch `claude/tower-shop-v2-b`, head 4b4b13dd (on main
3179953c). Its brief: `notes/briefs/tower-shop-v2-b.md`; the build brief `notes/briefs/tower-shop-v2-build.md`; the design
`docs/ideas/tower-shop-v2.md`. Phase A's reviews (what n1 and n2 mean): `notes/review-tower-shop-v2-a.md` and
`notes/delta-review-tower-shop-v2-a.md`, all on `claude/director-notes`.

## Look hardest at
1. **n1 and n2, closed at their cause:** a member's items go into one floor only (START leaves out a member with a floor under way
   elsewhere; the commit refuses one begun since the plan; `startTowerFloor`'s check inside its guarded UPDATE, atomic); a guest's end
   takes them off `with`, moves their counter once (never again at the host's end), and waits for any item use of theirs the room
   still owes. No new way to get stuck, double-pay, double-use or double-roll.
2. **Each new item against the rules and the bosses:** Pawn Pair, Reserve Rook, Queen's Return (its safe-square rule, "one a climb");
   the menu items (Extra Time, Lullaby, Hush, Extra Strike, Freeze, Roadblock: once a floor, your turn only, the turn re-dealt; Freeze
   and Roadblock's step and their bind through the Dice Block's marks); Slow Start and Sleepy Bosses; Extra Life (one a climb, the
   climb's `met.extra`, no slot, refused when it can't apply). Any boss power or Eric rule an item breaks or gets around (a tower floor
   never calls the Last Stand; the God King's own once-a-game rules; Wrangler's ult on shared floors).
3. **The server decides:** the party `{t: "item", key, item}` message can't use an item not carried, twice, off-turn or on another
   player's floor; a solo floor's item use is checked by the server, not only the app; fair play's `helpedBy` sees every new item.
4. **Stored data:** `met.extra` on old climbs, download and erase; no migration needed (check).
5. **Screens:** the menu rows (live or greyed with why), the tokens in the top line, Roadblock's barrier, Freeze's ice, three hearts in
   two's room, at every key size (`notes/assets/tower-shop-v2/items-sheet.png`, `items-board-360.png`); nothing hidden or shifting
   (docs/rules/eric.md); text per docs/rules/writing.md.
6. **The changed checks** (PR body): especially the boss kit's `never` loosened for piece items, and the e2e shop checks. Is each
   change sound, or does it hide a bug? No guard test of Eric's rules may change.
7. Calls the helper made (decision note `docs/decisions/2026-12-07-tower-shop-v2-items.md`): the re-dealt turn not charging time spent,
   Hush not stopping a power on the boss's own move, "one a climb" as one held at a time. Flag any that break an Eric rule or the design.

## Output
Write `notes/review-tower-shop-v2-b.md` on `claude/director-notes` (`git pull --rebase` first): a verdict line (MERGE / MERGE AFTER
FIXES / BLOCK), then findings ranked Blocker, Major, Minor, each with file:line, the failing case and the fix. Push it, then end with a
short report.
