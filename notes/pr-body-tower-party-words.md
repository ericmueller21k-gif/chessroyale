Two messages in a Battle Tower party said something untrue (found in the Dec 30 party test). They now say what really happens.

**What changes for players**
- **Resign on a party's floor** says what it costs, in the solo climb's own words: free before the 2nd move, then a life, or the end of the run. It said "It counts as a loss." from the first move. On a friend's solo climb, before the 2nd move, it says your seat is freed.
- **Away from a party's floor too long:** back in the tower you read "You were away too long, so you left the floor." or "You were away too long, so you left the floor and lost a life." It said a bot took your seat, and none does there.

**New text:** those two sentences, in all six languages, none longer than the English. The Resign box uses text that was already there.

**Changed checks (old → new)**
- `tower-party.spec.ts`, "away from a party's floor too long" (new in #1927): one case with the old sentence → two cases, after 0 and 2 moves, each checking the Resign box and the note. No check that guards a rule in `docs/rules/eric.md` changed.

**New check:** `tower.test.ts`, what Resign says by the party's moves, your lives and whose climb it is.

**Not changed:** a crate floor's end page. Only a party's floor pays a crate, so there is no solo page to match.

**Tests:** typecheck, all of `packages/app/test` (with `ci-select`: 5431 pass) and both e2e cases pass on a phone.

**Lane:** light. Comes after #1927, whose branch it starts from. Still: `stills/party-tower`, `stills/words-resign-and-away.png`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs5cFXnn6otrperTNX
