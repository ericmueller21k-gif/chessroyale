# The admin sweep: nothing of ours shows to players, and one switch hides it from Eric too

Read `rules-common.md`, CLAUDE.md, `docs/areas/ops.md` ("Test switches"), `docs/launch-checklist.md`. Branch: `claude/admin-sweep`, from main.

Eric (Dec 30): "prepare to remove or hide everything that's admin only tools like when your champion dies in battle it gives me unlimited power ups, and places in
the handbook it shows admin stuff etc, just needs to do a full sweep and be prepared to switch it all off or remove it or migrate it to only be viewable on admin
accounts like mine".

He's an admin, so he sees tools and perks mixed into the real game and can't tell what a player sees. He plays on hunchess.com with his own account.

## Part 1: the list

Find everything the game does or shows differently for an admin, a tester, a test server or a test switch: `profile.admin` and `isAdmin` (about 25 places in the app), props
named `admin`, `testSwitchesAllowed`, `testParams`, `practiceOn`, `BOSS_ADMIN_FIRST`/`adminOnly`, the server's own admin branches (what its answers add or allow for an admin),
Settings' Testing section, `/sizes`, `?scene=`, words with "admin", "test" or "tester" in the texts, item copies for admins, debug lines, and leftovers nothing uses.

- **His two examples first.** Reproduce both as an admin, on phone and computer. The champion one: play a boss battle until your champion is lost, and find why the
  power-ups become unlimited (practice mode's ∞? the Last Stand's gift, which is a real rule for everyone? something else?). Say which. If a player gets it too and it isn't
  a written rule, that's a bug: tell me at once. The Handbook: open every page as an admin and as a player and compare; also the info boxes and odds.
- **Then compare whole screens**: the same account state signed in as a player and as an admin, on every screen and in every mode, phone and computer. Any difference is on the list.
- For each: what it is, who sees it today, and your proposal: **keep** (admin only), **move** (into Settings' Testing section), or **remove** (nobody needs it).

## Part 2: the switch (build it)

1. **One place decides.** One small module (`adminTools()`), and every admin tool and perk in the app asks it. No screen reads `profile.admin` by itself; a unit test keeps it so.
2. **"See the game as a player"**, a switch at the top of Settings' Testing section, kept on the device. On: every admin tool, perk, boss for admins first, extra line and test
   switch is gone from the game at once, as for a player. The only thing left is this switch in its place, so he can turn it back. An admin sees it, nobody else.
3. **A setting for the opening** in `settings.ts`: whether an admin's tools show without being asked for. On today. At the opening it goes off, so an admin plays as a player until they
   turn the tools on. Add its line to `docs/launch-checklist.md`; don't flip it, and don't touch the branch `claude/opening-day`.
4. The server stays the judge of who is an admin: the switch only ever hides. Nothing the server refuses today is allowed after.
5. What the server itself does differently for an admin and the switch can't hide: list it with your proposal, and don't change it.

Do the plain **move**s and **remove**s of leftovers that no one can miss (dead code, a doubled button). Anything Eric uses (bosses for admins first, grants, the tower floor, the test
ladder, Santa's switch, the champion picker, practice mode) stays, behind the switch.

## Rules for this one

- The repo is public. Anything a player could abuse today (an admin check missing on the server, a perk a player can switch on) goes to me **by message only**: never in a file, a commit or
  the PR.
- Players see no change at all: prove it with the key-sizes sheets of home, Settings, a boss battle, the shop and the locker as a player, before and after.
- New words in the Testing section stay English, as the rest of it.
- Change no guard test's check. Other changed checks go in the PR body, old → new.
- A helper is changing `start.ts`, `fit/`, `account.ts`'s Google line and `Coins.tsx` (`claude/fit-screens`): keep out of those lines.

## Deliver

- The list, plain words, one line each, grouped keep / move / remove / server: `notes/admin-sweep-list.md` on the notes branch (not in the repo; leave out anything abusable).
- Pictures on `stills/admin-sweep`: a boss battle, home, the shop and Settings as Eric sees them now and with the switch on, phone and computer, side by side.
- One e2e spec that signs in as an admin, turns the switch on and finds none of it; unit tests; the area page and a decision note (`docs/decisions/2026-12-30-admin-sweep.md`).
- PR body: `notes/pr-body-admin-sweep.md`. Don't open the PR. Message me: the sha, the answer on his two examples, how many of each kind, and anything private.
