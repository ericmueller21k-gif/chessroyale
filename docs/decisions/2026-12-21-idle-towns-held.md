# Another player's town is held in tests (Dec 21, 2026)

Three or four towns drawing on one software GPU made each step of a test take seconds, the cause of five slow failures on CI on Dec 7-8.
Town-chat and town-ranked each held the idle ones by hand. Now it's the default, in `e2e/helpers.ts`: a player opened with `anotherPlayer`
has their town held once `enterTown` has it loaded, and a test lets go the town it drives or reads (`soloTown`, `townLetGo`).

- It goes by who the player is, set as they're opened, so a test's own town never freezes unseen.
- `tower-party.spec.ts` stays as it is: its players stand in the tower's room, where the street doesn't draw.
