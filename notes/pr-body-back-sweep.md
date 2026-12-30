# Back, on every screen: a window closes first, and Back is always the screen you were just on

Eric, Dec 30: "the back button is taking us back to the screen we were just on." After #1923, every screen and window was walked at phone and
computer size: closed every way, then left, then back by the top Back, the browser's Back and a reload.

**What changed for players**
- **Back closes the window that's open, and only that.** The shop's price pop-ups, the gambling warning, an item's preview, Purchases, Edit
  name & icon, the Weekly Cup window, the boss picker, Play with friends, Report, Invite friends and the streak note used to stay out of
  it, so Back left the page under them.
- **Auto chess's first page has a Back that works.** The browser's Back did nothing there; now it's the page before, as its own Back. A page
  opened from it by the side menu goes back to it. In a game or a search Back still moves nothing.
- **No Back does nothing.** After the town, a battle or a reload with a window open, one Back could be a dead one. It's passed over now.
- **The shop comes back on the tab you left,** after a reload too.
- **A link that opens a window opens it once** (`?events=open`, `/bosses`): closed, it doesn't open again on a reload or on the way back.
- No new texts, nothing moves.

**Checks**
- New: `front-door.spec.ts`, "Back closes a window, and the page under it stays as you left it (Dec 30)…", phone and computer.
- New: `front-steps.test.ts`, "a page from Auto chess's side menu opens over its step…".
- Changed (approved by the director; not one of Eric's guards): `front-door.spec.ts`, "Back in a lobby, on Auto chess's page or in the
  Colosseum moves nothing…" → "Back in a lobby, in an Auto chess game or in the Colosseum moves nothing…; from Auto chess's first page it's
  the page before (Dec 30)". Its computer step "Back on `/autochess?start` keeps it" → "Back on the first page is home; in a bot game it stays".
- Removed: none. Run here: the new and changed tests and the nearby Back, town and crate guards, 32 of 32 at both sizes; all unit tests.

**Left as they are:** Back during a crate opening is the Crates tab, not the crate's page. Back from a 1 v 1 queue begun on the site's first
page leaves the site. The Squads party window has no step (closing it leaves your party), nor do small menus and notices that open by themselves.

**Lane:** targeted (App.tsx, back-steps.ts, front-steps.ts and the windows). It includes #1923's commits, so merge that first.
Decision: `docs/decisions/2026-12-30-back-sweep.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRudcfDQ6tyKdZHXx6m
