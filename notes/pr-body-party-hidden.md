**The Hidden Boss's fight, played by four real people**

His fight had only been tested with one person and three bots. Four real browsers played it from his room to the results.

**What changes for players**
- **Four boards:** each player opens on their own board. Everyone but the first seat opened on the first seat's, with their own clock running.
- **Reload in the summoning:** you go on into the fight. It lost you your place.
- **Reload in the fight:** it stays his room's fight, with no place numbers in the players box and "Back to town" on the result.
- **"Challengers 4 of 4"** stays up through the summoning. It fell to 0 of 4.
- **Phones:** the small boards show their players' names. They showed one letter, or none.
- **The result** no longer tells four real players "fewer than 2 real players".

**New text:** none.

**How:** the device keeps your pass to the fight until you're done with its lobby (`town/hidden-fight.ts`, dropped in `forgetSeat`). The server and its messages don't change.

**Changed checks (old → new)**
- `recluse.spec.ts`, a phone's small-board tags: within the board's own width → at least two letters' room, and clear of the next tag.
- `hidden-boss-room.spec.ts`: one new test, no check changed.

**Tests:** the new test passes and fails with the old board line put back; the phase 2 test, the room's main test (phone, before the last two small changes), `hidden-room` and the new `hidden-fight` unit tests pass; typecheck clean. CI runs once the PR is open.

**For the review:** the kept pass decides which lobby a reload rejoins. The server still checks the pass against the account.

**Lane:** targeted. `net.ts` is touched, so CI runs every spec.

**Stills:** `stills/party-hidden`. **Report, with seven questions:** `notes/party-test-hidden.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsHeJT7DRQZH5QiDcB
