# A party that stays together: the design (Dec 30)

Design and pictures only. Nothing is built until Eric says yes. Pictures: branch `stills/party-together`, folder `stills/`.

**To a player:** Start a party from Friends and invite your friends. The leader picks where to go and everyone comes along.
You stay together after every game until you leave or the leader ends the party.

## 1. What's there

| Where | Size | How you get in | How it starts | What happens after |
|---|---|---|---|---|
| Battle Tower | 4 | The clerk's Invite friends or Open party, a code, a link; account needed | Everyone READY, or the leader's Start together | The connection closes on each floor and the app joins again after it |
| Squads | 4 | Code, link or invite | The leader's PLAY queues everyone connected | The connection closes when a match is found; the end page has "Back to your party" |
| 50 v 50 | 8 | A member's invite; the code alone lets nobody in | The leader's Find match queues everyone connected | Same as Squads |
| Hidden Boss | 4 | No party: each walks into the room | All four tap Challenge | Nothing is kept |
| Auto chess | 2 | An invite (admins and testers) | Accepting it | Nothing is kept |
| Boss Battle | you and 2 bots | No party of people since Dec 17 | START on your device | The server's `boss` kind and `/api/boss/party` are left over |

**What they share.** Tower, Squads and 50 v 50 already run on one object: `SquadsParty` with `PartyCore` (`packages/server/src/squads-party.ts`),
one `PartyClient` in the app (`squads.ts`) and one invites table. Leader, promote, remove, ready, search and the 60-minute close live there.
So a lasting party is this same object with its game taken out of its identity: the game becomes "where we're going now".

**What stands in the way**
1. The app keeps one party per game, each with its own saved key, and hangs up when a game starts. A lasting party needs one connection that stays.
2. "Connected" counts as "here", so a queue takes a member who put the phone down.
3. Each game has its own door: a code, an invite only, or an account.
4. Nothing on the server says which party an account is in. One party at a time and a second device both need it.
5. The Hidden Boss's room doesn't know about parties.

## 2. How it should work

**Getting in and out**
- **Start** from Friends, or just tap Invite on a friend: that starts one with you as leader. One tap fewer, same result.
- **Any member can invite**: from Friends, from a player's card in Chess Town or their profile, or with a copied link. Friends of friends is how a party fills.
- **The link lets people in** until the party is full. A link nobody can use would need an invite as well. A removed player can't use it again; only the leader can invite them back.
- **One party at a time.** Accepting another one asks "Leave current party?" first, unless you're alone in yours.
- **Leave** and **Remove** act at once after one question. **End party** (leader) asks once and closes it for everyone.
- **Promote** gives the lead away. A leader who leaves passes it to the online member who has been in longest.
- **A leader who loses the connection keeps the lead for 60 seconds**, then it passes the same way. A reload or a tunnel shouldn't change who leads. Being in a game never counts as gone.
- **Size: 8**, as 50 v 50 today. Four would cut that party in half.

