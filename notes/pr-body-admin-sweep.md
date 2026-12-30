## One switch that hides every admin tool: "See the game as a player"

Eric wants to play exactly as a player does, and the admin tools to go quiet at the public opening. The list of what only admins see or get: `notes/admin-sweep-list.md` on `claude/director-notes`.

### What changed
- Settings, Testing has "See the game as a player", kept on the device. On, everything an admin has in the app is gone but that switch. Flipping it loads the page again.
- `admin-tools.ts` decides, and every screen asks it. With the switch on, `account()` answers an admin's account as a player's (`admin-view.ts`). The test switches are off too.
- `ADMIN.toolsShown` in the settings is what a device starts with. It's on today, and the launch checklist has its row.
- The "Auto chess (shelved demo)" row in Testing is gone, because home's card opens the same screen.
- The server is unchanged and still decides who is an admin.

### What players see
Nothing changes. Before and after at all 8 key sizes, on the same account: Settings, the shop and the locker match pixel for pixel. Home and a boss battle differ only in random parts (the live replay, the boss's level and speech).

### What the switch can't hide
Three things the server still does for an admin: the solo tower deals the six bosses for admins first, bonus and boss crates can be theirs, and opened crates can come with etchings. Fixing them means telling the server about the switch, so they're proposals in the list.

### Tests
- New: `packages/app/test/admin-tools.test.ts` (7, one fails on any screen that reads the profile's `admin` itself) and `e2e/admin-tools.spec.ts` (phone and computer).
- Run locally: typecheck, and the e2e tests on the admin tools, eval bar, test switches and Auto chess's opening. All 5,314 app unit tests passed before the Auto chess row went and main was merged in; the six touched unit files passed after.

**Changed checks (old → new):**
- `e2e/autochess.spec.ts`, first test: an admin opens it from Settings' Testing row → no row in Settings for a player or an admin, and home's card opens it.
- `packages/app/test/maia-players.test.ts`: `isAdmin()` is false → `adminTools()` is false (renamed).
- `packages/app/test/no-english.test.ts`, the testers' English texts: the Auto chess row's out, the new switch's two in.
- No guard test changed.

Pictures: branch `stills/admin-sweep` (6 as an admin, now and with the switch on; 5 key-sizes sheets as a player, before and after).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRs5aXXhBJduHcN7DZA
