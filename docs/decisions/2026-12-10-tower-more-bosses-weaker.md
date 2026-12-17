# The tower: two and three bosses play weaker (Dec 10, 2026)

Eric: "the bosses are obviously much more difficult when there's 2 or 3 of them ... make it so they get clamped down a little bit for 2
and then clamped down a little more for 3 ... 2 bosses should not be [much harder] ... I think it's just looking at the numbers".

- `BATTLE_TOWER.soloBonus` (+100 for a lone boss, +0 for two or three) became `bossesBonus: [100, -100, -200]`: a lone boss as before,
  two bosses 100 under the floor's line, three 200 under it. Each count still climbs every floor, and none goes under Maia's lowest (600).
- The director's call on the sizes: about 200 rating points between a lone boss and two, and 100 more for three, since each extra boss
  adds its powers to the board. Floors 30 to 50 now read about 1730 to 1810 alone, 1530 to 1610 with two, 1430 to 1500 with three
  (they were 1730 to 1810 alone and 1630 to 1710 with two or three).
- No sims (Eric: "I don't really think that's important"). One line in settings.ts to tune or revert.
