# The Stranger's ultimates in Boss Battle (Dec 17)

Eric: "When you play the Stranger in solo mode, he should have whatever you've unlocked ... as far as you've gotten is how many ults he
has ... he just randomly picks those every time ... maybe he just does 1 each per game."

- One ultimate for each floor of his at or under your best floor won (the higher of the solo and party bests): 10 the storm, 20 Gravity
  Well, 30 Soul Blade (`BATTLE_TOWER.soloUltimates`). Each comes once a battle, in an order drawn from the battle's seed.
- The best floor, not a per-floor record: it is already stored, and Eric said "as far as you've gotten". Floor 20 brings his first-met
  ultimate there, Gravity Well, so it is one new ultimate every ten floors.
- None can't happen for a player: he can only be picked once won on a floor of his. A test link with no climb keeps the storm, and
  `?ults=N` sets N. Guests can't pick him.
- Online raids and parties keep the storm.
- His cap a battle (`ultimateMax`) is now three, so a battle with one ultimate carries its own cap as `ultMax`.

Details: docs/areas/bosses.md (the Stranger's row).
