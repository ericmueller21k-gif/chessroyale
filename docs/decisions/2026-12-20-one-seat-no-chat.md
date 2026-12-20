# No chat in a match of one seat (Dec 20, 2026)

Eric, on Santa's result screen (the chat box above "Back to the dungeon", and "Unranked: fewer than 1 real players"): "Is this chat
supposed to be above the back to dungeon?"

It wasn't. Santa's fight is the server's refereed match, a lobby of one seat, so the screens treated it as an online match: chat opened
and the result had the lobby's ranking line. Now a match whose `lobbySize` is 1 (`oneSeat`, game.ts) has no chat on any screen
(`chatOf`) and no ranking line, so "Back to the dungeon" sits right under the rewards. Nobody else can join such a match, so nothing
shifts when it starts. `e2e/dungeon-santa-arrival.spec.ts` checks for no chat in his fight and on its result.
