# The dungeon's save: one stamp sent twice (Dec 22, 2026)

Page: [dungeon-tokens.md](../areas/dungeon-tokens.md), "Saving".

The wall of ice changes a run without a new stamp, so one stamp can be sent twice with two texts. When the later send landed first and its
answer was lost, the other's refusal read as another device's copy, and the play since was lost.

The calls:
- The server leaves `wallDown` out when it compares the run it holds with the one sent. The app's own guess (`landed`) goes.
- The field is dropped, never set to false: a run kept before the wall has no such field, and adding it changes the text's order.
- The copy that landed first stays, its wall too. The account's ledger is the wall, so no tokens are spent or won back by it.
