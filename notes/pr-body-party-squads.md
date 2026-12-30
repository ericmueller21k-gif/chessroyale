Squads played hard with parties of 2, 3 and 4 and two parties in one lobby (Eric, Dec 30), and what that found, fixed.

**What changes for players**
- A member who was away when the leader pressed PLAY, or who came by the link after it, stays in the party. They were sent to the lobby and stuck there on "Your party's seats here are taken."
- A reload during a Squads game keeps "Back to your party" at its end. It turned into "Play again" and lost the party.
- A full party sends you back to the form to make or join one, with "This party is full." You got an empty party card whose only way out was "Leave the party".
- The waiting room seats your party beside you, as 50 v 50 does. The party's frames no longer overlap, and tall hats clear the squad's name (pawns there are a tenth smaller).
- On the small phone, the final's opening card no longer covers both clocks and a tiny board.
- On a tablet on its side, the ring of the first-time tips is around its button. It was 128 px lower.
- On a phone's end page, a squad's names are centered when they take two lines.
- After a Pairs match, a token line says "better by 0.04 pawns" where it said "better by 0.0 pawns".
- A code pasted with a space in front keeps its last letter, in the party's box and the private lobby's.
- The friends sheet shows a friend who has joined your Squads party as "In party". It kept saying "Invited".

**New text**, in all six languages: "There's no party with that code." for a typed code (it said "That party has closed.").

**Changed checks (old → new)**
- `e2e/squads-three-boards.spec.ts`, "long names": the final's card has 8 whole names → also covers no clock and no tiny board.
- No other check changed or removed. None guards a rule in `docs/rules/eric.md`.

**New checks**, each failing on main and passing here: `squads-queue.test.ts` (who PLAY took seats for; a member who rejoins in line has no seat until the next PLAY; the account a member carries), `squads-v2.test.ts` and `squads-view.test.ts` (small token differences), `friends.spec.ts` ("a Squads party"), `squads-view.test.ts` (the waiting room's order), `squads-play.spec.ts` ("a party of four's comings and goings"), `squads-three-boards.spec.ts` (the tips on a sideways tablet).

**Stored state:** the party's record gains `placedFor`, the members its last PLAY took seats for, and `queue.members` while it's in line (a member who leaves and rejoins then is checked like anyone joining: no seat until the next PLAY). A record from before the deploy has neither: its lobby is everyone's, as it is today, until its next PLAY. Nothing to migrate. Commit 412cbad6e, and the last one for `left`.

**Protocol:** a Squads party's members now carry `uid` (their account's id), an optional field 50 v 50, boss and tower parties already send.

**For the history:** 962b37853 (the leader's hold) is reverted by d9a18ff43. The towers' change does it for every kind of party, so this branch's diff has none of it.

**Tests:** typecheck, all of `packages/app/test` and `packages/server/test`, and the new e2e checks pass. The full account: `notes/party-test-squads.md` on `claude/director-notes`.

**Lane:** targeted, plus a review of the stored party state (done on 90e8bb036; what came after it only adds the members' `uid` and tests). Stills: branch `stills/party-squads`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvBr99L6cV4K8k8Uje
