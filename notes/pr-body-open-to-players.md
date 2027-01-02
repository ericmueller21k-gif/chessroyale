Eric, Jan 1: his friend, the first playtester, should see what admins see, without an admin account. [Decision](https://github.com/ericmueller21k-gif/chessroyale/blob/main/docs/decisions/2027-01-01-open-to-players.md).

**What players see now**
- Timber, Dash, Don Dough, Chandy, Birdie and Bramble: battles, homes, crates, songs.
- The Holiday Dungeon (signed in), Auto chess against people, the blacksmith's etchings.
- A locked boss (the Stranger, Santa) is a black silhouette on the boss screen's stage too, and his head can't be cut off there.
- Shorter tiles on phones under 640 px tall, so the stage keeps its figures with the fourth row.
- The 50 v 50 tutorial's first step says you're scored on your own moves.

**Found by running the live bosses' tests on these six**
- Timber's tail tap and Dash's yawn were heard as your move landed: silent now (Eric, Oct 10).
- Don Dough's and Chandy's tiles blended into them in the dark theme: now gold and blue, from their own palettes.
- The boss tutorial loads the shop's words before its room opens.
- Two lines wrapped in translation with Bramble's two rides and the etching odds: shorter in Spanish, French, Portuguese and Russian.
- Don Dough's and Chandy's boss tokens were plain coins with a letter on Shop & crates > Crates: drawn now, like the other 18.

**Still off:** trading, real-money coins, Rush.

**Changed checks (old → new)**, all following from Eric's yes:
- Roster counts: 14 bosses met → 20; the tower's pool 15 → 21; the select 16 tiles in rows 6, 6, 4 → 22 in 6, 6, 6, 4; town chat's speakers 28 → 32; sidekicks in a player's town 14 → 16.
- Timber, Dash, Don Dough, Chandy, Bramble, Birdie's crate: "admins only" → for everyone. The admins-first rule itself is still checked, with ids put in the list for the test.
- handbook.test (a guard): the sections gain "scoresheets" after "crates"; nothing else in it changed.
- boss-select.test: four bosses' lines written for the select are named; three tiles' colors from across the wheel (Timber, Dash, Bramble) are named.
- buy-odds: "Rarest items" → "Rarest item" for boss crates (Bramble's second unicycle is the one rarest).
- dungeon-gate: the dates may also be a first day alone; the page's rule is signed in while it's open.
- permissions table: POST /api/shop/forge, /api/locker/forge, /api/autochess/play: admins or testers → any player; signed out still refused.
- quests 3 → 4 (the Item Forger); `/api/me` 20/3 → 23/3 reads, `/api/quests` 9 → 10, `/api/1v1/play` 12 → 13: the blacksmith's own.
- Seeds that now roll another boss name the one they used to get.
- stranger.spec: his locked card's stage is dark.
- e2e "admins first: no tile for a player" (Timber, Dash, Don Dough, Chandy, Bramble) → a player has his tile; Timber's and Dash's shops are in a player's town; town files 16 sidekicks → 18; /bosses 15 rows → 21; a guest's quests 3 → 4; the soundtrack's hidden songs: only the Hidden Boss's and the Stranger's.
- Auto chess's card, for a player: the bot game → the choice of a bot or a person (home-ranked, testers).
- boss-select.spec, a computer's two rows with 24 tiles: cards 90 px or more → 70 (the size admins already saw).
- boss-bar-same.spec: learns Eric's two recorded exceptions, Bramble over his bar (Dec 28) and Chandy's rifle a little over his (Nov 18), 6 px at most at rest.
- boss-bar.spec, a computer: Timber's and Dash's own strip stands mid-bar, clear of the status (was: every strip under the status).
- town.spec, the arrow keys: column 24 → 24, or 25 if someone stands there (two more sidekicks live in the town, and one stood at 24, 28).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