**Three answers that are the same in every game** (from the Squads tester's findings)
- **Remove** is there in every party.
- **An offline member keeps their place for an hour.** If the party is full and someone new comes, a member offline for over 5 minutes gives up their place. Nobody is told "This party is full." because of a closed tab. When the last one has been gone an hour, the party ends.
- **Joining while the party is in a game always works.** You're in the party, on home, and the line above PLAY reads "Your party is in a Squads match". You go along to the next one. There is no error page.

**The leader picks, everyone comes along**

The leader's tap brings everyone to that game's own party screen or to the town. The game itself starts as it does today, with only the members who are on that screen.

| Where a member is | What happens |
|---|---|
| Home, Friends, Ladder, Handbook, profile, settings, end page after the rewards | A box: "Knightowl is going to Squads. You go along in 5 seconds." **Stay here** or **Go now** |
| Chess Town, the shop, opening a crate, a trade, the tutorial | The same box without the countdown: **Stay here** or **Join**. Leaving town always asks first (Eric's rule) |
| In any game | Nothing shows until it's over. Then **Join**, if there's still room. Nobody is ever pulled out |
| Phone locked, tab in the background, offline | Left where they are. They get **Join** when they come back. This keeps ranked games free of absent players |

Staying behind keeps you in the party. The leader sees who came on the game's party screen, as today.

**A member's home** (Eric: grey the modes they can't choose, and ask "Leave current party?")
- **Greyed, in their usual places:** 50 v 50, 1 v 1, Squads, their options, PLAY, Boss Battle (the side menu's too), Auto chess, making or joining a private lobby, the button that enters an event, and in town the tower's clerk and an Auto chess challenge.
- **Open:** locker, shop and crates, trades, profile, Handbook, Ladder, quests, settings, Friends, reading about events, the tutorial, watching a game, and Chess Town with everything you do on foot. The tables in town stay open too: they're what a party does there together, and no queue is involved.
- **A tap on anything greyed** opens one pop-up: "Leave current party?" with **Stay** and **Leave party**. After leaving, the same screen is lit again with the mode they tapped picked. One tap on PLAY queues them.
- The line above PLAY says "Knightowl picks the next game".

**The leader's home, and parties too big for a game**
- A game the party can't go to is greyed for the leader as well, with the same pop-up. Here it needs one line, because the reason differs:
  1 v 1: "1 v 1 is for one player." Squads: "Squads takes 4. Your party has 6."
- **Boss Battle with a party on:** "Boss Battle is for one player. Your party can fight bosses in the Battle Tower." That keeps Dec 17's decision.
- **Alone in a party** (friends still on their way): nothing is greyed.
- The count is of members online, so an offline fifth member doesn't stop four from playing Squads.
- Too small is never a problem: the queue fills Squads and 50 v 50 as today, and the tower takes 1 to 4.

| Game | Takes | The leader's way there |
|---|---|---|
| Chess Town, private lobby | 8 | Tap it; everyone comes |
| 50 v 50 | 8 | Party is already picked; PLAY |
| Squads | 4 | Party is already picked; PLAY |
| Battle Tower | 4 | The clerk in town; READY and Start together as today |
| Hidden Boss | 4 | Walk in together; each taps Challenge as today |
| Auto chess | 2 | With exactly two in the party it challenges the other one; still admins and testers only |

**Someone who can't enter** (level, a lockout, a resting game) stays in the party and is left behind. The leader's line names them before PLAY: "Pawnstorm can't join ranked for 12 minutes". A resting game is greyed for everyone as today.

**After a game** everyone is still in the party. The leader's button is "Play again with your party". A member's is greyed, "Waiting for Knightowl", and turns into **Join** when the leader taps. A tap on the greyed one opens the same pop-up. Home stays where it is.

**Chess Town.** Everyone arrives beside the leader, each as their town loads, and then walks alone. Party names always show, in gold on a dark tag, so you find each other in a crowd. Today only names near you show, so this needs Eric's yes (question 3).
At the tower's clerk the leader brings the party in. At the Hidden Boss's door they walk in one by one; if the room lacks space for all, they wait outside. After the fight all are back at the door, still a party.

**Today's parties become this one.** The record keeps its members and leader, and its `kind` becomes the current game. Each game's own "make a party" button then opens this party. The clerk's Open party lists it for people in town. The `boss` kind, its settings and its server routes are removed; an old link keeps saying "That party has closed."

**The rest**
- **Chat:** later. Typed chat needs its filter, reports and moderation, so it isn't free. Town chat and match chat work as today.
- **Blocks:** neither side can invite the other. An invite says so if someone you blocked is in that party.
- **Do Not Disturb:** no party invites reach you. **Focus mode:** the box waits until the game is over, like every other notice.
- **Fair play:** today's rules for parties carry over unchanged. **Guests** sign in first, as for friends.

## 3. The pictures

Each is there as `-phone` (390x844) and `-computer` (1366x768, the whole page) unless marked. Made from the game's own screens with a sample party.

1. `1-friends-no-party`: Friends, with "Start a party" on top.
2. `2-friends-you-lead`: you lead. `2b-friends-full-party` (phone): eight with long names. `2c-friends-dark` (phone).
3. `3-friends-member`: the same page for a member. Promote, Remove and End are greyed in place.
4. `4-home-you-lead`; `4b-home-member`; `4c-leave-party`: the pop-up; `4d-leader-taps-boss-battle`.
5. `5-leader-goes`: the leader picks. `6-invite`: an invite arrives.
6. `7-town`: the party in town. `7b-town-asked` (phone): the leader goes on while you're in town.
7. `8-after-game-leader`, `9-after-game-member`.

**How home shows a party (recommended):** the phone's Friends button turns gold with the party's count on it. On a computer the Friends line on the right reads "FRIENDS · PARTY OF 4". Nothing is added and nothing moves.
**The one alternative:** `alt-home-pawns`, your friends' pawns beside yours on home's card. It's livelier, but a phone has room for three of them and a party can have seven others. It could be added later.

One thing moves on Friends: the private lobby's row goes from the top to the links at the bottom, so that "Start a party" can be on top.

## 4. The plan

Each part ships by itself, in this order. Times are rough guesses from the usual hour or so a helper job, for one helper each, without reviews and CI.

| Part | What it does | What it touches | Lane and tests | Time |
|---|---|---|---|---|
| 1. The party | Start, invite, link, leave, promote, remove, end; Friends page; home's button; one party an account | `squads-party.ts`, `squads-do.ts`, protocol, live hub storage, `squads.ts`, `Friends.tsx`, `FrontMenu.tsx`, `Home.tsx` | Full (protocol, stored data). `squads-party` unit tests, `friends.spec`, new `party.spec` | 3 to 4 h |
| 2. Going along | The leader's box, "who's here", member's greyed home and pop-up, Chess Town and its tags | `App.tsx`, `Home.tsx`, town `tags.ts`, `engine3d.ts` | Full (protocol). `party.spec`, `town-leave`, `town-tags`, `lobby-close` | 2 to 3 h |
| 3. Squads and 50 v 50 | Both use this party; only members on the screen are queued; Play again | `squads-do.ts`, matchmaker, end pages | Full (ranked). Squads and crowd party specs | 2 to 3 h |
| 4. Tower and Hidden Boss, private lobby, Auto chess | The clerk and the door take the party | `tower-party.ts`, town, lobby | Targeted, plus one review. `tower-party.spec`, Hidden Boss specs | 2 h |
| 5. Clean-up | The old kinds, keys, routes and `boss` go | Server and app | Targeted. The tests above | 1 h |

Until part 3, the leader's PLAY opens each game's own party as today, with the members invited into it, so nothing is lost in between.
Parts 1 and 3 build on the fixes running now (the lead after a tower floor, joining mid-game in Squads), so they wait for those to merge.

**What could go wrong**
- **An absent member in a ranked game.** Only members on the game's screen are queued; tested with a hidden page.
- **Two devices on one account.** The newest one is the party's; the other says so. Tested in part 1.
- **A deploy with old pages open.** New fields are optional, and an old page keeps its old party until it reloads. Part 5 waits a day after part 4 for this.
- **The box over a game.** The notices' one gate decides, the same as focus mode's.
- **A crowded town.** Up to 8 name tags at once; checked with the `@perf` specs on a phone.

## Questions for Eric

1. **May a party hold 8?** Squads, the tower and the Hidden Boss take 4, so they're greyed for a bigger party. *My answer: yes.*
2. **May people join by a link you send them, or only by an invite in the game?** 50 v 50 takes invites only today. *My answer: a link too. The leader can remove anyone.*
3. **May your party's names always show in Chess Town, near or far?** Your rule shows names only near you. *My answer: yes, only for your own party.*

- **From the party tests (Dec 30):** after a private lobby's match, Play again takes everyone back to one lobby together (today each goes home alone, with new invites each time).

- (Dec 30, tower party) A friend you kicked can still be invited, though the kick box says they can't come back: grey Invite for them. Goes into part 1 or 5 of the party design.
