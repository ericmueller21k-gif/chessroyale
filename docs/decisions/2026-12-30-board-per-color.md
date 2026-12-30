# A board for White and a board for Black (Dec 30, 2026)

Eric: "Allow for players to select a default board for W and B, and then can also set ? For either or both which randomly does a board they own."

The calls:
- The picker opens on Both, so one tap still changes both. Two different ones take a tap on White or Black first.
- No new table: Black's board is a second `equipped` row. With no such row Black's is White's, so nobody's board changes on the day it ships, and an app still open from before keeps setting both.
- "?" is called Random and is worked out from the game's id and the boards you own. The device keeps it for its last few games, so a board won mid-game changes nothing until the next one. Random is saved on the account, so any device can turn it off.
- Where you play no color (puzzles, watching, previews), White's board shows. In Classic, where you rotate, it's the side at the bottom.
