# Review: the champions' shared base and the odds, #1619 (Opus, high, read-only, about 30 minutes)

Commit `c0df1df8aa479aad07e41865a94b68038ecf43ff` on `claude/gallant-hamilton-laoi45`. Diff: `git diff origin/main...c0df1df8`. The PR's body says what
it claims. Every new champion's branch contains it. You don't push, comment or change anything.
1. **Odds** (`packages/core/src/crates.ts`): Eric's numbers are Royal 2%, Inferno 1%, Stained Glass 0.5%. The twelve total 100; the roll on
   the server, the shop's "Show odds", crates' own color odds (which must not change) and any stored roll all read the same numbers. Can a
   color stored before the swap now mean another? Can a weight of 0.5 be lost to rounding anywhere?
2. **A champion's own effects** (`champion-fx.tsx`, `GodKing.tsx` -59): the God King's play move and strike look and last exactly as on main,
   in a solo boss battle, a raid, a party, the tower and two boards. A champion with no drawing of his own falls back to the God King's.
   Nothing keeps drawing or leaks after a battle ends.
3. **Names and pronouns** (`champion-on.ts`, `two-boards-lines.ts`, `seal-lines.ts`, `TowerItemChip.tsx`, `refused.ts`): the text follows the
   champion in play, also when a teammate wears another one, when none is worn, and in replays. No "He" for a "She". American English.
4. **Changed test checks** (`champions.test.ts`): each still guards what it guarded. None of `docs/rules/eric.md`'s guards got weaker.
Report to the director by send_message (session_01JuCWRvS8s1R844zXALBNfq): MERGE, or FIX FIRST with each finding (file:line, how it goes wrong, the
smallest fix), worst first.
