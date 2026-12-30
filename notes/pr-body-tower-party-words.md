Two messages in a Battle Tower party said something untrue, and nothing told you of a crate a floor paid (found in the Dec 30 party test).

**What changes for players**
- **Resign on a party's floor** says what it costs, in the solo climb's own words: free before the 2nd move, then a life, or the end of the run. It said "It counts as a loss." from the first move. On a friend's solo climb, before the 2nd move, it says your seat is freed.
- **Away from a party's floor too long:** back in the tower you read "You were away too long, so you left the floor." or "You were away too long, so you left the floor and lost a life." With no life left it says the first, and the clerk says the climb is over. It said a bot took your seat, and none does there.
- **A floor that pays you a crate says so:** "+1 Winter Crate" and its picture on the end page, under "Tickets earned", where the ticket piles were. Nothing when none was paid, as on a later climb.

**New text:** those two sentences, in all six languages, none longer than the English. The Resign box and the crate's line use text that was already there (crate names are English in every language).

**Changed checks (old → new)**
- `tower-party.spec.ts`, "away from a party's floor too long" (new in #1927): one case with the old sentence → two cases, after 0 and 2 moves, each checking the Resign box and the note. No check that guards a rule in `docs/rules/eric.md` changed.

**New checks:** `tower.test.ts`, what Resign says by the party's moves, your lives and whose climb it is, and when a floor took a life (floor 99 too).

**More new checks:** `tower-party.test.ts` (server), only the member the floor paid now has a crate to show, and floor 99 left, then won by the party, keeps the leaver's life spent; the admin-and-bots e2e, the line on the end page.

**How:** the room notes a paid crate in the climb's last result (`tower_runs.last`, an optional field; no table change), and `GET /api/tower/shop` answers it. A party's ticket total is now asked for once the XP has come, not as the page opens, when the room may not have paid it yet. A boss's words over a party's teammates (`speech-place.ts`) try their edge first and skip searches that can't succeed: 313 → 205 layouts a line on a small phone, 351 → 226 on a phone, 617 → 380 on the upright tablet; the same places in all 64 cases compared (8 sizes, Kick or not, 4 lengths).

**Tests:** typecheck, `packages/app` and `packages/server` tests and the touched e2e cases pass (tower-party and hidden-boss-room on both projects, boss-party on the phone). A real floor 25 won on a local server paid one crate and named it. The end page looked at in all 8 key sizes, light and dark, and in Russian.

**Lane:** the words are light; the crate reads and writes a stored field, so targeted or more is the director's call. #1927, whose branch it starts from, is on main. Stills: `stills/party-tower`, `stills/words-resign-and-away.png` and `stills/end-page-crate.png`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs5cFXnn6otrperTNX
