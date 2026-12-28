**Bramble, the honey bear, is playable for admins.** Players see no trace of him (`BOSS_ADMIN_FIRST`). Closes #1865: his song is merged in.

**What an admin gets**
- His honey bubble bobs beside him, then flies over the board as your turn begins. It lands a piece of his or pops, and both fly the same way.
- His Honeycomb: HONEYCOMB!, the comb under the pieces, and your king wiping his cell. It dries up after your fourth move.
- A piece that lands on it is caught, and the wild bear runs over and eats it before his move (5.7 s). One he can't eat yet waits in its honey, and moving it says why not.
- His lines, sounds, song, attack on a king, champions' answers, and floors of several bosses.
- Left for later: his home in town, crate, tokens, ride, the Battle Tower and the God King's drawings.

**What changes for every boss**
- A boss's move held back until his moments have played no longer shows early in the move list, his mood or the dock (solo: `bossOnScreen`). It replaces Dash's and Sawyer's own rules. What you do while he thinks still shows at once. His time in the list now runs until his move shows.
- Only a new row of the move list fades in, and none does with reduced motion. The whole list used to blink each turn.
- The Battle Tower's banter for Bramble, Timber, Dash, Don Dough, Chandy and Birdie is written both ways (400 lines), ready for when they join.
- Online, when the host's move is refused, the extras that came with it are dropped too. `HoopsAsk` has a new optional `layer` field.

**A guard test gains coverage:** `packages/app/test/banners.test.ts`, additions only: Bramble joins the list of bosses checked, with his comb's start time. No check is loosened or removed.

**Other changed checks (old → new)**
- `king-attack.test.ts` (chess and app), `boss-ui-order.test.ts`, `boss-sounds-own.test.ts`: the lists of bosses → the same with Bramble.
- `town-bake.test.ts`: every admins-first boss has a home → every one but Bramble, who has none yet. Take this out when his home is built.
- chess `bramble.test.ts`: no kit, not playable → his kit, admins first. There and in `bramble-lobby.test.ts`: the comb's hold is his sweep → his sweep and its banner.
- `tower-banter.test.ts`: every two bosses of the tower have lines → those and the six admins-first bosses.
- `king-attack.spec.ts`, `moo.spec.ts`, `perf.spec.ts`, `boss-smoke.spec.ts`: checks added, none changed.

**Tests:** the whole chess, core, server and app folders passed (12,322) before the last fixes to the hunt's size on a tablet; his own unit tests and the typecheck passed after them. `bramble.spec.ts` and every boss's smoke test pass (34). After the review's round: the unit tests it touches, the typecheck and his catch on a phone and a computer pass again. His mate and Last Stand pass on a phone, the Last Stand on a computer. The held-move checks fail without the fix, on Bramble and Moo. On a slowed phone the catch runs at 33 ms (95th percentile) with about 9% of frames dropped. Its longest frame is about 250 ms, at the change of turn.
**Online**, by hand with him off the admins' list locally: a reload over the comb and one mid-hunt both come back right.
**Lane:** boss, with a shared change to solo's `match.boss`. Clips and all key sizes: `stills/bramble-wired`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrUrxr5H9TxXJkKE1Z
