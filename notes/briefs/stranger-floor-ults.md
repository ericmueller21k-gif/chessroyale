# Brief: the Stranger's floor ultimates, two a battle from floor 20 (Opus, xhigh, alone)

Eric, Dec 14 (on Soul Blade): "It doesn't take up his turn ... he still moves after [already so: settings.ts `stranger.blade*`,
'then he plays his move'], also add this to floor 20 and 30 versions of him, at most once per game, but comes 2nd to his gravity ult in
floor 20, comes first at floor 30, on floor 30 he uses 2 of his 3 ults every game and thereafter".

Start from main after #1408 (Soul Blade) merges. Read docs/areas/bosses.md (Stranger), the decisions 2026-12-10-stranger-gravity-well.md,
2026-12-13-stranger-cyclone.md, 2026-12-14-stranger-soul-blade.md; core tower.ts `floorUltimate`; chess bosses/stranger.ts ~1440-1460
(which ult a battle runs); settings.ts BATTLE_TOWER.bossFloorUltimates and BOSS_POWERS.stranger (stormMax 2, wellMax 1, bladeMax 1).

## What each of his floors brings (director's calls in brackets; record them in docs/decisions/2026-12-14-stranger-floor-ults.md)
- Floor 10: unchanged (the storm, its own cap of 2).
- Floor 20: Gravity Well first, then Soul Blade: each once, two ultimates a battle.
- Floor 30 and every floor of his after it (40..90): Soul Blade first, then one of his other two, each once: two ultimates a battle.
  [Which other: by turns, the storm on 30, 50, 70, 90 and Gravity Well on 40, 60, 80, as his floors already alternate. Simple and
  predictable; solo and online agree with no seed.]
- Each fires the usual way: the rage meter fills, the warning, the ultimate; the meter then fills again for the next. After the last of
  the floor's list his meter stays on the bar, empty and dimmed (as after any capped ult). Soul Blade still waits while no pair fits:
  [if it never fits, the next in the list does not jump ahead; it waits for Soul Blade (keeps the order Eric gave). Reconsider only if a
  sim shows Soul Blade blocking often; then say so in the PR.]
- Outside the tower: unchanged (roster ult, the storm).
- Soul Blade never takes his turn: keep it so, and add a unit check that he plays a move in the same turn it lands, if none exists.

## Shape
- Settings: one list of ultimates per floor of his, in order (e.g. bossFloorUltimates as a list per floor index, the last pattern
  repeating), in settings.ts only. floorUltimate returns the sequence (or a new floorUltimates); stranger.ts runs the next one not yet
  used; the warning, banner, rage label (STRANGER_UI.ultimate.in) and dock name the one coming next. Restored battles keep their place.
- Server and solo agree (runner sets it as the floor starts, as ultMax). Protocol: optional fields only.
- Internal FAQ (packages/app/internal/faq-content.ts; `npm run handbook:internal`) and the players' Handbook if it lists his floors:
  say which floors bring which, in order. No `?power=` links in the FAQ.
- docs/areas/bosses.md (Stranger) updated.

## Tests (boss lane)
Unit: floorUltimate(s) per floor 10..90; a battle on floor 20 fires gravity then soulblade, then no more; floor 30 soulblade then storm;
floor 40 soulblade then gravity; restore mid-battle keeps the next one. Boss kit; the Stranger e2e specs touched. One quick review pass
by a fresh helper after (the director starts it).

Push at each real step; report to the director with send_message (PR body file at docs/pr/stranger-floor-ults.md); don't open the PR.
Commit messages end with the Claude-Session line only. American English.
