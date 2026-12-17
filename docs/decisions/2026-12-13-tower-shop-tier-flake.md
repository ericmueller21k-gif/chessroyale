# The tower shop check reads the drawn item's tier (Dec 13, 2026)

Main's run on 3d2478cc had `e2e/battle-tower.spec.ts` "the seal's shop across the lobby…" pass only on its retry: the first slot's note
read "Uncommon" where the check expected "Common". The game is right: Roadblock and Freeze are uncommon and unlocked from the start
(settings.ts TOWER_SHOP), so the random draw can put one first. The check assumed every starting item is common, which stopped being true
when those two were unlocked from the start. It now expects `TIER_WORDS` of the item in that slot. Test only; light lane.
