# The Abominable Snowman as a champion: beat him and he's yours

Branch `claude/champion-snowman`. **Full lane** (stored data, a prize): please add `full-e2e`; an independent review follows.
Eric (Dec 27): "if you beat him, then you get him, unlock him as a champion."

**What players see**
- The first refereed, clean win against him also gives him as a champion, in a random color, never tradeable, once per account. After
  the golden present's words he comes out in the champions' own opening: "You beat him, so he's your champion now."
- He has his own figure, 14 animations, snowball effects, sounds, lines and 12 colors. Powers and timings are the God King's.
- A refereed win our server hasn't settled yet says only "You beat the Abominable Snowman."
- He's never sold and in no odds. Only players who have him, and admins, see him in the Champions tab.
- Admins: a "Snowman champion" button beside "+100,000 coins" in the Crates tab's test grants. It leaves the real prize to win.

**How:** the champion is one more leg of the golden present's ledger op, behind the same hold. New table `snowman_champion_shown`
(shown once; exported and erased with the account). Reasons: `docs/decisions/2026-12-27-snowman-champion.md`.

**Changed checks (old → new)**; none guards a rule in `docs/rules/eric.md`
- `champion-tab.test.ts`: on show is every champion but the God King → but the God King and the prize.
- `e2e/champion-tab.spec.ts`: the names on show leave him out; the "effect cut" test owns him, so it expects one more, him last.
- `e2e/champion-shop.spec.ts` "each champion, bought": every champion but the God King → every champion on sale (he can't be bought).
- `champion-shop.test.ts`: the list a live server ignores names an unknown champion → names him.
- `e2e/boss-dock.spec.ts` and `e2e/silly-fit.spec.ts` (words stay put): a row for him.
- New: 5 in `snowman-quest.test.ts`, who sees him, a win's words (`dungeon-snowman.test.ts`), the win shown once and never over a pop-up
  (`dungeon-run.spec.ts`), the admin button (`xp-rewards.spec.ts`), two rows in `permissions-table.ts`,
  a buy right after the win still opens (`champion-shop.spec.ts`).

**Run locally**
- Typecheck, the unit files touched, and every new or changed e2e test pass. Line fit: 2,008 checks, 0 that don't fit.
- `@perf`: his effects' longest frame is 17 ms. The opening test failed once (a 50 ms frame, limit under 50; it opens the Storm Wizard),
  then passed 6 of 6, longest 33 ms. I read it as machine noise.

**Stills:** branch `stills/champion-snowman`, folder `stills/`; `sizes/` has every mode and new screen at all 8 key sizes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRubwTHGhrPxsff9Sji
