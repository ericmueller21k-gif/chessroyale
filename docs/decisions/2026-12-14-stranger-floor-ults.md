# The Stranger's floor ultimates: two a battle from floor 20 (Dec 14, 2026)

Eric, Dec 14 (on Soul Blade): "It doesn't take up his turn ... also add this to floor 20 and 30 versions of him, at most once per game,
but comes 2nd to his gravity ult in floor 20, comes first at floor 30, on floor 30 he uses 2 of his 3 ults every game and thereafter".

What each floor of his brings (`BATTLE_TOWER.bossFloorUltimates.stranger`: one list per floor of his, in floor order, the last repeating;
core `floorUltimates`):

- Floor 10: his storm alone, up to `stormMax` (unchanged).
- Floor 20: Gravity Well, then Soul Blade.
- Floors 30 to 90: Soul Blade, then the storm on 30, 50, 70 and 90, or Gravity Well on 40, 60 and 80.
- Outside the tower: his storm (unchanged).

The director's calls (the brief, `notes/briefs/stranger-floor-ults.md`):

- **Which other one from floor 30:** by turns, as his floors already alternated. It's simple and predictable, and solo and online agree
  with no seed.
- **Soul Blade waits while no pair fits, and the next waits for it,** which keeps the order Eric gave. No sim was run; an estimate instead:
  over the repo's 10,187 master positions (`theory-masters.txt.gz`, him to move), a pair fits in 99% of those with 30 to 32 pieces, 97%
  with 26 to 29 and 90% with 22 to 25 (only 7 have fewer). Those positions skew early, so a late first ultimate after he has traded all
  his bishops and knights isn't measured; it needs his minors gone or your rooks gone before his meter first fills.

The helper's calls:

- **Each in a list comes once,** whatever its own cap. `wellMax`, `bladeMax` and `stormMax` stay for a battle that brings one alone (floor
  10's storm, the test switches). The storm in a list comes once too (Eric: "2 of his 3 ults every game").
- **How a battle knows.** His set-up writes the floor's list into his state as the battle starts (`stranger.ultOrder`, chess `ultSetUp`)
  with `ultMax` its count. The one in play (`ultInPlay`) is the one at `ults`, or the one under way while `ultAt` holds. So a restored
  battle keeps its place with no new counter, and after the last the dispatcher's own cap (`ultCapped`, a floor of three's) keeps his
  meter on the bar, empty and dimmed, and the admins' trigger refuses.
- **Each ends after its own turn** (the storm after its turns): its `ultAt` and warning clear and the meter fills again from empty for
  the next. In a battle that brings Gravity Well or Soul Blade alone, they stay set for the rest of the battle, as before.
- **A test switch brings its one alone** at its own cap on any floor (`?power=storm`, `gravity`, `soulblade`), so the e2e and admins
  still reach each alone; `?power=cyclone` and `?power=frostfire` keep the floor's list.
- **The warning names the one coming next** through the view's `ult` (now the one in play), so the protocol is unchanged; on floor 30
  the second warning names his storm, the default.
- **Frostfire in a list battle** (reachable only with `?power=frostfire` on floor 20 or later): it waits from each warning until its
  ultimate comes, and `stormRest` turns after each.
- **Words.** The internal handbook lists each floor's ultimates in order from the settings. The players' Handbook says floor 20 brings
  Gravity Well and then Soul Blade, and from floor 30 Soul Blade comes first, then his storm or Gravity Well.
- **Left as it was:** his card's power words and the tower's floor screens (`power-words.ts`) still name only his storm, as the Gravity
  Well note left them.

Found, not changed (for the director): in a battle with his storm alone (floor 10, Boss Battle), his Frostfire never strikes again after
his second storm. The last storm's warning is never cleared (`ultimateRunning` holds once `stormMax` is reached) and `stormHolds` reads
any warning as "hold". Seen in two seeded floor-10 battles: no strike in the 50 turns after the second storm.
