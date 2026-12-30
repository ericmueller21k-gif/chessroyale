# What only admins see or get (Dec 30, branch `claude/admin-sweep`)

Checked by playing the same account as a player and as an admin, phone and computer, and by reading every place the app and the server ask
who is an admin. "Behind the switch" means it's gone while Settings, Testing, "See the game as a player" is on.

## Eric's two examples
- **The champion's power-ups ("∞" in place of a number).** That's practice mode, left on in Settings on his device. A player gets 3 and never has practice mode. The switch hides it first.
- **The Handbook.** It's the same for an admin and a player, word for word.

## Keep, behind the switch (30)

In Settings, Testing
1. Practice mode: unlimited power-ups, and the light bulb beside your name.
2. The champion picker (who, his chroma, his colors) and its button that plays his opening.
3. The Battle Tower floor jump.
4. The 1 v 1 test ladder and its reset, with the Win and Lose rows in a test match's menu.
5. The Santa unlock.
6. The sound report.
7. The screen sizes page (/sizes).
8. The "Eval bar" row, greyed for everyone since Nov 1.

In Boss Battle and its battles
9. Timber, Dash, Don Dough, Chandy, Birdie and Bramble, the six bosses for admins first.
10. The Hidden Boss picked from the menu without unlocking him.
11. "Trigger ultimate" ⚡ ("Lose a heart" in the Hidden Boss's second form).
12. "Win this match" 🏆.
13. "Engine move" 🐟.
14. The line that says which engine the boss is using, and choosing one in the address.

In the shop, the crates and the locker
15. "Admin: test grants" under the crates: keys, coins, tokens, crates, the Snowman champion, the boosts.
16. The six bosses' tokens and crates, in the crates tab and the claw machine.
17. The claw machine's "+3 of each token" button.
18. The odds with those six bosses in them.
19. A copy of every item, tagged "Admin", in the locker and on your pawn.
20. The Forge, its quest, and etchings with their odds and counts.
21. Trading.
22. The Abominable Snowman in the Champions tab.

In Chess Town and the modes
23. The homes and kids of the bosses for admins first.
24. "Fill with 3 bots" in the Hidden Boss's room.
25. Bots in a Battle Tower party.
26. "Remove" on a line of the town's chat.
27. The Squads test lobby row and its test controls.
28. Auto chess against people. (Accounts on the Testers list have it too, and theirs stays.)

Everywhere
29. The five tutorials: the section in Settings and "Tutorial 0/5" on home.
30. Every test switch in the address, the dungeon's test entrance and Chandy's art page (/chandy).

## Move into Testing (1, a proposal)
- Chandy's art page has no link anywhere: you have to know its address. It could be a row in Testing, or go once his art is settled.

## Remove (1 done, 3 proposals)
- **Done:** the "Auto chess (shelved demo)" row in Testing. Home's Auto chess card has opened the same screen for everyone since Oct 24.
- The claw machine's "+3 of each token" button. The grants under the crates give the same tokens, one boss at a time.
- The "Eval bar" row. It has done nothing since Nov 1. Eric said to keep it "for now", and a test checks it, so this is Eric's call.
- Drawing switches that work in anyone's address: `fps`, `report`, `crowd`, `crowdRides`, `snow`, `snowcap`, `sky`, `engine=old`, `look`, `back=2d`, `opaque`, `msaa`, `dpr`, `lighthalf`, `ground=cpu`, `town`, `anim`, `trail`, `tease`, `cratesbg`. They change how the page is drawn on that device and give nothing. Proposal: at the opening, put them behind the test switches like the rest.

## Server (12): what the switch can't hide
The server treats an admin's account this way whatever the device shows. None of it is changed.
1. What a tool gave stays given: granted coins, keys, crates and tokens, and the Santa unlock. Proposal: keep. For a true player's account, use one that isn't an admin's.
2. The test ladder left on: 1 v 1 ranked still seats the test bot. Proposal: turn it off before flipping the switch.
3. The Battle Tower deals an admin the bosses for admins first, on a solo climb. Proposal: the server should be told the switch is on, then deal as for a player. This and the next two are the real gaps in "exactly as a player".
4. The bonus crate and the shop's boss crate can be one of those six bosses' for an admin. Proposal: the same.
5. Crates opened by an admin can give etched items while the Forge is closed to players. Proposal: the same, or leave it until the Forge opens.
6. An admin copy that's worn is still seen on your pawn by other people, though your own locker no longer shows it. Proposal: take it off before flipping the switch.
7. Trades: an admin's are open, and only with another admin. Proposal: goes away when trading opens.
8. Names: an admin may use names that players may not. Proposal: keep.
9. Coin packs in test mode are on sale to admins only, marked "Test mode: no real money". Proposal: goes away when sales open.
10. The tutorials' and the Forge's addresses answer an admin. Proposal: goes away as each opens.
11. Squads games with an admin's picks aren't used by fair play, because the test controls would spoil them. Proposal: keep.
12. The admin pages (/admin/...) open for an admin. Proposal: keep. They're outside the game.

## Good to know
- A battle already under way keeps how it started. The next one follows the switch.
- The town and the test switches are read as the page loads, so flipping the switch loads the page again.
- Each device has its own switch: a phone and a computer are set separately.
- `ADMIN.toolsShown` in the settings is what a device starts with. It's on today and goes off at the opening (its row is in the launch checklist).
