# Auto chess between two people: the start screen and the game, and two live 1 v 1 fixes

**1. A canceled search no longer ends your next 1 v 1 (a live bug).** Cancel, then PLAY again within a second: the new game could end at once as "You left before the first moves". Both searches shared one ticket, so the first one's late cancel canceled the second's. Each search now names itself, and so does its cancel, and a ticket remembers each tab's newest search, so this holds after a reload or with a second tab too (`queue.ts` `SearchId`; 1 v 1 and Auto chess). A search begun again goes to the end of the line. An app from before the deploy works as it did.

**2. Challenge is greyed during a 1 v 1 (a live bug).** On your opponent's profile it put you in a new 50 v 50 lobby with your clock running. It works again once the game is over.

**3. Auto chess against a person, for admins and beta testers.** Everyone else goes straight to the bot game, as before (`AUTOCHESS_PVP.live` is false).
- `/autochess` opens on 1 v 1's search stage: Play a bot, Find a player, Cancel, Back, and the puzzle. Nothing moves when a search begins or is refused.
- The game is the bot game's own screen, with you at the bottom. A reload comes back to it.
- Short messages say "Reconnecting…", how long the other player has to come back, and "Tap anything to stay in the game." before doing nothing loses.
- Leaving asks first, and the server hears it even if the connection was down. A found game that hasn't opened after 4 s lets you go Back.
- Your opponent's name opens their profile, where Challenge is greyed. Names of up to 16 letters show whole. Short messages use more of the board's width, in the bot game too.

**4. Leaving a game after a reload asks first.** Until the server had answered, Back or the side menu left a running game with no question, and you lost it.

**5. Accepting a friend's invite during that game, to a lobby or a Battle Tower party, asks "Leave this game?"** Cancel keeps the game.

**6. Beta testers are let in.** The server decides at every search. `/api/me` says only `autochessOpen`, and asks D1 nothing more. The privacy policy's beta testing part gives this reason too.

**On the server:** round 1 is dealt as the meeting begins; each player is sent their streaks and their shop in every step; `GET /api/autochess/game/CODE` answers 403 to anyone but its two players.

**Lane:** full, label `full-e2e`, with its own review. New since d1e30dbea: 1, 2, 4, 5 and 6. **Not in it:** inviting a friend to Auto chess.

**Checks changed**
- `home-ranked.spec.ts`, home's Auto chess card: any account → a player's home opens the bot game; added, an admin's opens the start screen.
- `duel.test.ts`, four addresses: a first ask and a cancel → the same with the search's name.
- `autochess.spec.ts`, the admin's Settings row: opens the bot game → opens the start screen, and Play a bot opens the bot game.
- `autochess-room.test.ts`: reads the shop's offers from `shop.slots`. **Checks removed:** none.

**Tested:** typecheck and the queue, Auto chess, 1 v 1, friends, testers and core unit tests with main bb0f65277 merged in. Before that merge, on main d9ba24f23: all the app's and server's unit tests; on a phone and a computer, the online, friends, tower party, town leave, testers and `ranked-1v1` specs. Earlier: `home-ranked.spec.ts`, and `autochess.spec.ts` on a phone. Bug 1 was repeated in the browser on main. Each part of 1, 4, 5 and 6 was taken out once, and a test failed each time; 2's test fails on main. **Stills:** `stills/autochess-start` (`sizes-leave-asks.png` is new) and `stills/challenge-in-1v1`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrnmF6AK6nqM9BoaP7
