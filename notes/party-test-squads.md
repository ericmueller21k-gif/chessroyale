# Parties in Squads, tested hard (Dec 30)

Branch `claude/party-squads`, sha 43d85fe8d. Stills: `stills/party-squads`. PR body: `notes/pr-body-party-squads.md`. CI hasn't run on it (no PR yet).

## What I played

Every player was a separate browser with its own account, on a local server.

| What | Party | Sizes | Stages |
|---|---|---|---|
| One whole game, nothing skipped (31 min): won | 4 | phone, laptop, small phone, tablet; light | votes, Relay, Pairs, final, end page, pay |
| Two parties in one lobby, hurried: 2nd and 3rd–4th | 4 and 4 | all 8, dark | every stage, on the final code |
| Two parties in one lobby, hurried | 2 and 3 | 5 (small phone to sideways tablet), light | every stage |
| Three games in a row, hurried: 5th, 3rd, 2nd | 4 | phone | to the end page and back to the party |
| Comings and goings | 2 to 4 | phone | invites, codes, reloads, drops, leaving, the lead |

"Hurried" means the test control ended rounds early. Those lobbies pay nothing, so pay was checked in the whole game only.

## What I found and fixed

1. A member who was away at PLAY, or joined after it, was sent into the lobby and stuck on "Your party's seats here are taken." They stay in the party now.
2. A reload during a game lost "Back to your party" at its end.
3. A full party gave the fifth person an empty party card, whose only way out was "Leave the party". They get the join form with the reason.
4. On the small phone, the final's opening card covered both clocks (14 px) and a tiny board (5 px).
5. On a tablet on its side, the ring of the first-time tips was 128 px below its button. This happens without a party too.
6. A party of four's frames overlapped by 3 px in the waiting room, and tall hats touched the squad's name.
7. Strangers sat between friends in the waiting room.
8. On phones, a squad's names on the end page were off center when they took two lines.

Added at the director's request:

9. A token line read "better by 0.0 pawns". A difference that small shows two decimals now.
10. A code pasted with a space in front lost its last letter.
11. The friends sheet still said "Invited" after the friend had joined. It says "In party".
12. A mistyped code said "That party has closed." It says "There's no party with that code."
13. A member who left and rejoined while the party was in line lost their seat in the lobby. My fix for 1 had caused this; the review found it.

All have a test that fails without the fix and passes with it, except 8, a CSS line checked by eye.

## The lead (the towers' fix, caae92c11, merged with mine in a throwaway checkout)

- As pushed it breaks after a game: `setAlarm(0)` throws, so the lead never passes. With `?? this.io.now()` it works.
- With that one change: the leader closes the tab on the end page, and the lead passes at 60 s. Squad knocked out and the leader stays to watch: 63 s after its place. All cancel in the waiting room and the leader closes the tab: 39 s after a friend is back.
- A reload keeps the lead, and a closed tab in the party passes it at 20 s. A leader back after 32 s on the end page still leads.
- The same leader led all three games in a row.
- **Still to do:** the end-page case on the new sha, once it's pushed.

## Pay in the whole game (won)

| Member | Did | XP | Coins | Placement crate |
|---|---|---|---|---|
| 0 | played it all | 540 | 52 | 1 |
| 3 | offline 5 s, then a reload | 540 | 52 | 1 |
| 1 | closed the tab, came back at 60 s, never took the seat back from the bot | 0, "you left the match" | 0 | 0 |
| 2 | resigned in round 2 | 270 | 13 | 0; recorded as 3rd–4th |

This matches the rules in `docs/areas/squads.md`. The champions' 40 coins weren't paid, as designed when no engine server vouches for the game. None runs locally, so that bonus wasn't tested. The game was unranked (only bot squads), so rank points weren't either.

## How it runs

60 frames a second alone and with a party of four. With the CPU slowed 4 times: 60 alone, 57 with four (4 frames over 50 ms in 8 s; the other three browsers shared the machine). No console errors in the games.

## What's left

**For the director or Eric:**
- Someone who joins a few seconds after PLAY waits out the whole game, even while the lobby still has open seats. Main never let them in either. Letting them in while it's filling would be a new rule.
- No Kick, and an away member keeps their place in the party.
- A member left behind at PLAY, or waiting in the party, isn't told the others are in a game.

**Small, in code all parties share:**
- In a private lobby, the friends sheet still says "Invited" after the friend has joined.
- A reload with the party window open closes it. You show as away until you tap Party.
- A friend's party link opened during a game shows home and the join form, with no word that your game goes on. Opening the app at its normal address goes back to the game.

**Not party-related:** on the big phone, Relay's tiny boards wrap three groups and one.

**Not tested:** a drawn final, a party with ranked squads against it, a real phone.
